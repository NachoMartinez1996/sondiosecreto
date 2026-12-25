
/** Síntesis de efectos no musicales, sin muestras de terceros: seed reproducible. */
export const GENERATED_EFFECTS=Object.freeze([
 {id:'rain',name:'Lluvia',duration:8},{id:'wind',name:'Viento',duration:6},{id:'fire',name:'Fogata',duration:8},
 {id:'water',name:'Agua corriente',duration:7},{id:'clock',name:'Reloj',duration:5},{id:'paper',name:'Papel y páginas',duration:2.5},
 {id:'knock',name:'Golpes en madera',duration:2},{id:'signal',name:'Chispa / interferencia',duration:1.3},
 {id:'city',name:'Ambiente urbano sintético',duration:8},{id:'cave',name:'Goteo en cueva',duration:6}
]);
export function generateEffect(id,{duration,intensity=.6,seed=1,sampleRate=44100}={}){
 const kind=GENERATED_EFFECTS.find(e=>e.id===id);if(!kind)throw Error('Efecto desconocido.');
 duration=duration??kind.duration;
 if(!Number.isFinite(duration)||duration<.1||duration>60||!Number.isFinite(intensity)||intensity<0||intensity>1||!Number.isInteger(sampleRate)||sampleRate<8000||sampleRate>48000||!Number.isFinite(seed))throw Error('Parámetros de sonido inválidos.');
 const n=Math.round(duration*sampleRate),left=new Float32Array(n),right=new Float32Array(n);
 let state=seed>>>0,slow=0,mid=0,crackle=0,burst=0,phase=0,pan=0,hit=0,hit2=0,echo=0;
 const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 for(let i=0;i<n;i++){
  const t=i/sampleRate,relative=i/n,r=rand(),noise=2*r-1;
  slow+=Math.min(1,2*Math.PI*85/sampleRate)*(noise-slow);mid+=Math.min(1,2*Math.PI*1100/sampleRate)*(noise-mid);
  let x=0;
  if(id==='rain'){if(rand()<(.0016+.0045*intensity)*44100/sampleRate){crackle=.12+.55*rand();pan=2*rand()-1;}crackle*=Math.exp(-1/(.021*sampleRate));x=.14*(noise-mid)+crackle*.23*noise+slow*.065;}
  if(id==='wind'){phase+=.0007*44100/sampleRate;x=slow*(.65+.28*Math.sin(t*.8)+.1*Math.sin(phase))+.065*mid;}
  if(id==='fire'){if(rand()<(.0004+.0017*intensity)*44100/sampleRate)burst=.15+.7*rand();burst*=Math.exp(-1/(.016*sampleRate));x=.3*slow+.15*mid+.4*burst*noise;}
  if(id==='water'){if(rand()<.0022*44100/sampleRate)burst=.15+.65*rand();burst*=Math.exp(-1/(.027*sampleRate));x=.3*mid+.12*(noise-mid)*burst+.065*Math.sin(2*Math.PI*(220*t+4*Math.sin(t*3)))*burst;}
  if(id==='clock'){const q=t%.5;x=q<.08?.4*Math.exp(-q*120)*(.55*noise+.45*Math.sin(2*Math.PI*1800*q)):0;}
  if(id==='paper'){const envelope=Math.sin(Math.PI*Math.min(1,relative))**2*(.6+.4*Math.sin(t*14)**2);x=envelope*(.3*noise+.25*mid);}
  if(id==='knock'){const q=t%.28;const active=relative<.68;x=active?.7*Math.exp(-q*55)*(.44*Math.sin(2*Math.PI*164*q)+.29*Math.sin(2*Math.PI*310*q)+.27*noise):0;}
  if(id==='signal'){const envelope=Math.sin(Math.PI*relative)**2*(rand()<.09?1:.27);x=.48*noise*envelope+.1*Math.sin(2*Math.PI*(900*t-270*t*relative))*envelope;}
  if(id==='city'){const motor=.5+.4*Math.sin(t*.72)+.1*Math.sin(t*1.2);x=.36*slow*3*motor+.09*Math.sin(2*Math.PI*(54*t+2*Math.sin(t*.5)))*motor+.04*mid;}
  if(id==='cave'){if(rand()<.00013*44100/sampleRate){hit=.36+.42*rand();hit2=0;pan=2*rand()-1;}hit*=Math.exp(-1/(.09*sampleRate));hit2+=1/sampleRate;const pulse=hit*Math.sin(2*Math.PI*(1400*hit2+650*(1-Math.exp(-hit2*8))/8));echo=.999*echo+.0006*pulse;x=.6*pulse+.25*echo;}
  const edge=Math.max(0,Math.min(1,t/.012,(duration-t)/.07));
  const v=Math.max(-1,Math.min(1,x*intensity*edge));
  left[i]=v*(1-Math.max(0,pan)*.25);right[i]=v*(1-Math.max(0,-pan)*.25);
 }
 return {sampleRate,length:n,duration:n/sampleRate,numberOfChannels:2,getChannelData(i){if(i===0)return left;if(i===1)return right;throw Error('Canal inexistente.');}};
}
