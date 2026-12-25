import {ASR_MODEL,ASR_REVISION,ASR_RUNTIME_CACHE,ASR_MODEL_CACHE,ASR_RUNTIME_BASE,ASR_RUNTIME_FILES,MAX_ASR_SECONDS,missingArtifacts,cleanSegments} from './studio-asr-core.mjs';
let pipe=null,busy=false;
const send=(type,data={})=>self.postMessage({type,...data});
async function prepare(allowDownload){
 if(pipe)return;
 if(!allowDownload){const missing=await missingArtifacts();if(missing.length)throw Error('Faltan recursos en caché. Descargá nuevamente el modelo con conexión.');}
 const cache=await caches.open(ASR_RUNTIME_CACHE);
 for(let i=0;i<ASR_RUNTIME_FILES.length;i++){const url=ASR_RUNTIME_FILES[i];if(!(await cache.match(url))?.ok){if(!allowDownload)throw Error('Runtime incompleto.');send('progress',{detail:'Descargando motor de audio '+(i+1)+'/'+ASR_RUNTIME_FILES.length});const response=await fetch(url,{mode:'cors',credentials:'omit'});if(!response.ok)throw Error('No se pudo descargar el motor ('+response.status+').');await cache.put(url,response);}}
 send('progress',{detail:'Cargando motor de reconocimiento…'});
 const {pipeline,env}=await import(ASR_RUNTIME_FILES[0]);
 env.allowLocalModels=!allowDownload;env.allowRemoteModels=allowDownload;env.useBrowserCache=false;env.useCustomCache=true;env.customCache=await caches.open(ASR_MODEL_CACHE);
 env.backends.onnx.wasm.numThreads=1;env.backends.onnx.wasm.proxy=false;env.backends.onnx.wasm.wasmPaths=ASR_RUNTIME_BASE;
 const cb=p=>{const file=String(p.file||'');send('progress',{detail:p.status==='progress'?'Descargando '+file:p.status==='done'?'Guardado: '+file:'Preparando '+file,progress:p.status==='progress'?Number(p.progress):undefined})};
 pipe=await pipeline('automatic-speech-recognition',ASR_MODEL,{device:'wasm',dtype:'q8',revision:ASR_REVISION,local_files_only:!allowDownload,progress_callback:cb});
 const missing=await missingArtifacts();if(missing.length){await pipe.dispose?.();pipe=null;throw Error('No se pudo confirmar la caché completa: '+missing.length+' archivos pendientes. Revisá el espacio disponible.');}
 // Do not allow inference to silently download files after the explicit preparation step.
 env.allowLocalModels=true;env.allowRemoteModels=false;
}
self.onmessage=async({data:m})=>{if(busy)return;busy=true;try{
 if(m.type==='prepare'){await prepare(Boolean(m.allowDownload));send('ready',{offline:true});}
 else if(m.type==='transcribe'){const pcm=m.pcm;if(!(pcm instanceof Float32Array)||pcm.length>MAX_ASR_SECONDS*16000||pcm.length===0)throw Error('Audio fuera de los límites.');await prepare(false);
  const allowed=['auto','spanish','english','italian','portuguese','french','german'];if(!allowed.includes(m.language))throw Error('Idioma no válido.');
  let segments=[];const step=25*16000,total=Math.ceil(pcm.length/step),offset=Number(m.offset)||0;
  for(let i=0;i<total;i++){const chunk=pcm.subarray(i*step,Math.min((i+1)*step,pcm.length));send('progress',{detail:'Reconociendo fragmento '+(i+1)+' de '+total,progress:100*i/total});
   // Skip genuinely silent windows instead of inventing words.
   let energy=0;for(let j=0;j<chunk.length;j+=16)energy+=chunk[j]*chunk[j];if(Math.sqrt(energy/Math.ceil(chunk.length/16))<0.0002)continue;
   const options={task:'transcribe',return_timestamps:true};if(m.language!=='auto')options.language=m.language;
   const output=await pipe(chunk,options);const parts=cleanSegments(output,offset+i*25,chunk.length/16000);segments.push(...parts);send('segment',{segments:parts});
  }
  send('result',{segments,text:segments.map(s=>s.text).join(' ').trim()});
 }else throw Error('Solicitud desconocida.');
 }catch(error){send('error',{message:error?.message||String(error)});}finally{busy=false;}};
