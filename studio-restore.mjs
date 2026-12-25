
/**
 * Restauración local. Modelo neural RNNoise v0.2 mediante @shiguredo/rnnoise-wasm@2025.1.5.
 * El archivo público, de 4.83 MB, incluye WASM y pesos: no se envía audio ni se requiere cuenta.
 */
export const NOISE_MODEL=Object.freeze({
 version:'2025.1.5',bytes:4827304,
 url:'https://cdn.jsdelivr.net/npm/@shiguredo/rnnoise-wasm@2025.1.5/dist/rnnoise.js',
 sha256:'e6958293a0118bf9860cb2753332f7562531cc987c914552c426cd7d7180a63e',
 cache:'resonancia-rnnoise-2025.1.5'
});
const clamp=x=>Number.isFinite(x)?Math.max(-1,Math.min(1,x)):0;
const tick=()=>new Promise(r=>setTimeout(r,0));
function check(signal){if(signal?.aborted)throw new DOMException('Operación cancelada.','AbortError');}
function report(fn,phase,progress){fn?.({phase,progress:Math.min(1,Math.max(0,progress))});}
let model=null,loading=null,lastCached=false;
async function verifiedBytes(response){
 if(!response||!response.ok)throw Error('No se pudo obtener el modelo de voz.');
 const bytes=await response.arrayBuffer();
 if(bytes.byteLength!==NOISE_MODEL.bytes)throw Error('Tamaño del modelo inesperado.');
 if(!globalThis.crypto?.subtle)throw Error('Se requiere un contexto seguro para verificar el modelo.');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(hash!==NOISE_MODEL.sha256)throw Error('La integridad del modelo de voz no coincide.');
 return bytes;
}
async function getCache(){try{return typeof caches!=='undefined'?await caches.open(NOISE_MODEL.cache):null;}catch{return null;}}
export async function noiseModelStatus(){
 const cache=await getCache();let cached=false;
 try{const response=await cache?.match(NOISE_MODEL.url);if(response){await verifiedBytes(response);cached=true;}}catch{}
 return {available:!!model||cached,cached,version:NOISE_MODEL.version};
}
async function acquire({signal,onProgress}={}){
 check(signal);report(onProgress,'modelo',0);
 const cache=await getCache();let bytes;
 try{const existing=await cache?.match(NOISE_MODEL.url);if(existing)bytes=await verifiedBytes(existing);}catch{try{await cache?.delete(NOISE_MODEL.url);}catch{}}
 lastCached=!!bytes;
 if(!bytes){
  check(signal);
  const response=await fetch(NOISE_MODEL.url,{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',signal});
  bytes=await verifiedBytes(response);check(signal);
  try{if(cache){await cache.put(NOISE_MODEL.url,new Response(bytes.slice(0),{status:200,headers:{'Content-Type':'text/javascript'}}));lastCached=true;}}catch{}
 }
 check(signal);report(onProgress,'modelo',.8);
 const url=URL.createObjectURL(new Blob([bytes],{type:'text/javascript'}));
 try {
  const {Rnnoise}=await import(url);const ready=await Rnnoise.load();
  if(ready.frameSize!==480||typeof ready.createDenoiseState!=='function')throw Error('El modelo devolvió una interfaz inesperada.');
  check(signal);report(onProgress,'modelo',1);return ready;
 } finally {URL.revokeObjectURL(url);}
}
export async function prepareNoiseModel({signal,onProgress}={}){
 check(signal);
 if(!model){
  if(!loading)loading=acquire({signal,onProgress}).then(m=>(model=m)).finally(()=>{loading=null;});
  await loading;
 }
 check(signal);report(onProgress,'modelo',1);
 return {method:'rnnoise',cached:lastCached,version:NOISE_MODEL.version};
}
function sourceMeta(source){
 const {length,sampleRate,numberOfChannels}=source||{};
 if(!Number.isInteger(length)||length<1||!Number.isInteger(sampleRate)||sampleRate<8000||sampleRate>192000||![1,2].includes(numberOfChannels)||typeof source.getChannelData!=='function')throw Error('El audio debe ser mono o estéreo y válido.');
 if(length/sampleRate>1200||length*numberOfChannels>40e6)throw Error('El audio supera el límite de memoria de restauración. Procesá fragmentos más cortos.');
 const channels=Array.from({length:numberOfChannels},(_,i)=>source.getChannelData(i));
 if(channels.some(c=>c?.length!==length))throw Error('Canales inválidos.');
 return {length,sampleRate,numberOfChannels,channels};
}
function makeSource(channels,sampleRate){
 return {sampleRate,numberOfChannels:channels.length,length:channels[0].length,duration:channels[0].length/sampleRate,getChannelData(i){if(!channels[i])throw Error('Canal inexistente.');return channels[i];}};
}
async function resample(input,srcRate,dstRate,size,signal){
 if(srcRate===dstRate&&size===input.length)return input;
 const out=new Float32Array(size),ratio=srcRate/dstRate;
 // Interpolación para subir; media ponderada de las muestras al bajar (antialiasing básico).
 for(let i=0;i<size;i++){
  const pos=i*ratio,k=Math.min(input.length-1,Math.floor(pos)),f=pos-k;
  if(ratio>1){let sum=0,w=0;for(let n=k;n<Math.min(input.length,pos+ratio);n++){const weight=Math.max(0,Math.min(n+1,pos+ratio)-Math.max(n,pos));sum+=clamp(input[n])*weight;w+=weight;}out[i]=w?sum/w:0;}
  else out[i]=clamp(input[k])*(1-f)+clamp(input[Math.min(input.length-1,k+1)])*f;
  if((i&262143)===0){check(signal);await tick();}
 }
 return out;
}
async function processWithModel(meta,ready,strength,signal,onProgress){
 const targetRate=48000,frameSize=480;
 if(ready.frameSize!==frameSize)throw Error('Tamaño de trama RNNoise inesperado.');
 const size=Math.ceil(meta.length*targetRate/meta.sampleRate),out=[];
 for(let ch=0;ch<meta.numberOfChannels;ch++){
  check(signal);
  const original=meta.channels[ch],input=await resample(original,meta.sampleRate,targetRate,size,signal),clean=new Float32Array(size);
  const frames=Math.ceil(size/frameSize)+1;
  const state=ready.createDenoiseState(),frame=new Float32Array(frameSize);
  try{
   for(let n=0;n<frames;n++){
    check(signal);const start=n*frameSize,writeAt=(n-1)*frameSize;
    for(let j=0;j<frameSize;j++)frame[j]=start+j<size?clamp(input[start+j])*32768:0;
    state.processFrame(frame);
    // RNNoise usa solapamiento de ventanas; compensa un frame de retardo.
    if(n>0)for(let j=0;j<frameSize&&writeAt+j<size;j++)clean[writeAt+j]=clamp(frame[j]/32768);
    if((n%40)===0||n===frames-1){report(onProgress,'restauracion',(ch+(n+1)/frames)/meta.numberOfChannels);await tick();}
   }
  }finally{state.destroy();}
  const restored=await resample(clean,targetRate,meta.sampleRate,meta.length,signal),mixed=new Float32Array(meta.length);
  for(let n=0;n<mixed.length;n++){mixed[n]=clamp(clamp(original[n])*(1-strength)+restored[n]*strength);if((n&262143)===0){check(signal);await tick();}}
  out.push(mixed);
 }
 return makeSource(out,meta.sampleRate);
}
async function basicDsp(meta,strength,signal,onProgress){
 // Alternativa clásica: filtro de graves de 70 Hz y compuerta suave según envolvente de amplitud.
 // No utiliza IA ni promete eliminar ruido de fondo cuando habla la voz.
 const out=[];
 for(let ch=0;ch<meta.numberOfChannels;ch++){
  const src=meta.channels[ch],dst=new Float32Array(src.length);
  const hp=Math.exp(-2*Math.PI*70/meta.sampleRate),release=Math.exp(-1/(.12*meta.sampleRate)),attack=Math.exp(-1/(.008*meta.sampleRate));
  let prev=0,y=0,env=0,gate=1;
  for(let i=0;i<src.length;i++){
   let x=clamp(src[i]);y=hp*(y+x-prev);prev=x;env=Math.max(Math.abs(y),env*release);const target=.25+.75*Math.min(1,env/.022);
   gate=target+(gate-target)*(target>gate?attack:release);dst[i]=clamp(x*(1-strength)+y*gate*strength);
   if((i&65535)===0){check(signal);report(onProgress,'restauracion',(ch+i/src.length)/meta.numberOfChannels);await tick();}
  }out.push(dst);
 }
 report(onProgress,'restauracion',1);check(signal);return makeSource(out,meta.sampleRate);
}
export async function restoreNoise(source,{strength=1,signal,onProgress,allowFallback=false,loadModel}={}){
 const meta=sourceMeta(source);strength=Number(strength);if(!Number.isFinite(strength)||strength<0||strength>1)throw Error('Intensidad de limpieza inválida.');
 check(signal);let ready;
 try{
  if(loadModel)ready=await loadModel();
  else{await prepareNoiseModel({signal,onProgress});ready=model;}
  check(signal);
  const result=await processWithModel(meta,ready,strength,signal,onProgress);
  check(signal);report(onProgress,'restauracion',1);return {source:result,method:'rnnoise'};
 }catch(error){
  if(signal?.aborted||error?.name==='AbortError'||!allowFallback)throw error;
  return {source:await basicDsp(meta,strength,signal,onProgress),method:'dsp',warning:'Modelo de IA no disponible; se aplicó un filtro y compuerta clásicos, no IA.'};
 }
}
