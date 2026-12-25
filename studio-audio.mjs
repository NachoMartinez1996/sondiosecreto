
export const PRESETS=Object.freeze({
 none:{normalize:false,noiseGate:0,highpass:0,lowpass:0,compression:1},
 podcast:{normalize:true,noiseGate:.012,highpass:85,lowpass:12000,compression:3},
 exterior:{normalize:true,noiseGate:.025,highpass:140,lowpass:8500,compression:3},
 entrevista:{normalize:true,noiseGate:.012,highpass:95,lowpass:10000,compression:4},
 audiolibro:{normalize:true,noiseGate:.008,highpass:60,lowpass:14000,compression:2},
 antiguo:{normalize:true,noiseGate:.018,highpass:150,lowpass:6500,compression:3},
 personalizado:{normalize:false,noiseGate:0,highpass:0,lowpass:0,compression:1}
});
const bounded=(v,d,min,max)=>Number.isFinite(Number(v))&&v!==null&&v!==''?Math.max(min,Math.min(max,Number(v))):d;
const finite=v=>Number.isFinite(v)?v:0;
const clamp=x=>Math.max(-1,Math.min(1,finite(x)));
export function validateSource(source){
 if(!source||!Number.isInteger(source.length)||source.length<1||!Number.isFinite(source.sampleRate)||source.sampleRate<1000||source.sampleRate>384000||!Number.isInteger(source.numberOfChannels)||source.numberOfChannels<1||source.numberOfChannels>32||typeof source.getChannelData!=='function')throw Error('Fuente de audio inválida.');
 const left=source.getChannelData(0),right=source.numberOfChannels>1?source.getChannelData(1):left;
 if(left?.length!==source.length||right?.length!==source.length)throw Error('Canales de audio inválidos.');
 return {left,right,sampleRate:source.sampleRate,length:source.length,mono:source.numberOfChannels===1};
}
function sample(s,p){if(p<0||p>=s.length)return 0;const i=Math.floor(p),f=p-i;return finite(s[i])*(1-f)+finite(s[Math.min(i+1,s.length-1)])*f;}
function settings(e={}){
 e=e||{};
 const p=PRESETS[e.preset]||PRESETS.none;
 return {normalize:typeof e.normalize==='boolean'?e.normalize:p.normalize,
 noiseGate:bounded(e.noiseGate,p.noiseGate,0,1),highpass:bounded(e.highpass,p.highpass,0,30000),lowpass:bounded(e.lowpass,p.lowpass,0,30000),compression:bounded(e.compression,p.compression,1,20)};
}
function applyEffects(l,r,rate,e){
 if(!e.normalize&&!e.noiseGate&&!e.highpass&&!e.lowpass&&e.compression<=1)return;
 const hp=e.highpass>0?Math.exp(-2*Math.PI*Math.min(e.highpass,rate*.49)/rate):0;
 const lp=e.lowpass>0?Math.exp(-2*Math.PI*Math.min(e.lowpass,rate*.49)/rate):0;
 let px=[0,0],hy=[0,0],ly=[0,0],gate=1,peak=0;
 const release=Math.exp(-1/(.055*rate)),attack=Math.exp(-1/(.004*rate));
 for(let i=0;i<l.length;i++){
  let v=[l[i],r[i]];
  for(let ch=0;ch<2;ch++){
   let x=v[ch];
   if(hp){const y=hp*(hy[ch]+x-px[ch]);px[ch]=x;hy[ch]=y;x=y;}
   if(lp){ly[ch]=(1-lp)*x+lp*ly[ch];x=ly[ch];}
   v[ch]=x;
  }
  const amplitude=Math.max(Math.abs(v[0]),Math.abs(v[1]));
  const target=e.noiseGate>0&&amplitude<e.noiseGate?0:1;
  gate=target+(gate-target)*(target>gate?attack:release);
  const amp=amplitude*gate,limit=.28,compress=e.compression>1&&amp>limit?(limit+(amp-limit)/e.compression)/amp:1;
  l[i]=finite(v[0]*gate*compress);r[i]=finite(v[1]*gate*compress);
  peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));
 }
 if(e.normalize&&peak>1e-5){const scale=Math.min(12,.93/peak);for(let i=0;i<l.length;i++){l[i]*=scale;r[i]*=scale;}}
}
export function renderMix(project,sources,{sampleRate=44100,bypassEffects=false}={}){
 if(!Array.isArray(project?.tracks)||project.tracks.length>128||!sources?.get)throw Error('Proyecto de audio inválido.');
 if(!Number.isInteger(sampleRate)||sampleRate<8000||sampleRate>96000)throw Error('Frecuencia de muestreo inválida.');
 const solo=project.tracks.some(t=>!t.muted&&t.solo);
 const missing=new Set(),clips=[];let duration=0;
 const maxSeconds=Math.min(1800,Math.floor(48e6/sampleRate)); // memory ceiling per channel
 for(const t of project.tracks){
  if(!Array.isArray(t.clips)||t.clips.length>4096)throw Error('Pistas o fragmentos inválidos.');
  if(t.muted||(solo&&!t.solo))continue;
  const gain=bounded(t.gain,1,0,4),pan=bounded(t.pan,0,-1,1);
  for(const c of t.clips){
   if(clips.length>=8192)throw Error('Demasiados fragmentos.');
   const source=sources.get(c.assetId);
   if(!source){missing.add(c.assetId);continue;}
   const s=validateSource(source),length=s.length/s.sampleRate;
   const offset=bounded(c.offset,0,0,length),start=bounded(c.start,0,0,86400),span=bounded(c.duration,length-offset,0,length-offset);
   if(!span)continue;
   if(start+span>maxSeconds)throw Error('La mezcla supera el límite de memoria para esta frecuencia de muestreo ('+maxSeconds+' s).');
   clips.push({c,s,start,span,offset,gain,pan});duration=Math.max(duration,start+span);
  }
 }
 if(missing.size)throw Error('Faltan audios originales: '+[...missing].join(', '));
 const n=Math.ceil(duration*sampleRate),l=new Float32Array(n),r=new Float32Array(n);
 for(const {c,s,start,span,offset,gain,pan} of clips){
  const begin=Math.round(start*sampleRate),count=Math.min(n-begin,Math.ceil(span*sampleRate)),cg=bounded(c.gain,1,0,4);
  const fadeIn=bounded(c.fadeIn,0,0,span),fadeOut=bounded(c.fadeOut,0,0,span);
  let a=new Float32Array(count),b=new Float32Array(count);
  for(let i=0;i<count;i++){
   let pos=(offset+i/sampleRate)*s.sampleRate;a[i]=sample(s.left,pos);b[i]=sample(s.right,pos);
  }
  if(!bypassEffects)applyEffects(a,b,sampleRate,settings(c.effects));
  // Balance stereo and pan mono without increasing the centered signal.
  const lg=pan>0?Math.cos(pan*Math.PI/2):1,rg=pan<0?Math.cos(-pan*Math.PI/2):1;
  for(let i=0;i<count;i++){
   let sec=i/sampleRate,tail=Math.max(0,span-(i+1)/sampleRate),f=(fadeIn?Math.min(1,sec/fadeIn):1)*(fadeOut?Math.min(1,tail/fadeOut):1);
   l[begin+i]+=a[i]*gain*cg*f*lg;r[begin+i]+=b[i]*gain*cg*f*rg;
  }
 }
 return {sampleRate,channels:[l,r],duration:n/sampleRate};
}
export function encodeWav(mix){
 const channels=mix?.channels;if(!Array.isArray(channels)||!channels.length||channels.length>2||!Number.isInteger(mix.sampleRate)||mix.sampleRate<8000||mix.sampleRate>96000)throw Error('Mezcla inválida.');
 const n=channels[0].length, count=channels.length;
 if(!Number.isInteger(n)||channels.some(c=>c.length!==n)||n*count*2>0xffffffff-44)throw Error('Longitud WAV inválida.');
 const buf=new ArrayBuffer(44+n*count*2),d=new DataView(buf),tag=(at,s)=>{for(let i=0;i<s.length;i++)d.setUint8(at+i,s.charCodeAt(i));};
 tag(0,'RIFF');d.setUint32(4,buf.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,count,true);d.setUint32(24,mix.sampleRate,true);d.setUint32(28,mix.sampleRate*count*2,true);d.setUint16(32,count*2,true);d.setUint16(34,16,true);tag(36,'data');d.setUint32(40,n*count*2,true);
 for(let i=0;i<n;i++)for(let c=0;c<count;c++){const x=clamp(channels[c][i]);d.setInt16(44+2*(i*count+c),Math.round(x*(x<0?32768:32767)),true);}
 return new Blob([buf],{type:'audio/wav'});
}
export function findSilences(source,threshold=.015,minDuration=.25){
 const s=validateSource(source);threshold=bounded(threshold,.015,0,1);minDuration=bounded(minDuration,.25,.001,60);
 // short RMS windows avoid treating waveform zero crossings as silence.
 const width=Math.max(1,Math.round(s.sampleRate*.02)),out=[];let start=null;
 for(let i=0;i<s.length;i+=width){
  const end=Math.min(i+width,s.length);let rms=0;
  for(let k=i;k<end;k++)rms+=Math.max(finite(s.left[k])**2,finite(s.right[k])**2);
  if(Math.sqrt(rms/(end-i))<=threshold){if(start===null)start=i;}
  else if(start!==null){if((i-start)/s.sampleRate>=minDuration)out.push({start:start/s.sampleRate,end:i/s.sampleRate});start=null;}
 }
 if(start!==null&&(s.length-start)/s.sampleRate>=minDuration)out.push({start:start/s.sampleRate,end:s.length/s.sampleRate});return out;
}
export function waveform(source,bins=130){
 const s=validateSource(source);bins=Math.round(bounded(bins,130,1,4096));const result=new Array(bins).fill(0);
 for(let i=0;i<s.length;i++){const b=Math.min(bins-1,Math.floor(i*bins/s.length));result[b]=Math.max(result[b],Math.abs(finite(s.left[i])),Math.abs(finite(s.right[i])));}
 return result;
}
export const EFFECTS=Object.freeze([{id:'bell',name:'Campana'},{id:'steps',name:'Pasos'},{id:'thunder',name:'Trueno'},{id:'door',name:'Puerta'},{id:'nature',name:'Ambiente natural'},{id:'crowd',name:'Murmullo de multitud'},{id:'transition',name:'Transición de aire'}]);
export function createEffect(id,sampleRate=44100){
 if(!EFFECTS.some(e=>e.id===id))throw Error('Efecto desconocido.');
 if(!Number.isInteger(sampleRate)||sampleRate<8000||sampleRate>96000)throw Error('Frecuencia inválida.');
 const dur={bell:2.5,steps:3,thunder:4,door:1.4,nature:5,crowd:5,transition:1}[id],n=Math.ceil(dur*sampleRate),data=new Float32Array(n);
 let seed=93871+id.length,low=0,slow=0,high=0;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1;};
 for(let i=0;i<n;i++){
  const t=i/sampleRate,noise=rand();low+=(noise-low)*.015;slow+=(noise-slow)*.002;high+=(noise-high)*.15;let x=0;
  switch(id){
  case 'bell': x=.16*Math.exp(-t*2)*(Math.sin(2*Math.PI*536*t)+.49*Math.sin(2*Math.PI*868.3*t)+.31*Math.sin(2*Math.PI*1342.7*t));break;
  case 'steps':{const q=t%.62;x=(q<.19?Math.exp(-q*27)*(.36*noise+.28*Math.sin(2*Math.PI*92*q)):0);break;}
  case 'thunder':x=.85*(low*3+slow*5)*Math.sin(Math.PI*Math.min(1,t/4))*(.5+.5*Math.sin(2*Math.PI*.85*t)**2);break;
  case 'door':x=t<.75?.19*high*Math.sin(Math.PI*t/.75)**2+.14*Math.sin(2*Math.PI*(150*t-47*t*t))*Math.sin(Math.PI*t/.75):.48*noise*Math.exp(-(t-.78)*25)*(t>=.78);break;
  case 'nature':x=.24*low+.1*high+(.045*Math.sin(2*Math.PI*(1540*t+22*Math.sin(t*1.7)))*Math.max(0,Math.sin(t*5))**10);break;
  case 'crowd':x=.4*(low+slow)*(.6+.4*Math.sin(t*3)**2)+.05*high*(.8+.2*Math.sin(t*4.7));break;
  case 'transition':x=.27*(noise-low)*Math.sin(Math.PI*t)**2*(.5+.5*t);break;
  }
  const edge=Math.min(1,t/.012,(dur-t)/.05);data[i]=clamp(x*Math.max(0,edge));
 }
 return {sampleRate,numberOfChannels:1,length:n,duration:n/sampleRate,getChannelData(ch){if(ch!==0)throw Error('Canal inexistente.');return data;}};
}
