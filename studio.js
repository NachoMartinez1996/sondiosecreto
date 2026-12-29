import './studio-navigation.js';
import {restoreNoise,prepareNoiseModel,noiseModelStatus} from './studio-restore.mjs';
import {GENERATED_EFFECTS,generateEffect} from './studio-soundgen.mjs';
import {mountTranscription} from './studio-transcription.mjs';
import {installCloud} from './studio-cloud.mjs';
import {renderMix,encodeWav,findSilences,waveform,PRESETS,createEffect,EFFECTS} from './studio-audio.mjs';
import {confirmAction} from './components/dialogs.js';
import {uid,newProject,listProjects,saveProject,getProject,deleteProject,listAssets,putAsset,getAsset,makeBackup,makeLibraryBackup,restoreBackup,projectVersion,verifyProjectAssets,listPrevious,recoverProject,validateProject,decodeBackup,appendTakeChunk,listInterruptedTakes} from './studio-store.mjs';
const $=id=>document.getElementById('studio-'+id), clone=x=>JSON.parse(JSON.stringify(x)), num=(el,f=0)=>Number.isFinite(Number(el.value))?Number(el.value):f, cap=(v,min,max)=>Math.min(max,Math.max(min,v)), sec=v=>Math.round(v*100)/100, fmt=t=>{const v=Math.max(0,Math.floor(t||0));return Math.floor(v/60)+':'+String(v%60).padStart(2,'0')}, duration=p=>Math.max(0,...p.tracks.flatMap(t=>t.clips.map(c=>c.start+c.duration)));
const makeTrack=(name='Pista de audio')=>({id:uid(),name,gain:1,pan:0,muted:false,solo:false,clips:[]});
let asrPanel=null,advancedOwner=null, project=null,selected=null,assets=[],sources=new Map(),ctx,undo=[],redo=[],saveTimer,saveChain=Promise.resolve(),revision=0,savedRevision=0,busy=0,lastSaveError=null,rec=null,silences=[],coverUrl,playerUrls=new Map(),promptFrame=0;
const maxSeconds=1080, activeKey='resonancia-active-project-v1';
const journalPrefix='resonancia-draft-v2:', journalSession=uid(), backupKey='resonancia-backup-prepared-v2';
let dbVersion=null,journalFailed=false;
function journalKey(){return journalPrefix+project.id+':'+journalSession;}
function stageDraft(){
 try{
   const record={project:withHistory(),revision,at:new Date().toISOString()};
   validateProject(record.project);
   localStorage.setItem(journalKey(),JSON.stringify(record));journalFailed=false;
 }catch{journalFailed=true;}
}
function clearDraft(key,captured){
 try{const v=JSON.parse(localStorage.getItem(key)||'null');if(v?.revision===captured)localStorage.removeItem(key);}catch{}
}
async function storageStatus(){
 let persistent;
 try{persistent=await navigator.storage?.persisted?.()}catch{}
 $('storage-state').textContent=persistent===true?'Almacenamiento persistente concedido por el navegador.':persistent===false?'Almacenamiento no persistente: el navegador podría liberar datos.':'No se pudo confirmar la protección del navegador.';
 try{const at=localStorage.getItem(backupKey);$('backup-state').textContent=at?'Último respaldo preparado y verificado: '+new Date(at).toLocaleString('es-AR')+'. Comprobá que lo descargaste.':'Todavía no hay fecha de respaldo preparado en esta versión.';}catch{}
}
async function listRecovery(){
 const target=$('recovery-list');target.replaceChildren();let damaged=0,count=0;
 function show(p,at,label){
   try{validateProject(p);}catch{damaged++;return;}
   const div=el('div','','library-item');
   div.append(el('strong',p.title+' · '+label+' · '+new Date(at||p.updatedAt).toLocaleString('es-AR')),
     button('Recuperar como copia',enqueue(async()=>{
       if(!await confirmAction('Se abrirá una copia independiente. No se reemplazará el proyecto original.',{accept:'Recuperar copia'}))return;
       // Do not discard the unsaved active draft or another tab’s draft.
       if(project&&savedRevision!==revision){stageDraft();if(journalFailed)throw Error('Exportá el borrador activo antes de recuperar otra copia.');}
       await saveChain.catch(()=>{});clearTimeout(saveTimer);
       const restored=await recoverProject(p);await load(restored);notice('Borrador recuperado como copia independiente. El original se conservó.');
     })),
     button('Exportar copia',enqueue(async()=>download(await makeBackup(p),filename(p.title)+'-recuperacion.resonancia'))),
     button('Exportar metadatos',()=>download(new Blob([JSON.stringify(p,null,2)],{type:'application/json'}),filename(p.title)+'-metadatos.json')));
   target.append(div);count++;
 }
 try{
   const keys=Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter(k=>k?.startsWith(journalPrefix));
   for(const key of keys){try{const r=JSON.parse(localStorage.getItem(key));show(r.project,r.at,'borrador de edición');}catch{damaged++;}}
 }catch{damaged++;}
 try{for(const p of await listPrevious())show(p,p.updatedAt,'versión anterior guardada');}catch{damaged++;}
 try{for(const take of await listInterruptedTakes()){
   if(rec?.takeId===take.takeId)continue;
   const div=el('div','','library-item');
   div.append(el('strong',take.name+' · toma interrumpida · '+new Date(take.at).toLocaleString('es-AR')),el('p','Solo se recuperan los fragmentos efectivamente guardados; la toma puede estar incompleta o no ser reproducible.','quiet'),
     button('Descargar fragmentos de la toma',()=>download(take.blob,take.name)),
     button('Guardar copia en la biblioteca',enqueue(async()=>{
       if(!await confirmAction('Guardar los fragmentos como un original nuevo. Pueden estar incompletos; el borrador de la grabación se conservará.',{accept:'Guardar copia'}))return;
       let length=0;try{const src=await decode(take.blob);length=src.length/src.sampleRate}catch{}
       const a=await putAsset(take.blob,{name:'Recuperación · '+take.name,kind:'audio',duration:length});
       assets.push(a);renderLibrary();notice('Fragmentos guardados como original independiente.');
     })));
   target.append(div);count++;
 }}catch{damaged++;}
 if(!count)target.append(el('p','No hay copias de recuperación disponibles en este dispositivo.','quiet'));
 if(damaged)target.append(el('p','Hay registros que no se pudieron leer. Se conservaron sin modificaciones.','quiet'));
}

