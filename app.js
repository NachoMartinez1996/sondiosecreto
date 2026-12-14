import {confirmAction} from './components/dialogs.js';import {setupInstall} from './components/install.js';import {setupShare} from './components/share.js';import {setupContact} from './components/contact.js';import {setupUpdate} from './components/update.js';import {SR,MAX,example,mix,wav} from './audio.mjs';import {read,save,valid,pack,unpack} from './project.js';
import {updatePreview,pauseAudio,refreshWaves,startLive} from './waveform.js';
const $=id=>document.getElementById(id);let tracks={pub:null,sec:null},names={pub:'',sec:''},ctx,rec=null,busy=false,urls=[],stereoBlob,write=Promise.resolve(),revision=0,savedRevision=0,timer,loaded=false;
const status=t=>$('status').textContent=t;function connection(){$('connection').textContent=navigator.onLine?'Con conexión':'Sin conexión · modo local'}window.addEventListener('online',connection);window.addEventListener('offline',connection);connection();setupInstall();setupShare();setupContact();
function snapshot(){return {format:'sonido-secreto',version:1,...tracks,names:{...names},settings:{pg:+$('pg').value,sg:+$('sg').value,mg:+$('mg').value,music:$('music').checked}}}
function persist(){clearTimeout(timer);const v=revision,p=snapshot();write=write.catch(()=>{}).then(()=>save(p)).then(()=>{savedRevision=v;$('draftStatus').textContent=v===revision?'Borrador guardado en este dispositivo.':'Guardando cambios…';return true},()=>{$('draftStatus').textContent='No se pudo guardar el borrador. Exportá una copia.';return false});return write}
function schedule(){if(!loaded)return;revision++;$('draftStatus').textContent='Guardando cambios…';clearTimeout(timer);timer=setTimeout(persist,250)}
function invalidate(){for(const k of ['stereo','mono']){$(k).pause();$(k).removeAttribute('src');$(k).load()}urls.forEach(URL.revokeObjectURL);urls=[];stereoBlob=null;$('result').hidden=true}
function refresh(){for(const k of ['pub','sec']){updatePreview(k,tracks[k]);$(k+'Status').textContent=tracks[k]?names[k]+' · '+(tracks[k].length/SR).toFixed(1)+' s':'Sin pista seleccionada.'}for(const k of ['pg','sg','mg'])$(k+'o').value=$(k).value+'%'}
function change(){invalidate();refresh();schedule()}
for(const el of document.querySelectorAll('audio'))el.addEventListener('play',()=>{for(const other of document.querySelectorAll('audio'))if(other!==el)other.pause()});
new MutationObserver(refreshWaves).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
function setBusy(v){busy=v;for(const k of ['pub','sec'])$(k+'Audio').controls=!v; if(v)pauseAudio();for(const k of ['pub','sec','removePub','removeSec','demo','mix','backup','restore','reset'])$(k).disabled=v||!loaded;for(const k of ['recPub','recSec'])$(k).disabled=v||!loaded}
function apply(p){tracks={pub:p.pub,sec:p.sec};names={...p.names};for(const k of ['pg','sg','mg'])$(k).value=p.settings[k];$('music').checked=p.settings.music;$('pub').value=$('sec').value='';change()}
for(const k of ['pg','sg','mg'])$(k).oninput=change;$('music').onchange=change;
async function decode(blob){if(blob.size>100*1024*1024)throw Error('El archivo supera 100 MB.');const C=window.AudioContext||window.webkitAudioContext;if(!C)throw Error('Este navegador no admite Web Audio.');ctx=ctx||new C({sampleRate:SR});const b=await ctx.decodeAudioData(await blob.arrayBuffer());if(b.duration>180||!b.length)throw Error('Límite de tres minutos por pista.');const data=new Float32Array(b.length);for(let c=0;c<b.numberOfChannels;c++){const a=b.getChannelData(c);for(let i=0;i<a.length;i++)data[i]+=a[i]/b.numberOfChannels}if(b.sampleRate===SR)return data;const out=new Float32Array(Math.round(b.duration*SR));for(let i=0;i<out.length;i++){const j=i*b.sampleRate/SR,k=Math.floor(j);out[i]=(data[k]||0)*(1-j+k)+(data[k+1]||0)*(j-k)}return out}
function assign(k,a,n){tracks[k]=a;names[k]=n.slice(0,512);$(k+'Feedback').textContent=a?'Pista lista para escuchar.':'Pista quitada.';change()}
for(const k of ['pub','sec']){$(k).onchange=async()=>{const f=$(k).files[0];if(!f||busy)return;setBusy(true);try{if(tracks[k]&&!await confirmAction('¿Reemplazar la pista actual por el archivo seleccionado?'))return;assign(k,await decode(f),f.name);status('Pista cargada.')}catch(e){$(k+'Feedback').textContent='No se pudo abrir: '+e.message;status('No se pudo abrir: '+e.message)}finally{$(k).value='';setBusy(false)}};$(k==='pub'?'removePub':'removeSec').onclick=async()=>{if(tracks[k]&&await confirmAction('¿Quitar esta pista del proyecto?'))assign(k,null,'')}}
async function record(k){
 if(rec){if(rec.k===k&&rec.r.state==='recording')rec.r.stop();return}
 if(busy||!loaded)return;
 const feedback=$(k+'Feedback'),btn=$(k==='pub'?'recPub':'recSec');
 const say=t=>{feedback.textContent=t;status(t)};
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){say('La grabación requiere HTTPS y un navegador compatible. Podés cargar un archivo.');return}
 setBusy(true);let stream,stopLive=()=>{},timeout,failed=false,cleaned=false;
 const finish=()=>{if(cleaned)return;cleaned=true;clearTimeout(timeout);stopLive();stream?.getTracks().forEach(t=>t.stop());rec=null;btn.textContent='Grabar con micrófono';setBusy(false)};
 try{
  if(tracks[k]&&!await confirmAction('¿Grabar una nueva toma? La pista anterior se conservará hasta que la nueva esté lista.',{accept:'Grabar',cancel:'Cancelar'})){finish();return}
  say('Esperando permiso del micrófono…');
  stream=await navigator.mediaDevices.getUserMedia({audio:true});
  const r=new MediaRecorder(stream),chunks=[];rec={r,k};btn.disabled=false;btn.textContent='Detener grabación';
  r.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  r.onstop=async()=>{clearTimeout(timeout);stopLive();stream.getTracks().forEach(t=>t.stop());btn.disabled=true;try{if(!failed){say('Preparando grabación…');const data=await decode(new Blob(chunks,{type:r.mimeType}));assign(k,data,'Grabación propia');say('Grabación lista. Escuchala antes de mezclar.')}}catch(e){say('No se pudo preparar la grabación: '+e.message)}finally{finish()}};
  r.onerror=()=>{failed=true;say('Error de grabación. Se conserva la pista anterior.');if(r.state!=='inactive')r.stop();else finish()};
  r.start();timeout=setTimeout(()=>{if(r.state==='recording')r.stop()},179000);
  try{const C=window.AudioContext||window.webkitAudioContext;ctx=ctx||new C({sampleRate:SR});stopLive=startLive(k,stream,ctx)}catch{feedback.textContent='Grabando sin visualización de onda.'}
  say('Grabando…');
 }catch(e){say('No se pudo iniciar el micrófono: '+e.message);finish()}
}
$('recPub').onclick=()=>record('pub');$('recSec').onclick=()=>record('sec');
$('demo').onclick=async()=>{if((tracks.pub||tracks.sec)&&!await confirmAction('¿Reemplazar las dos pistas con el ejemplo?'))return;const a=example();tracks=a;names={pub:'Melodía de ejemplo',sec:'Pitidos secretos'};change();status('Ejemplo cargado. Creá el audio.')};
$('mix').onclick=()=>{if(!tracks.pub||!tracks.sec){status('Primero cargá o grabá ambas pistas.');return}invalidate();try{const s=snapshot().settings,{left,right,mono}=mix(tracks.pub,tracks.sec,{pg:s.pg/100,sg:s.sg/100,mg:s.music?s.mg/100:0});stereoBlob=wav(left,right);urls=[URL.createObjectURL(stereoBlob),URL.createObjectURL(wav(mono))];$('stereo').src=$('saveStereo').href=urls[0];$('mono').src=$('saveMono').href=urls[1];$('result').hidden=false;$('check').textContent='WAV PCM 16 bits · 44,1 kHz · '+(mono.length/SR).toFixed(1)+' s. Cancelación exacta de la pista secreta al promediar las muestras.';$('shareAudio').hidden=!navigator.canShare?.({files:[new File([stereoBlob],'sonido-secreto.wav',{type:'audio/wav'})]});status('Audio generado. ¡Probá las dos versiones!')}catch(e){status('Error al generar: '+e.message)}};
$('shareAudio').onclick=async()=>{if(!stereoBlob)return;try{await navigator.share({files:[new File([stereoBlob],'sonido-secreto.wav',{type:'audio/wav'})]});status('Archivo compartido.')}catch(e){if(e.name!=='AbortError')status('No se pudo compartir. Descargá el WAV.')}};
function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),30000)}
$('backup').onclick=()=>{try{download(pack(snapshot()),'sonido-secreto.ssecret');status('Copia del proyecto preparada para descargar.')}catch(e){status(e.message)}};
$('restore').onclick=()=>$('backupInput').click();$('backupInput').onchange=async()=>{const f=$('backupInput').files[0];$('backupInput').value='';if(!f||busy)return;setBusy(true);try{const p=await unpack(f);if(!await confirmAction('Importar reemplazará el borrador actual. ¿Continuar?',{accept:'Importar',cancel:'Cancelar'}))return;if(tracks.pub||tracks.sec)download(pack(snapshot()),'sonido-secreto-respaldo-previo.ssecret');clearTimeout(timer);await write;await save(p);apply(p);await persist();status('Proyecto importado.')}catch(e){status('No se importó: '+e.message)}finally{setBusy(false)}};
$('reset').onclick=async()=>{if(!await confirmAction('¿Descartar las pistas y comenzar un proyecto nuevo?',{accept:'Nuevo proyecto',cancel:'Cancelar'}))return;tracks={pub:null,sec:null};names={pub:'',sec:''};$('pub').value=$('sec').value='';change();await persist();status('Nuevo proyecto.')};
window.addEventListener('beforeunload',e=>{if(busy||revision!==savedRevision){e.preventDefault();e.returnValue=''}});document.addEventListener('visibilitychange',()=>{if(document.hidden&&loaded&&revision!==savedRevision)void persist()});
setBusy(true);try{const p=await read();if(p){valid(p);apply(p);$('draftStatus').textContent='Borrador recuperado.'}else $('draftStatus').textContent='No hay borrador guardado.'}catch(e){$('draftStatus').textContent='No se pudo recuperar el borrador; exportá una copia de tus cambios.'}finally{loaded=true;setBusy(false);refresh()}
void setupUpdate({beforeApply:async()=>!busy&&(revision===savedRevision||await persist())});
