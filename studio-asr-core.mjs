export const ASR_VERSION='3.8.1';
export const ASR_MODEL='Xenova/whisper-tiny';
export const ASR_REVISION='5332fcc35e32a33b86612b9a57a89be7906102b1';
export const ASR_RUNTIME_CACHE='resonancia-asr-runtime-v1';
export const ASR_MODEL_CACHE='resonancia-asr-model-v1';
const base='https://cdn.jsdelivr.net/npm/@huggingface/transformers@'+ASR_VERSION+'/dist/';
export const ASR_RUNTIME_BASE=base;
export const ASR_RUNTIME_FILES=[base+'transformers.web.min.js',base+'ort-wasm-simd-threaded.jsep.mjs',base+'ort-wasm-simd-threaded.jsep.wasm'];
const modelBase='https://huggingface.co/'+ASR_MODEL+'/resolve/'+ASR_REVISION+'/';
export const ASR_MODEL_FILES=['config.json','generation_config.json','tokenizer.json','tokenizer_config.json','preprocessor_config.json','onnx/encoder_model_quantized.onnx','onnx/decoder_model_merged_quantized.onnx'].map(x=>modelBase+x);
export const MAX_ASR_SECONDS=600;
export async function missingArtifacts(cacheStorage=globalThis.caches){
 if(!cacheStorage)throw Error('La caché local no está disponible en este navegador.');
 const groups=[[ASR_RUNTIME_CACHE,ASR_RUNTIME_FILES],[ASR_MODEL_CACHE,ASR_MODEL_FILES]];
 const missing=[];for(const [name,files] of groups){const cache=await cacheStorage.open(name);for(const url of files){const r=await cache.match(url);if(!r?.ok)missing.push(url)}}
 return missing;
}
export function mixToMono16k(mix,{start=0,end=mix?.duration,limit=MAX_ASR_SECONDS}={}){
 if(!mix||!Number.isFinite(mix.sampleRate)||mix.sampleRate<=0||!Array.isArray(mix.channels)||!mix.channels.length||mix.channels.some(c=>!(c instanceof Float32Array)||c.length!==mix.channels[0].length))throw Error('Mezcla de audio inválida.');
 const duration=mix.channels[0].length/mix.sampleRate;
 start=Number(start);end=end==null?duration:Number(end);
 if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||end>duration+.01)throw Error('Intervalo de transcripción inválido.');
 end=Math.min(end,duration);if(end-start>limit+.0001)throw Error('Elegí un intervalo de hasta '+Math.round(limit/60)+' minutos.');
 const size=Math.ceil((end-start)*16000),out=new Float32Array(size),ratio=mix.sampleRate/16000,n=mix.channels.length;
 // Box average when downsampling minimizes aliasing; linear interpolation for lower rates.
 for(let i=0;i<size;i++){const p=start*mix.sampleRate+i*ratio;let x=0;
  if(ratio>=1){const lo=Math.floor(p),hi=Math.max(lo+1,Math.ceil(p+ratio));let weight=0;
   for(let j=lo;j<hi;j++){const w=Math.max(0,Math.min(p+ratio,j+1)-Math.max(p,j));if(j<0||j>=mix.channels[0].length||w<=0)continue;for(const c of mix.channels)x+=c[j]*w/n;weight+=w;}x=weight?x/weight:0;
  }else{const lo=Math.floor(p),f=p-lo;for(const c of mix.channels)x+=((c[lo]||0)*(1-f)+(c[lo+1]||0)*f)/n;}
  out[i]=Math.max(-1,Math.min(1,Number.isFinite(x)?x:0));
 }
 return out;
}
export function formatTimestamp(value){let t=Math.max(0,Math.round(Number(value||0)*1000));const ms=t%1000;t=Math.floor(t/1000);const sec=t%60;t=Math.floor(t/60);const min=t%60;const h=Math.floor(t/60);return [h,min,sec].map(x=>String(x).padStart(2,'0')).join(':')+','+String(ms).padStart(3,'0')}
export function formatSrt(segments){return segments.filter(s=>s.text?.trim()&&Number.isFinite(s.start)&&Number.isFinite(s.end)&&s.end>=s.start).map((s,i)=>(i+1)+'\n'+formatTimestamp(s.start)+' --> '+formatTimestamp(s.end)+'\n'+s.text.trim()).join('\n\n')+'\n'}
export function cleanSegments(result,offset,duration){
 let list=Array.isArray(result?.chunks)?result.chunks:[];
 let segments=list.map(c=>({start:offset+Math.max(0,Math.min(duration,Number(c.timestamp?.[0])||0)),end:offset+Math.max(0,Math.min(duration,c.timestamp?.[1]==null?duration:Number(c.timestamp[1])||0)),text:String(c.text||'').trim()})).filter(s=>s.text&&s.end>=s.start);
 if(!segments.length&&String(result?.text||'').trim())segments=[{start:offset,end:offset+duration,text:String(result.text).trim()}];return segments;
}