function notice(msg){$('status').textContent=msg}
function saved(msg){$('saved').textContent=msg}
function error(e){notice(e?.message||String(e));console.error(e)}
function download(blob,name){const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1e4)}
function filename(s){return String(s||'resonancia').replace(/[^\p{L}\p{N}_-]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,100)||'resonancia'}
function player(which,blob){const a=$(which);a.pause();if(playerUrls.has(which))URL.revokeObjectURL(playerUrls.get(which));const u=URL.createObjectURL(blob);playerUrls.set(which,u);a.src=u;a.hidden=false;return a}
function stopMix(){const a=$('mix-player');a.pause();a.hidden=true;$('mix-info').textContent=''}
function enqueue(fn){return async(e)=>{if(busy){notice('Esperá a que termine el procesamiento actual.');return;}busy++;try{await fn(e)}catch(err){error(err)}finally{busy--;}}}
function on(id,event,fn){$(id).addEventListener(event,fn)}
for(const event of ['click','change'])document.getElementById('studio').addEventListener(event,e=>{if((!project||busy)&&e.target.closest('button,input,select,textarea')&&!e.target.closest('a')&&!e.target.closest('[data-studio-nav],#guide-open')&&!(advancedOwner&&e.target.closest('#'+advancedOwner))){e.preventDefault();e.stopImmediatePropagation();notice(!project?'Esperá que se abra el almacenamiento local.':'Esperá que termine el procesamiento actual.');}},true);
function setLastProject(){try{localStorage.setItem(activeKey,project.id)}catch{}}
function snapshot(){const copy=clone(project);delete copy.history;return copy}
function withHistory(){const copy=snapshot();const history={undo:[],redo:[]};let size=0;for(const [key,items] of [['undo',undo],['redo',redo]]){for(const q of items.slice(-20).reverse()){const n=JSON.stringify(q).length;if(size+n>1000000)break;size+=n;history[key].unshift(q);}}copy.history=history;return copy}
function change(mut,{rerender=true}={}){if(!project)return;undo.push(snapshot());if(undo.length>50)undo.shift();redo=[];mut(project);project.updatedAt=new Date().toISOString();silences=[];stopMix();queueSave();if(rerender)render();else updateHistory()}
function queueSave(){revision++;stageDraft();saved(journalFailed?'Guardando… (copia de emergencia no disponible)':'Guardando…');clearTimeout(saveTimer);saveTimer=setTimeout(()=>{flush().catch(error)},300)}
async function flush(){clearTimeout(saveTimer);if(!project)return;const captured=revision,copy=withHistory(),key=journalKey();
 if(savedRevision===captured&&!lastSaveError)return saveChain;
 saveChain=saveChain.catch(()=>{}).then(async()=>{try{
   // A second flush of the same revision must not replace the previous checkpoint.
   if(savedRevision>=captured&&!lastSaveError)return;
   const stored=await saveProject(copy,{expectedVersion:dbVersion});dbVersion=projectVersion(stored);
   savedRevision=Math.max(savedRevision,captured);lastSaveError=null;clearDraft(key,captured);
   if(revision===captured)saved('Guardado local');setLastProject();
 }catch(err){lastSaveError=err;saved(journalFailed?'No guardado · exportá ahora':'No guardado · borrador de emergencia');throw err}});
 return saveChain;
}
window.resonanciaBeforeUpdate=async()=>{if(rec||busy)return false;try{await flush();return !lastSaveError}catch{return false}};
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(project&&savedRevision!==revision)flush().catch(()=>{});if(rec?.r.state==='recording')try{rec.r.requestData()}catch{}}});window.addEventListener('pagehide',()=>{if(project&&savedRevision!==revision)flush().catch(()=>{})});window.addEventListener('beforeunload',e=>{if(rec||savedRevision!==revision||busy||lastSaveError){e.preventDefault();e.returnValue=''}})
function audioContext(){if(!ctx)ctx=new (window.AudioContext||window.webkitAudioContext)();return ctx}
async function decode(blob){if(blob.size>256*1024*1024)throw Error('El archivo supera 256 MiB.');try{return await audioContext().decodeAudioData(await blob.arrayBuffer())}catch{throw Error('El navegador no pudo leer este formato de audio. Probá WAV, MP3, OGG o WebM.')}}
async function getSource(id){if(sources.has(id))return sources.get(id);const a=await getAsset(id);if(!a?.blob)throw Error('Falta un archivo fuente en la biblioteca. Restaurá un respaldo que incluya los originales.');const source=await decode(a.blob);sources.set(id,source);return source}
function activeTrack(){return project.tracks.find(t=>t.id===$('target').value)||project.tracks[0]}
function activeClip(){if(!selected)return {};const track=project.tracks.find(t=>t.id===selected.trackId);return {track,clip:track?.clips.find(c=>c.id===selected.clipId)}}
function ensureTracks(){if(!project.tracks.length)project.tracks.push(makeTrack('Pista 1'));project.podcast=project.podcast||{}}
async function load(p){await verifyProjectAssets(p);dbVersion=projectVersion(p);asrPanel?.reset();transcriptSource=null;project=p;ensureTracks();undo=Array.isArray(p.history?.undo)?p.history.undo.slice(-20).filter(x=>x?.id===p.id&&Array.isArray(x.tracks)):[];redo=Array.isArray(p.history?.redo)?p.history.redo.slice(-20).filter(x=>x?.id===p.id&&Array.isArray(x.tracks)):[];delete project.history;selected=null;silences=[];revision++;savedRevision=revision;lastSaveError=null;setLastProject();await reloadLists();render();saved('Guardado local');void storageStatus();if($('recovery').open)void listRecovery()}
async function reloadLists(){assets=await listAssets();const items=await listProjects();const select=$('project-list');select.replaceChildren(...items.map(p=>opt(p.id,p.title)));if(!items.some(p=>p.id===project.id))select.append(opt(project.id,project.title));select.value=project.id;renderLibrary()}
function opt(value,label){const o=document.createElement('option');o.value=value;o.textContent=label;return o}
function el(tag,text='',cls=''){const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e}
function button(label,action,cls=''){const b=el('button',label,cls);b.type='button';b.addEventListener('click',action);return b}
function field(label,inp){const l=el('label',label);l.append(inp);return l}
function input(type,value,onchange,opts={}){const i=el('input');i.type=type;Object.assign(i,opts);if(type==='checkbox')i.checked=Boolean(value);else i.value=value;i.addEventListener('change',()=>onchange(i));return i}
function updateHistory(){$('undo').disabled=!undo.length;$('redo').disabled=!redo.length;$('duration').textContent=fmt(duration(project));}
function render(){if(!project)return;const before=$('target').value;$('title').value=project.title;$('active-title').textContent=project.title;$('active-title').title=project.title;const opts=project.tracks.map(t=>opt(t.id,t.name));$('target').replaceChildren(...opts);$('target').value=project.tracks.some(t=>t.id===before)?before:project.tracks[0].id;$('clip-target').replaceChildren(...project.tracks.map(t=>opt(t.id,t.name)));renderTracks();renderTimeline();renderClip();for(const e of $('podcast').querySelectorAll('[data-meta]'))e.value=project.podcast[e.dataset.meta]||'';updateCover();updateHistory()}
function renderTimeline(){const target=$('timeline'),len=Math.max(1,duration(project));target.replaceChildren();for(const track of project.tracks){target.append(el('small',track.name));const row=el('div','','timeline-row');for(const c of track.clips){const b=button(assetName(c.assetId),()=>selectClip(track,c),'timeline-clip');b.title=assetName(c.assetId)+' · '+sec(c.start)+' s';b.style.left=(100*c.start/len)+'%';b.style.width=Math.max(.2,100*c.duration/len)+'%';row.append(b)}target.append(row)}}
function assetName(id){return assets.find(a=>a.id===id)?.name||'Audio'}
function selectClip(track,c){selected={trackId:track.id,clipId:c.id};silences=[];renderTracks();renderClip();$('clip').scrollIntoView({block:'nearest',behavior:'smooth'})}
function renderTracks(){const target=$('tracks');target.replaceChildren();for(const t of project.tracks){const box=el('div','','track'),top=el('div','','row'),title=el('h3',t.name);top.append(title,button('Quitar pista',enqueue(async()=>{if(project.tracks.length===1){notice('Conservá al menos una pista.');return;}if(await confirmAction('¿Quitar esta pista y sus clips del proyecto? Los archivos originales quedan en la biblioteca.'))change(p=>{p.tracks=p.tracks.filter(x=>x.id!==t.id);selected=null})})));box.append(top);const g=el('div','','grid two');g.append(field('Nombre',input('text',t.name,i=>change(()=>t.name=i.value.trim()||'Pista'),{maxLength:120})),field('Volumen (%)',input('number',Math.round(t.gain*100),i=>change(()=>t.gain=cap(num(i,100),0,300)/100),{min:0,max:300,step:5})),field('Panorama (-1 izq., +1 der.)',input('number',t.pan,i=>change(()=>t.pan=cap(num(i),-1,1)),{min:-1,max:1,step:.1})),field('Silenciar',input('checkbox',t.muted,i=>change(()=>t.muted=i.checked)),),field('Solo',input('checkbox',t.solo,i=>change(()=>t.solo=i.checked))));box.append(g);const clips=el('div','','clips');if(!t.clips.length)clips.append(el('p','Sin clips: importá, grabá o agregá un sonido desde la biblioteca.','quiet'));for(const c of t.clips){const b=button(assetName(c.assetId)+' · '+sec(c.start)+' s → '+sec(c.start+c.duration)+' s',()=>selectClip(t,c),'clip-btn');b.setAttribute('aria-pressed',String(selected?.clipId===c.id&&selected?.trackId===t.id));clips.append(b)}box.append(clips);target.append(box)}}
function normalized(e={}){return {...(PRESETS[e.preset]||PRESETS.none||{}),...e}}
function renderClip(){clearRestorationPreview();const {track,clip:c}=activeClip();$('clip').hidden=!c;if(!c)return;$('clip-title').textContent=track.name+' · '+assetName(c.assetId);const e=normalized(c.effects);for(const [id,v] of Object.entries({start:c.start,offset:c.offset,length:c.duration,gain:c.gain*100,'fade-in':c.fadeIn,'fade-out':c.fadeOut,'split-point':sec(c.duration/2),preset:c.effects?.preset||'none',compression:e.compression??1,gate:e.noiseGate??0,highpass:e.highpass??0,lowpass:e.lowpass??0}))$(id).value=v;$('normalize').checked=!!e.normalize;$('clip-target').value=track.id;$('cut-silence').disabled=true;$('silence-info').textContent='';$('original-player').pause();$('original-player').hidden=true;const id=c.id;getSource(c.assetId).then(source=>{if(activeClip().clip?.id===id)drawWave(source,c)}).catch(error)}
function drawWave(source,c){const canvas=$('wave'),g=canvas.getContext('2d'),w=canvas.width,h=canvas.height;g.clearRect(0,0,w,h);g.fillStyle='#86aabe38';g.fillRect(w*c.offset/(source.length/source.sampleRate),0,w*c.duration/(source.length/source.sampleRate),h);const data=waveform(source,250);g.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()||'#205c77';g.beginPath();data.forEach((v,i)=>{const n=Array.isArray(v)?Math.max(Math.abs(v[0]),Math.abs(v[1])):Math.abs(v);const x=i*w/data.length;g.moveTo(x,h/2-n*h*.47);g.lineTo(x,h/2+n*h*.47)});g.stroke()}
function nextStart(t){return Math.max(0,...t.clips.map(c=>c.start+c.duration))}
function addClip(a,t=activeTrack(),start=nextStart(t)){const len=a.duration;if(!Number.isFinite(len)||len<=0)throw Error('Archivo sin duración válida.');if(start+len>maxSeconds)throw Error('El proyecto supera el límite de procesamiento local de 18 minutos.');const c={id:uid(),assetId:a.id,start,offset:0,duration:len,gain:1,fadeIn:0,fadeOut:0,effects:{preset:'none'}};change(()=>{t.clips.push(c);selected={trackId:t.id,clipId:c.id}})}
async function importAudio(file,t,add=true){const src=await decode(file),length=src.length/src.sampleRate;if(length<=0)throw Error('Audio vacío.');const a=await putAsset(file,{name:file.name||'Grabación',kind:'audio',duration:length});sources.set(a.id,src);assets.push(a);renderLibrary();if(add){try{addClip(a,t)}catch(e){notice('Original guardado en la biblioteca, pero no se pudo añadir: '+e.message);throw e;}}return a}
function renderLibrary(){const list=$('library');list.replaceChildren();for(const a of assets.filter(a=>a.kind!=='cover'&&a.kind!=='image')){const div=el('div','','library-item');div.append(el('strong',a.name+' · '+fmt(a.duration)),button('Escuchar',enqueue(async()=>player('library-player',(await getAsset(a.id)).blob))),button('Agregar a pista',enqueue(async()=>{const source=await getSource(a.id);addClip({...a,duration:source.length/source.sampleRate},activeTrack())})),button('Original',enqueue(async()=>download((await getAsset(a.id)).blob,a.name))));list.append(div)}}
function selectHistory(from,to){if(!from.length)return;to.push(snapshot());project=from.pop();project.updatedAt=new Date().toISOString();selected=null;stopMix();queueSave();render()}
async function updateClip(id,value){const {clip:c}=activeClip();if(!c)return;const s=await getSource(c.assetId),total=s.length/s.sampleRate;change(()=>{if(id==='start')c.start=cap(value,0,Math.max(0,maxSeconds-c.duration));else if(id==='offset'){c.offset=cap(value,0,Math.max(0,total-.01));c.duration=Math.min(c.duration,total-c.offset)}else if(id==='duration')c.duration=cap(value,.01,Math.max(.01,Math.min(total-c.offset,maxSeconds-c.start)));else if(id==='gain')c.gain=cap(value,0,300)/100;else c[id]=cap(value,0,c.duration);c.fadeIn=Math.min(c.fadeIn,c.duration);c.fadeOut=Math.min(c.fadeOut,c.duration)})}
function edits(c,start,end){return {...clone(c),id:uid(),start:c.start+start,offset:c.offset+start,duration:end-start,fadeIn:start===0?Math.min(c.fadeIn,end-start):0,fadeOut:Math.abs(end-c.duration)<.001?Math.min(c.fadeOut,end-start):0}}
async function mix(bypassEffects=false,p=project){const snapshot=clone(p),ids=new Set(snapshot.tracks.flatMap(t=>t.clips.map(c=>c.assetId)));if(!ids.size)throw Error('Agregá por lo menos un fragmento.');const m=new Map();for(const id of ids)m.set(id,await getSource(id));const result=renderMix(snapshot,m,{bypassEffects});if(!result.duration)throw Error('No hay clips audibles en la mezcla. Revisá silencio y solo.');return result}
async function prepare(bypass=false){$('mix-info').textContent='Procesando localmente…';await new Promise(r=>setTimeout(r,20));const result=await mix(bypass);player('mix-player',encodeWav(result));$('mix-info').textContent=(bypass?'Sin efectos de restauración':'Mezcla procesada')+' · '+fmt(result.duration)+' · WAV estéreo';}
async function recStart(){if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('El navegador no permite grabar audio. Podés importar una grabación.');const t=activeTrack(),stream=await navigator.mediaDevices.getUserMedia({audio:true});let r;try{r=new MediaRecorder(stream)}catch(e){stream.getTracks().forEach(x=>x.stop());throw e}const chunks=[],state={r,t,stream,chunks,start:performance.now(),elapsed:0,pausedAt:0,frame:0,takeId:uid(),chunkChain:Promise.resolve(),name:'Toma '+new Date().toISOString().replace(/[:.]/g,'-')+(r.mimeType.includes('mp4')?'.m4a':r.mimeType.includes('ogg')?'.ogg':'.webm')};rec=state;r.addEventListener('dataavailable',e=>{if(e.data.size){
 const seq=chunks.length;chunks.push(e.data);
 state.chunkChain=state.chunkChain.then(()=>appendTakeChunk({takeId:state.takeId,seq,name:state.name,type:r.mimeType||'audio/webm',blob:e.data})).catch(()=>{if(!state.chunkError){state.chunkError=true;notice('No se pudieron guardar los fragmentos de emergencia de la toma. Finalizala para guardar o descargar el original.');}});
 }});r.addEventListener('error',e=>{error(e.error||Error('Falló la grabación'));if(r.state!=='inactive')r.stop()});r.addEventListener('stop',async()=>{busy++;try{await state.chunkChain;const blob=new File(chunks,state.name,{type:r.mimeType||'audio/webm'});if(!blob.size)throw Error('La toma quedó vacía.');let decoded=null,decodeError=null;try{decoded=await decode(blob)}catch(error){decodeError=error}const length=decoded?decoded.length/decoded.sampleRate:0;let asset;
try{asset=await putAsset(blob,{name:blob.name,kind:'audio',duration:length,finishedTake:state.takeId})}catch(error){download(blob,blob.name);notice('No se pudo guardar la toma en la biblioteca. Se preparó el archivo original para descargar: '+error.message);return;}
assets.push(asset);renderLibrary();
if(decodeError){notice('La toma original quedó guardada. El navegador no pudo decodificarla para editar; podés descargar el original desde la biblioteca.');return;}
sources.set(asset.id,decoded);
if(!project.tracks.includes(state.t)){notice('Toma original guardada en la biblioteca; la pista de destino ya no existe.');return;}
try{addClip(asset,state.t);notice('Toma guardada en el proyecto y la biblioteca.')}catch(error){notice('La toma original quedó guardada en la biblioteca, pero no se pudo añadir: '+error.message)}}catch(e){error(e)}finally{state.stream.getTracks().forEach(x=>x.stop());state.node?.disconnect();cancelAnimationFrame(state.frame);rec=null;busy--;syncRec()}});
 try{const ac=audioContext();await ac.resume();state.node=ac.createMediaStreamSource(stream);state.analyser=ac.createAnalyser();state.analyser.fftSize=512;state.node.connect(state.analyser)}catch{}try{r.start(1000)}catch(err){stream.getTracks().forEach(x=>x.stop());rec=null;syncRec();throw err}syncRec();tickRec(state)}
function recToggle(){if(!rec)return;if(rec.r.state==='recording'){rec.r.pause();rec.pausedAt=performance.now();rec.elapsed+=rec.pausedAt-rec.start}else if(rec.r.state==='paused'){rec.r.resume();rec.start=performance.now()}syncRec()}
function tickRec(st){if(rec!==st)return;const ms=st.elapsed+(st.r.state==='recording'?performance.now()-st.start:0);$('time').textContent=fmt(ms/1000);if(ms/1000>=maxSeconds&&st.r.state!=='inactive'){st.r.stop();return}if(st.analyser){const a=new Uint8Array(st.analyser.fftSize),c=$('live-wave'),g=c.getContext('2d');st.analyser.getByteTimeDomainData(a);g.clearRect(0,0,c.width,c.height);g.beginPath();g.strokeStyle='#529cb9';a.forEach((v,i)=>{const x=i*c.width/a.length,y=v*c.height/256;i?g.lineTo(x,y):g.moveTo(x,y)});g.stroke()}st.frame=requestAnimationFrame(()=>tickRec(st))}
function syncRec(){const state=rec?.r.state;$('record').disabled=!!rec;$('pause').disabled=!rec||state==='inactive';$('stop').disabled=!rec||state==='inactive';$('pause').textContent=state==='paused'?'Continuar':'Pausar';$('rec-state').textContent=state==='paused'?'En pausa':state==='recording'?'Grabando…':rec?'Guardando toma…':'Sin grabar';$('live-wave').hidden=!rec;const shortcut=$('rec-link');shortcut.hidden=!rec;shortcut.textContent=(state==='paused'?'Toma en pausa':state==='recording'?'Grabando…':'Guardando toma…')+' · Ir a grabación';for(const id of ['new','delete','import-backup','project-list','target'])$(id).disabled=!!rec}
function updateCover(){const id=project.podcast.coverAssetId,img=$('cover-preview');if(coverUrl){URL.revokeObjectURL(coverUrl);coverUrl=null}img.hidden=true;if(id)getAsset(id).then(a=>{if(project?.podcast.coverAssetId===id&&a?.blob){if(coverUrl)URL.revokeObjectURL(coverUrl);coverUrl=URL.createObjectURL(a.blob);img.src=coverUrl;img.hidden=false}}).catch(error)}
function promptText(){return ['intro','script','outro'].map(id=>project.podcast[id]||'').filter(Boolean).join('\n\n')||'Todavía no hay guion. Escribilo en la ficha del episodio.'}
let scrolling=false,lastFrame=0;
function promptTick(t){if(!scrolling)return;const box=$('prompt-text');if(lastFrame)box.scrollTop+=Math.min(80,t-lastFrame)*num($('prompt-speed'),32)/1000;lastFrame=t;if(box.scrollTop+box.clientHeight>=box.scrollHeight-1){scrolling=false;$('prompt-go').textContent='Reproducir desplazamiento';return}promptFrame=requestAnimationFrame(promptTick)}
function stopPrompt(){scrolling=false;cancelAnimationFrame(promptFrame);$('prompt-go').textContent='Reproducir desplazamiento'}
on('project-list','change',enqueue(async()=>{const id=$('project-list').value;try{await flush();const p=await getProject(id);if(!p)throw Error('No se encontró el proyecto.');await load(p)}catch(e){$('project-list').value=project.id;throw e}}));
on('new','click',enqueue(async()=>{await flush();const p=newProject('Nuevo proyecto');if(!p.tracks?.length)p.tracks=[makeTrack('Pista 1')];await load(await saveProject(p))}));
on('title','input',()=>{if(!project)return;const value=$('title').value.trim()||'Sin título';if(value===project.title)return;change(p=>p.title=value,{rerender:false});$('active-title').textContent=project.title;$('active-title').title=project.title;const o=[...$('project-list').options].find(x=>x.value===project.id);if(o)o.textContent=project.title});
on('title','change',()=>{$('title').value=project.title});
on('save','click',enqueue(async()=>{await flush();notice('Proyecto guardado en este dispositivo.')}));on('delete','click',enqueue(async()=>{if(!await confirmAction('¿Eliminar el proyecto? Los archivos originales quedan en la biblioteca.',{accept:'Eliminar proyecto',cancel:'Cancelar'}))return;await flush();await deleteProject(project.id);const list=await listProjects();const p=list.length?await getProject(list[0].id):await saveProject(newProject());await load(p);notice('Proyecto eliminado. Los originales se conservaron.')}));
async function exportLocalBackup(all=false){
 // An export must remain available even when IndexedDB cannot save the current metadata.
 const snapshot=withHistory(),blob=await (all?makeLibraryBackup(snapshot):makeBackup(snapshot));
 await decodeBackup(blob);download(blob,filename(snapshot.title)+(all?'-biblioteca':'')+'.resonancia');
 try{localStorage.setItem(backupKey,new Date().toISOString())}catch{}
 await storageStatus();notice('Respaldo comprobado y preparado para descargar. Confirmá que el archivo se guardó.');
}
on('backup','click',enqueue(()=>exportLocalBackup()));
on('backup-library','click',enqueue(async()=>{if(await confirmAction('Incluirá el proyecto activo y todos los originales de la biblioteca local, incluso los no asignados. Las portadas y audios pueden ocupar mucho espacio.',{accept:'Exportar biblioteca'}))await exportLocalBackup(true)}));
on('import-backup','click',()=>$('backup-file').click());
on('backup-file','change',enqueue(async()=>{const file=$('backup-file').files[0];$('backup-file').value='';if(!file)return;await flush();const p=await restoreBackup(file);await load(p);notice('Respaldo importado como proyecto independiente.')}));
on('recovery','toggle',()=>{if($('recovery').open)void listRecovery()});
on('recovery-refresh','click',enqueue(listRecovery));
on('storage-protect','click',enqueue(async()=>{try{if(navigator.storage?.persist)await navigator.storage.persist()}finally{await storageStatus()}}));
on('import-audio','change',enqueue(async()=>{const files=[...$('import-audio').files];$('import-audio').value='';const t=activeTrack();for(const f of files)await importAudio(f,t);notice('Archivos importados y originales guardados.')}));
on('lib-import','change',enqueue(async()=>{const files=[...$('lib-import').files];$('lib-import').value='';for(const f of files)await importAudio(f,null,false);notice('Archivos guardados en la biblioteca.')}));
on('record','click',enqueue(recStart));on('pause','click',recToggle);on('stop','click',()=>{if(rec&&rec.r.state!=='inactive'){rec.r.stop();syncRec()}});
on('add-track','click',()=>change(p=>{p.tracks.push(makeTrack('Pista '+(p.tracks.length+1)))}));on('undo','click',()=>selectHistory(undo,redo));on('redo','click',()=>selectHistory(redo,undo));
on('sequence','click',()=>{const t=activeTrack();change(()=>{let start=0;for(const c of [...t.clips].sort((a,b)=>a.start-b.start)){c.start=start;start+=c.duration}})});
on('join','click',enqueue(async()=>{const t=activeTrack();if(t.clips.length<2)throw Error('Necesitás al menos dos clips en la pista seleccionada.');if(!await confirmAction('¿Unir esta pista en un archivo WAV derivado? Los originales se conservan y podés deshacer.'))return;const base=clone(project);const offset=Math.min(...t.clips.map(c=>c.start));base.tracks=[{...clone(t),gain:1,pan:0,muted:false,solo:false,clips:t.clips.map(c=>({...clone(c),start:c.start-offset}))}];const result=await mix(false,base);const blob=encodeWav(result);const a=await putAsset(blob,{name:t.name+' (unida).wav',kind:'audio',duration:result.duration});assets.push(a);renderLibrary();change(()=>{t.clips=[{id:uid(),assetId:a.id,start:offset,offset:0,duration:result.duration,gain:1,fadeIn:0,fadeOut:0,effects:{preset:'none'}}];selected={trackId:t.id,clipId:t.clips[0].id}})}));
for(const [id,key] of Object.entries({start:'start',offset:'offset',length:'duration',gain:'gain','fade-in':'fadeIn','fade-out':'fadeOut'}))on(id,'change',enqueue(()=>updateClip(key,num($(id)))));
on('split','click',()=>{const {track:t,clip:c}=activeClip();if(!c)return;const n=num($('split-point'));if(n<=.001||n>=c.duration-.001){notice('El corte debe quedar dentro del fragmento.');return}change(()=>{const i=t.clips.indexOf(c),a=edits(c,0,n),b=edits(c,n,c.duration);t.clips.splice(i,1,a,b);selected={trackId:t.id,clipId:b.id}})});
on('duplicate','click',()=>{const {track:t,clip:c}=activeClip();if(!c)return;const d={...clone(c),id:uid(),start:nextStart(t)};if(d.start+d.duration>maxSeconds){notice('El proyecto supera 18 minutos.');return}change(()=>{t.clips.push(d);selected={trackId:t.id,clipId:d.id}})});
on('send','click',()=>{const {track:t,clip:c}=activeClip(),other=project.tracks.find(x=>x.id===$('clip-target').value);if(c&&other&&t!==other)change(()=>{t.clips=t.clips.filter(x=>x.id!==c.id);other.clips.push(c);selected={trackId:other.id,clipId:c.id}})});
on('remove-clip','click',()=>{const {track:t,clip:c}=activeClip();if(c)change(()=>{t.clips=t.clips.filter(x=>x.id!==c.id);selected=null})});
on('source-audio','click',enqueue(async()=>{const c=activeClip().clip;if(c)player('original-player',(await getAsset(c.assetId)).blob)}));
on('preset','change',()=>{const c=activeClip().clip;if(c)change(()=>c.effects={preset:$('preset').value,...(PRESETS[$('preset').value]||{})})});
for(const [id,key,max,min] of [['compression','compression',12,1],['gate','noiseGate',1,0],['highpass','highpass',20000,0],['lowpass','lowpass',20000,0],['normalize','normalize',1,0]])on(id,'change',()=>{const c=activeClip().clip;if(c)change(()=>c.effects={...normalized(c.effects),preset:'personalizado',[key]:id==='normalize'?$(id).checked:cap(num($(id)),min,max)})});
on('detect','click',enqueue(async()=>{const c=activeClip().clip;if(!c)return;const source=await getSource(c.assetId);silences=findSilences(source,cap(num($('silence-threshold'),.025),0,1),cap(num($('silence-duration'),.6),.01,60)).map(i=>({start:Math.max(0,i.start-c.offset),end:Math.min(c.duration,i.end-c.offset)})).filter(i=>i.end-i.start>.001);$('silence-info').textContent=silences.length+' intervalos · '+sec(silences.reduce((a,i)=>a+i.end-i.start,0))+' s detectados';$('cut-silence').disabled=!silences.length}));
on('cut-silence','click',enqueue(async()=>{const {track:t,clip:c}=activeClip();if(!c||!silences.length)return;const kept=[];let cursor=0,removed=0;for(const interval of [...silences].sort((a,b)=>a.start-b.start)){if(interval.start>cursor+.001){const n=edits(c,cursor,interval.start);n.start-=removed;kept.push(n)}removed+=Math.max(0,interval.end-Math.max(cursor,interval.start));cursor=Math.max(cursor,interval.end)}if(c.duration-cursor>.001){const n=edits(c,cursor,c.duration);n.start-=removed;kept.push(n)}if(!kept.length&&!await confirmAction('Todo el clip fue detectado como silencio. ¿Quitar el fragmento?'))return;change(()=>{t.clips.splice(t.clips.indexOf(c),1,...kept);selected=kept.length?{trackId:t.id,clipId:kept[0].id}:null})}));
on('preview','click',enqueue(()=>prepare(false)));on('bypass','click',enqueue(()=>prepare(true)));on('wav','click',enqueue(async()=>{await flush();const result=await mix();download(encodeWav(result),filename(project.title)+'.wav');notice('Mezcla WAV preparada.')}));
$('effects').replaceChildren(...EFFECTS.map(e=>opt(e.id,e.name)));on('generate','click',enqueue(async()=>{const id=$('effects').value,s=createEffect(id),blob=encodeWav({sampleRate:s.sampleRate,channels:[s.getChannelData(0)]});const a=await putAsset(blob,{name:(EFFECTS.find(e=>e.id===id)?.name||id)+'.wav',kind:'audio',duration:s.length/s.sampleRate});assets.push(a);renderLibrary();notice('Efecto original creado. Podés escucharlo o agregarlo a una pista.')}));
for(const e of $('podcast').querySelectorAll('[data-meta]'))e.addEventListener('input',()=>{if(project&&project.podcast[e.dataset.meta]!==e.value)change(p=>p.podcast[e.dataset.meta]=e.value,{rerender:false})});
on('cover','change',enqueue(async()=>{const f=$('cover').files[0];$('cover').value='';if(!f)return;if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>15*1024*1024)throw Error('Elegí una portada PNG, JPEG o WebP menor a 15 MB.');const a=await putAsset(f,{name:f.name,kind:'image'});assets.push(a);change(p=>p.podcast.coverAssetId=a.id)}));
on('export-meta','click',()=>{const data=project.podcast;const txt=['Resonancia · '+project.title,...['series','episode','description','intro','script','outro','credits','sources','transcript'].map(k=>({series:'Serie',episode:'Episodio',description:'Descripción',intro:'Introducción',script:'Guion',outro:'Despedida',credits:'Créditos',sources:'Fuentes',transcript:'Transcripción'}[k]+'\n'+(data[k]||'')))].join('\n\n');download(new Blob([txt],{type:'text/plain;charset=utf-8'}),filename(project.title)+'-ficha.txt')});
on('export-cover','click',enqueue(async()=>{const id=project.podcast.coverAssetId;if(!id)throw Error('Agregá una portada primero.');const a=await getAsset(id);download(a.blob,a.name)}));
on('teleprompter','click',()=>{$('prompt-text').textContent=promptText();$('prompt-text').scrollTop=0;$('prompt').showModal()});on('close-prompt','click',()=>$('prompt').close());on('prompt','close',stopPrompt);on('prompt-go','click',()=>{if(scrolling){stopPrompt();return}scrolling=true;lastFrame=0;$('prompt-go').textContent='Pausar desplazamiento';promptFrame=requestAnimationFrame(promptTick)});on('prompt-reset','click',()=>{$('prompt-text').scrollTop=0});on('prompt-record','click',enqueue(async()=>{if(rec){if(rec.r.state!=='inactive')rec.r.stop()}else await recStart()}));
async function boot(){
 let preferred;try{preferred=localStorage.getItem(activeKey)}catch{}
 const list=await listProjects();let p,unreadable=false;
 const ordered=[...list].sort((a,b)=>Number(b.id===preferred)-Number(a.id===preferred));
 for(const candidate of ordered){try{await verifyProjectAssets(candidate);p=candidate;break}catch{unreadable=true;}}
 if(!p){p=await saveProject(newProject(unreadable||preferred?'Proyecto nuevo (recuperación)':'Mi primer proyecto'));}
 await load(p);syncRec();
 let draftFound=false;try{draftFound=Object.keys(localStorage).some(k=>k.startsWith(journalPrefix))}catch{}
 try{draftFound=draftFound||(await listInterruptedTakes()).length>0}catch{}
 if(unreadable||(preferred&&!list.some(x=>x.id===preferred))||draftFound){
   $('recovery').open=true;await listRecovery();notice('Se detectaron borradores pendientes o datos que no se pudieron recuperar. Revisá Recuperación de borradores; no se reemplazó ningún archivo.');
 }else notice('Listo para grabar o importar.');
}
function ensureTracksFor(p){if(!p.tracks?.length)p.tracks=[makeTrack('Pista 1')]}

/* Herramientas opcionales: los modelos no se solicitan al abrir la aplicación. */
let restorationController=null,restorationPreview=null,transcriptSource=null;
function acquireAdvanced(owner,active){
 if(active){
  if(!project||rec||busy)throw Error('Terminá la grabación o el procesamiento actual antes de continuar.');
  busy++;advancedOwner=owner;
  const task=$('task-link'),entries={'studio-restoration-panel':['editor','Restauración de voz'],'studio-transcription':['podcast','Transcripción local'],'studio-cloud':['project','Copia en la nube']},pair=entries[owner];
  if(pair){task.dataset.target=pair[0];task.textContent=pair[1]+' en curso · Volver';task.hidden=false}
 }else if(advancedOwner===owner){advancedOwner=null;busy=Math.max(0,busy-1);$('task-link').hidden=true}
}
function clearRestorationPreview(){
 restorationPreview=null;
 $('rn-apply').disabled=true;const a=$('rn-preview');a.pause();a.hidden=true;a.removeAttribute('src');if(playerUrls.has('rn-preview')){URL.revokeObjectURL(playerUrls.get('rn-preview'));playerUrls.delete('rn-preview')}
}
async function refreshNoiseState(){
 try{
  const v=await noiseModelStatus(),label=$('rn-model-status');
  label.dataset.state=v.cached?'ready':'missing';
  label.textContent=v.cached?'✓ Descargado y comprobado · modelo disponible sin conexión.':v.available?'Modelo disponible solo en esta sesión. No se confirmó una copia local.':'Modelo aún no descargado.';
 }catch{$('rn-model-status').textContent='No se pudo comprobar el almacenamiento local.'}
}
function rnMessage(message){$('rn-status').textContent=message}
function rnProgress(value){
 const p=$('rn-progress');p.hidden=false;
 const v=typeof value==='number'?value:Number(value?.progress??value?.fraction??0);
 p.value=Number.isFinite(v)?Math.max(0,Math.min(1,v>1?v/100:v)):0;
}
async function withRestoration(work){
 let acquired=false;
 try{
  acquireAdvanced('studio-restoration-panel',true);acquired=true;
  restorationController=new AbortController();$('rn-cancel').disabled=false;$('rn-prepare').disabled=true;$('rn-restore').disabled=true;$('rn-apply').disabled=true;
  $('rn-progress').hidden=false;$('rn-progress').value=0;
  await work(restorationController.signal);
 }catch(e){rnMessage(e?.name==='AbortError'?'Procesamiento cancelado.':(e?.message||String(e)));}
 finally{
  if(acquired){await refreshNoiseState();restorationController=null;$('rn-cancel').disabled=true;$('rn-prepare').disabled=false;$('rn-restore').disabled=false;$('rn-apply').disabled=!restorationPreview;$('rn-progress').hidden=true;acquireAdvanced('studio-restoration-panel',false)}
 }
}
function clipSlice(src,c){
 const from=Math.max(0,Math.round(c.offset*src.sampleRate)),len=Math.min(src.length-from,Math.max(1,Math.round(c.duration*src.sampleRate)));
 if(len<1)throw Error('El fragmento está vacío.');
 const channels=Array.from({length:Math.min(2,src.numberOfChannels)},(_,i)=>src.getChannelData(i).slice(from,from+len));
 return {sampleRate:src.sampleRate,length:len,numberOfChannels:channels.length,getChannelData:i=>channels[i]};
}
function sameRestoration(r){
 const c=activeClip().clip;
 return r&&project.id===r.projectId&&c?.id===r.clipId&&c.assetId===r.assetId&&c.offset===r.offset&&c.duration===r.duration;
}
on('rn-cancel','click',()=>restorationController?.abort());
on('rn-prepare','click',()=>withRestoration(async signal=>{
 rnMessage('Preparando modelo neuronal local…');const result=await prepareNoiseModel({signal,onProgress:rnProgress});
 rnMessage(result.cached?'Modelo listo y guardado para uso sin conexión.':'Modelo listo en esta sesión; no se pudo confirmar la caché persistente.');
}));
on('rn-restore','click',()=>withRestoration(async signal=>{
 clearRestorationPreview();const {clip:c}=activeClip();if(!c)throw Error('Elegí un fragmento.');
 const status=await noiseModelStatus();if(!status.available&&!status.cached)throw Error('Prepará el modelo primero. Se descargará solo cuando lo pidas.');
 rnMessage('Procesando voz en tu dispositivo…');const src=await getSource(c.assetId);
 if(c.duration>300)throw Error('Procesá fragmentos de hasta cinco minutos para limitar la memoria.');
 const selection={projectId:project.id,clipId:c.id,assetId:c.assetId,offset:c.offset,duration:c.duration};
 const {source,method}=await restoreNoise(clipSlice(src,c),{strength:cap(num($('rn-strength'),100),0,100)/100,signal,onProgress:rnProgress,allowFallback:false});
 if(method!=='rnnoise')throw Error('El modelo neuronal no se pudo utilizar.');
 if(signal.aborted)throw new DOMException('Cancelado','AbortError');
 const blob=encodeWav({sampleRate:source.sampleRate,channels:Array.from({length:Math.min(2,source.numberOfChannels)},(_,i)=>source.getChannelData(i))});
 restorationPreview={...selection,blob,source};player('rn-preview',blob);rnMessage('Resultado disponible. Escuchalo y, si te convence, aplicalo.');
}));
on('rn-apply','click',enqueue(async()=>{
 const r=restorationPreview;if(!sameRestoration(r))throw Error('La selección cambió. Procesá el fragmento nuevamente.');
 const c=activeClip().clip,a=await putAsset(r.blob,{name:assetName(c.assetId).replace(/\.[^.]+$/,'')+' (restaurado por RNNoise).wav',kind:'audio',duration:r.source.length/r.source.sampleRate});
 sources.set(a.id,r.source);assets.push(a);renderLibrary();change(()=>{c.assetId=a.id;c.offset=0;c.duration=Math.min(c.duration,a.duration);c.fadeIn=Math.min(c.fadeIn,c.duration);c.fadeOut=Math.min(c.fadeOut,c.duration)});rnMessage('Versión restaurada aplicada; el original permanece en la biblioteca. Podés deshacer.');
}));
$('gen-type').replaceChildren(...GENERATED_EFFECTS.map(e=>opt(e.id,e.name)));
on('gen-create','click',enqueue(async()=>{
 const id=$('gen-type').value,duration=cap(num($('gen-duration'),5),.5,30),intensity=cap(num($('gen-intensity'),75),0,100)/100;
 const seed=$('gen-seed').value===''?crypto.getRandomValues(new Uint32Array(1))[0]:cap(Math.floor(num($('gen-seed'))),0,4294967295);
 const s=generateEffect(id,{duration,intensity,seed}),blob=encodeWav({sampleRate:s.sampleRate,channels:Array.from({length:Math.min(2,s.numberOfChannels)},(_,i)=>s.getChannelData(i))});
 const a=await putAsset(blob,{name:(GENERATED_EFFECTS.find(e=>e.id===id)?.name||id)+' (sintetizado).wav',kind:'audio',duration:s.length/s.sampleRate});sources.set(a.id,s);assets.push(a);renderLibrary();notice('Nuevo efecto creado localmente y guardado en la biblioteca.');
}));
async function initAdvanced(){
 await refreshNoiseState();
 installCloud({mount:$('cloud'),getProject:async()=>{await flush();return withHistory()},makeBackup,restoreBackup,onRestore:async(p)=>{await flush();await load(p);notice('Copia de la nube restaurada como proyecto independiente.');},onBusy:v=>acquireAdvanced('studio-cloud',v)});
 asrPanel=mountTranscription({container:$('transcription'),
 getAudio:async()=>{if(!project||rec)throw Error('Primero finalizá la grabación.');transcriptSource={id:project.id,tracks:JSON.stringify(project.tracks)};return await mix(false)},
 getTranscript:()=>project?.podcast?.transcript||'',
 applyTranscript:async text=>{
   let acquired=false;
   try{
     if(!transcriptSource||project?.id!==transcriptSource.id||JSON.stringify(project.tracks)!==transcriptSource.tracks)throw Error('El proyecto o la mezcla cambió. Generá una transcripción nueva.');
     if(advancedOwner!=='studio-transcription'){acquireAdvanced('studio-transcription',true);acquired=true;}
     const value=String(text||'').trim();if(!value)throw Error('La transcripción está vacía.');
     if(project.podcast.transcript&&project.podcast.transcript!==value&&!await confirmAction('¿Reemplazar la transcripción de la ficha? Podés deshacer este cambio.'))return false;
     change(p=>p.podcast.transcript=value);await flush();notice('Transcripción guardada en la ficha del episodio.');return true;
   }finally{if(acquired)acquireAdvanced('studio-transcription',false)}
 },onBusy:v=>acquireAdvanced('studio-transcription',v)});
}

boot().then(()=>initAdvanced()).catch(e=>{error(e);if(!project)saved('Almacenamiento no disponible')});
