// Optional, manual Resonancia backups. No network access until the user connects Google.
import {uid,newProject,validateProject,getAsset,saveProject,makeBackup as storeBackup,restoreBackup as storeRestore} from './studio-store.mjs';
import {confirmAction} from './components/dialogs.js';
export const MAX_AUDIO_BACKUP=5*1024*1024,MAX_METADATA=1024*1024,MAX_BACKUPS=10;
const CONFIG_KEY='resonancia-cloud-config-v1',SDK='12.11.0';
const fields=['apiKey','authDomain','databaseURL','projectId','appId','messagingSenderId','storageBucket','measurementId'];
const slots=Array.from({length:MAX_BACKUPS},(_,i)=>'slot'+i);
const error=message=>{throw Error(message)};
const clone=x=>JSON.parse(JSON.stringify(x));
const isRecord=x=>x&&typeof x==='object'&&!Array.isArray(x);
export function validateCloudConfig(input){
  if(typeof input==='string'){try{input=JSON.parse(input);}catch{error('Pegá únicamente el objeto JSON de configuración web de Firebase.');}}
  if(!isRecord(input)||Object.keys(input).some(k=>!fields.includes(k)))error('Solo se admite la configuración pública de la app web; nunca claves privadas ni cuentas de servicio.');
  const config={};
  for(const k of fields)if(input[k]!=null){if(typeof input[k]!=='string'||input[k].length>256)error('Configuración web inválida: '+k);config[k]=input[k];}
  const {projectId,apiKey,appId,authDomain,databaseURL}=config;
  if(!/^[a-z][a-z0-9-]{4,29}$/.test(projectId||'')||!/^AIza[\w-]{20,100}$/.test(apiKey||'')||!/^1:\d+:web:[a-f\d]+$/i.test(appId||''))error('Falta projectId, apiKey o appId de una app web Firebase válida.');
  if(authDomain!==projectId+'.firebaseapp.com')error('Usá el dominio de autenticación propio del proyecto: '+projectId+'.firebaseapp.com.');
  let db;try{db=new URL(databaseURL);}catch{error('Falta la URL HTTPS de Realtime Database.');}
  const h=db.hostname;
  const names=[projectId,projectId+'-default-rtdb'];
  const validHost=names.some(n=>h===n+'.firebaseio.com'||h.startsWith(n+'.')&&/^[a-z0-9-]+\.firebasedatabase\.app$/.test(h.slice(n.length+1)));
  if(!validHost||db.protocol!=='https:'||db.port||db.username||db.password||db.search||db.hash||db.pathname!=='/')error('La base debe pertenecer al mismo proyecto Firebase. No se admiten proxies ni otros servidores.');
  config.databaseURL=db.origin;
  return config;
}
function encode64(bytes){
  let out='';for(let i=0;i<bytes.length;i+=24576)out+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)));return out;
}
export function decode64(s,max){
  if(typeof s!=='string'||s.length>Math.ceil(max/3)*4||s.length%4||!/^[A-Za-z0-9+/]*={0,2}$/.test(s))error('Respaldo remoto mal formado o demasiado grande.');
  const b=atob(s),out=new Uint8Array(b.length);if(b.length>max)error('Respaldo remoto demasiado grande.');
  for(let i=0;i<b.length;i++)out[i]=b.charCodeAt(i);return out;
}
async function digest(bytes){
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));return Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('');
}
export async function prepareCloudBackup(project,mode,makeBackup=storeBackup){
  validateProject(project);if(!['metadata','full'].includes(mode))error('Tipo de respaldo inválido.');
  let raw;
  if(mode==='metadata')raw=new TextEncoder().encode(JSON.stringify(project));
  else {
    const blob=await makeBackup(project);
    if(!(blob instanceof Blob)||blob.size>MAX_AUDIO_BACKUP)error('La copia completa supera 5 MiB. Conservá el respaldo descargable local o elegí solo ficha y edición.');
    raw=new Uint8Array(await blob.arrayBuffer());
  }
  const limit=mode==='metadata'?MAX_METADATA:MAX_AUDIO_BACKUP;
  if(raw.length<=0||raw.length>limit)error('El respaldo supera el límite de este tipo.');
  return {meta:{title:project.title,mode,createdAt:new Date().toISOString(),bytes:raw.length,sha256:await digest(raw)},payload:encode64(raw)};
}
export function validateRemoteMeta(meta){
  if(!isRecord(meta)||Object.keys(meta).length!==5||typeof meta.title!=='string'||meta.title.length>300||!['metadata','full'].includes(meta.mode)||typeof meta.createdAt!=='string'||!Number.isFinite(Date.parse(meta.createdAt))||!/^[a-f0-9]{64}$/.test(meta.sha256)||!Number.isSafeInteger(meta.bytes)||meta.bytes<1||meta.bytes>(meta.mode==='metadata'?MAX_METADATA:MAX_AUDIO_BACKUP))error('Índice remoto inválido.');
  return meta;
}
export async function verifyRemote(meta,payload){
  validateRemoteMeta(meta);const bytes=decode64(payload,meta.mode==='metadata'?MAX_METADATA:MAX_AUDIO_BACKUP);
  if(bytes.length!==meta.bytes||await digest(bytes)!==meta.sha256)error('La copia remota está incompleta o alterada.');
  if(meta.mode==='full')return new Blob([bytes],{type:'application/octet-stream'});
  let project;try{project=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{error('La ficha remota contiene datos inválidos.');}
  return validateProject(project);
}
function assetRefs(project){
  const out=new Map();const visit=v=>{if(!v||typeof v!=='object')return;for(const [k,x] of Object.entries(v)){
    if((k==='assetId'||k==='coverAssetId')&&x)out.set(x,k==='assetId'?'audio':'image');else if(typeof x==='object')visit(x);
  }};visit(project);return out;
}
export async function restoreMetadata(project,{onlySheet=false,getOriginal=getAsset,save=saveProject}={}){
  validateProject(project);
  if(onlySheet){
    const fresh=newProject(project.title.slice(0,292)+' (ficha)');
    fresh.podcast=clone(project.podcast);fresh.podcast.coverAssetId=null;
    return save(fresh);
  }
  const missing=[];
  for(const [aid,kind] of assetRefs(project)){
    const original=await getOriginal(aid);
    if(!original||original.kind!==kind)missing.push(aid);
  }
  if(missing.length)error('Faltan '+missing.length+' originales locales. Elegí recuperar solo la ficha y el guion, sin pistas ni portada, o usá una copia completa.');
  const fresh=clone(project),old=fresh.id,next=uid();
  const visit=v=>{if(!v||typeof v!=='object')return;if(v.id===old&&Array.isArray(v.tracks)&&v.podcast)v.id=next;for(const x of Object.values(v))if(x&&typeof x==='object')visit(x);};
  visit(fresh);fresh.id=next;fresh.updatedAt=new Date().toISOString();
  return save(fresh);
}
// REST writes are explicit, finite network operations and never queued for later delivery.
// Only Firebase ID tokens obtained via the official Google Auth flow are used.
export function createCloudClient(config,getUser,request=fetch){
  const root=validateCloudConfig(config).databaseURL;
  async function call(path,method='GET',body){
    const user=getUser();
    if(!user||!/^[-A-Za-z0-9_]{1,128}$/.test(user.uid||''))error('Iniciá sesión para realizar esta operación.');
    if(typeof navigator!=='undefined'&&navigator.onLine===false)error('Sin conexión. No se enviará ningún dato automáticamente al volver.');
    const token=await user.getIdToken();
    if(getUser()?.uid!==user.uid)error('La sesión cambió. Volvé a intentar.');
    const url=new URL(root+'/users/'+encodeURIComponent(user.uid)+'/resonancia'+path+'.json');
    url.searchParams.set('auth',token);
    if(method!=='GET')url.searchParams.set('print','silent');
    const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),35000);
    try{
      const response=await request(url,{method,signal:abort.signal,cache:'no-store',credentials:'omit',headers:method==='GET'?{}:{'Content-Type':'application/json'},...(method==='GET'?{}:{body:JSON.stringify(body)})});
      if(!response.ok)error(response.status===401||response.status===403?'Acceso denegado. Revisá Google Auth y las reglas privadas del proyecto Firebase.':'Firebase respondió con error. Verificá la configuración y la cuota.');
      if(getUser()?.uid!==user.uid)error('La sesión cambió. Actualizá el listado.');
      return response.status===204?null:await response.json();
    }catch(e){
      if(e?.name==='AbortError')error('Tiempo de espera agotado. Actualizá el listado antes de repetir la operación.');
      if(e instanceof TypeError)error('No se pudo conectar. Actualizá el listado antes de repetir la operación.');
      throw e;
    }finally{clearTimeout(timer);}
  }
  async function list(){
    const index=await call('/index');
    if(index===null)return [];
    if(!isRecord(index))error('Índice de copias inválido.');
    return Object.entries(index).map(([slot,meta])=>{if(!slots.includes(slot))error('Índice remoto inválido.');return {slot,...validateRemoteMeta(meta)};}).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  }
  async function upload(prepared){
    validateRemoteMeta(prepared.meta);
    const limit=prepared.meta.mode==='metadata'?MAX_METADATA:MAX_AUDIO_BACKUP;
    if(typeof prepared.payload!=='string'||prepared.payload.length>Math.ceil(limit/3)*4)error('Copia demasiado grande.');
    // Recompute integrity before contacting backend.
    await verifyRemote(prepared.meta,prepared.payload);
    const records=await list(),occupied=new Set(records.map(x=>x.slot));
    const slot=slots.find(s=>!occupied.has(s));
    if(!slot)error('Hay 10 copias en esta cuenta. Eliminá una copia remota antes de subir otra.');
    await call('','PATCH',{['index/'+slot]:prepared.meta,['payloads/'+slot]:prepared.payload});
    const check=(await list()).find(x=>x.slot===slot);
    if(!check||check.sha256!==prepared.meta.sha256)error('No se confirmó el respaldo. Actualizá el listado antes de repetir.');
    const payload=await call('/payloads/'+slot);
    await verifyRemote(prepared.meta,payload);
    return {slot,...prepared.meta};
  }
  async function download(slot){
    if(!slots.includes(slot))error('Copia no válida.');
    const row=(await list()).find(x=>x.slot===slot);if(!row)error('La copia ya no está disponible.');
    const {slot:_,...meta}=row;
    const payload=await call('/payloads/'+slot);
    return {meta,value:await verifyRemote(meta,payload)};
  }
  async function remove(slot){
    if(!slots.includes(slot))error('Copia no válida.');
    await call('','PATCH',{['index/'+slot]:null,['payloads/'+slot]:null});
    if((await list()).some(x=>x.slot===slot))error('No se confirmó la eliminación.');
  }
  return {list,upload,download,remove};
}
async function prepareAuth(config){
  const prefix='https://www.gstatic.com/firebasejs/'+SDK+'/';
  const [app,auth]=await Promise.all([import(prefix+'firebase-app.js'),import(prefix+'firebase-auth.js')]);
  const instance=app.initializeApp(config,'resonancia-cloud-'+uid());let session;
  try{
    session=auth.getAuth(instance);await auth.setPersistence(session,auth.inMemoryPersistence);
    const close=async()=>{try{await auth.signOut(session);}finally{await app.deleteApp(instance);}};
    // Called on a distinct click after the SDK is loaded; preserves popup activation.
    const open=()=>auth.signInWithPopup(session,new auth.GoogleAuthProvider()).then(res=>{
      if(!res.user)error('No se inició sesión.');
      return {user:()=>session.currentUser,close};
    }).catch(()=>error('Google no pudo iniciar sesión. Revisá el dominio autorizado, la configuración web, la conexión y que el navegador permita ventanas emergentes.'));
    return {open,close};
  }catch(e){await app.deleteApp(instance);throw Error('No se pudo preparar Google Auth. Revisá la configuración y la conexión.');}
}
const E=(name,text,attrs={})=>{const node=document.createElement(name);if(text)node.textContent=text;for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);return node;};
// Mount independently; parent controls editor saving/loading without coupling storage and UI.
export function installCloud({mount,getProject,makeBackup=storeBackup,restoreBackup=storeRestore,onRestore=()=>{},onBusy=()=>{}}={}){
  if(typeof mount==='string')mount=document.querySelector(mount);
  if(!mount||typeof getProject!=='function')return;
  mount.replaceChildren();let config=null,preparedAuth=null,session=null,client=null,records=[],busy=false;
  try{const saved=localStorage.getItem(CONFIG_KEY);if(saved)config=validateCloudConfig(saved);}catch{}
  const title=E('h2','Copias privadas en la nube (opcional)');
  const intro=E('p','Tu edición y biblioteca son locales. Solo se envía una copia cuando la elegís y confirmás. Sin cuenta ni servicios pagos obligatorios.');
  const detail=E('details'),summary=E('summary','Configurar Firebase propio'),guide=E('p','Creá un proyecto exclusivo de Resonancia (plan Spark), registrá una app web sin Analytics, habilitá Google y Realtime Database, y publicá las reglas privadas del repositorio. Autorizá nachomartinez1996.github.io. No uses la configuración de otra aplicación ni pegues claves de administración.');
  const guideLink=E('a','Guía de configuración y reglas',{href:'https://github.com/NachoMartinez1996/sondiosecreto/blob/main/CLOUD-SETUP.md',target:'_blank',rel:'noopener noreferrer'});
  const configLabel=E('label','Configuración web pública (JSON)',{for:'resonancia-cloud-config'});
  const configInput=E('textarea','',{id:'resonancia-cloud-config',rows:'6',placeholder:'{"apiKey":"...","authDomain":"...","projectId":"...","databaseURL":"...","appId":"..."}',spellcheck:'false'});
  if(config)configInput.value=JSON.stringify(config,null,2);
  const saveConfig=E('button','Guardar configuración local',{type:'button'}),forget=E('button','Quitar configuración',{type:'button'});
  const configActions=E('div','',{class:'actions'});configActions.append(saveConfig,forget);detail.append(summary,guide,guideLink,configLabel,configInput,configActions);
  const info=E('p','',{role:'status','aria-live':'polite'});
  const actions=E('div','',{class:'actions'}),connect=E('button','Preparar conexión Google',{type:'button'}),logout=E('button','Cerrar sesión',{type:'button'}),refresh=E('button','Actualizar copias',{type:'button'});actions.append(connect,logout,refresh);
  const body=E('div'),desc=E('p','Elegí el tipo de copia del proyecto abierto:');
  const kind=E('select','',{'aria-label':'Tipo de copia privada'});
  kind.append(E('option','Solo ficha, guion y edición (sin originales)',{value:'metadata'}),E('option','Copia completa con originales (máximo 5 MiB)',{value:'full'}));
  const copy=E('button','Guardar copia del proyecto',{type:'button'}),limit=E('p','Máximo 10 copias por cuenta, 1 MiB de metadatos o 5 MiB completos por copia. Las copias se crean por separado, no sobrescriben otras y no se sincronizan automáticamente.');
  const listLabel=E('label','Copias guardadas',{for:'resonancia-cloud-backups'}),listEl=E('select','',{id:'resonancia-cloud-backups'}),restore=E('button','Restaurar como proyecto nuevo',{type:'button'}),sheet=E('button','Recuperar solo ficha y guion',{type:'button'}),remove=E('button','Eliminar copia remota',{type:'button'});
  const backupActions=E('div','',{class:'actions'}),listActions=E('div','',{class:'actions'});backupActions.append(kind,copy);listActions.append(restore,sheet,remove);
  body.append(desc,backupActions,limit,listLabel,listEl,listActions);
  const modeStatus=E('p','',{role:'status','aria-live':'polite'});
  mount.append(title,intro,detail,actions,info,body,modeStatus);
  const controls=[saveConfig,forget,connect,logout,refresh,kind,copy,listEl,restore,sheet,remove,configInput];
  const selected=()=>records.find(r=>r.slot===listEl.value);
  function redraw(){
    for(const c of controls)c.disabled=busy;
    if(!busy){saveConfig.disabled=!!session;forget.disabled=!config||!!session;configInput.disabled=!!session;connect.disabled=!config||!!session;logout.disabled=!session;refresh.disabled=!session;body.hidden=!session;copy.disabled=!session;listEl.disabled=!records.length;restore.disabled=!selected();sheet.disabled=selected()?.mode!=='metadata';remove.disabled=!selected();}
    connect.textContent=preparedAuth?'Iniciar sesión con Google':'Preparar conexión Google';
    info.textContent=session?'Cuenta conectada: '+(session.user()?.email||'Google')+' · '+config.projectId:config?'Firebase configurado localmente; falta conectar Google.':'Sin configurar: tus datos permanecen locales.';
    if(!session)body.hidden=true;
  }
  function setRecords(next){
    const previous=listEl.value;records=next;listEl.replaceChildren();
    for(const row of records){const option=E('option',row.title+' · '+(row.mode==='full'?'Completa':'Metadatos')+' · '+new Date(row.createdAt).toLocaleString()+' · '+Math.ceil(row.bytes/1024)+' KiB',{value:row.slot});listEl.append(option);}
    if(records.some(r=>r.slot===previous))listEl.value=previous;
  }
  const confirm=(message)=>confirmAction(message);
  async function task(fn){
    if(busy)return;
    busy=true;redraw();let locked=false;modeStatus.textContent='Procesando…';
    try{onBusy(true);locked=true;modeStatus.textContent=await fn()||'Listo.';}
    catch(e){modeStatus.textContent=e?.message||'No se pudo completar.';}
    finally{busy=false;if(locked)onBusy(false);redraw();}
  }
  saveConfig.onclick=()=>task(async()=>{const next=validateCloudConfig(configInput.value);if(preparedAuth){await preparedAuth.close();preparedAuth=null;}config=next;try{localStorage.setItem(CONFIG_KEY,JSON.stringify(config));}catch{error('No se pudo guardar la configuración.');}configInput.value=JSON.stringify(config,null,2);return 'Configuración guardada solo en este dispositivo.';});
  forget.onclick=()=>task(async()=>{if(!await confirm('¿Quitar la configuración de Firebase de este dispositivo? No se eliminan copias remotas.'))return 'Cancelado.';if(preparedAuth){await preparedAuth.close();preparedAuth=null;}localStorage.removeItem(CONFIG_KEY);config=null;configInput.value='';return 'Configuración quitada.';});
  connect.onclick=()=>task(async()=>{if(!preparedAuth){preparedAuth=await prepareAuth(config);return 'Google Auth listo. Pulsá Iniciar sesión con Google para abrir la ventana.';}session=await preparedAuth.open();client=createCloudClient(config,session.user);try{setRecords(await client.list());}catch(e){setRecords([]);throw e;}return 'Cuenta conectada. No se subió ningún proyecto.';});
  logout.onclick=()=>task(async()=>{try{await session.close();}finally{session=null;preparedAuth=null;client=null;setRecords([]);}return 'Sesión cerrada.';});
  refresh.onclick=()=>task(async()=>{setRecords(await client.list());return records.length+' copias disponibles.';});
  listEl.onchange=redraw;
  copy.onclick=()=>task(async()=>{
    const project=await getProject(),mode=kind.value;
    if(!project)error('Abrí un proyecto primero.');
    const prepared=await prepareCloudBackup(project,mode,makeBackup);
    const scope=mode==='full'?'texto, edición, audios originales y portada referenciados':'título, guion, descripción, créditos, transcripción y edición, sin audios ni portada';
    if(!await confirm('¿Guardar en tu cuenta Google de '+config.projectId+' una copia de '+project.title+'? Se enviará '+scope+' ('+Math.ceil(prepared.meta.bytes/1024)+' KiB antes de codificar). No habrá subidas automáticas.'))return 'No se envió nada.';
    await client.upload(prepared);setRecords(await client.list());return 'Copia creada y verificada mediante lectura e integridad SHA-256.';
  });
  async function recover(onlySheet){
    const row=selected();if(!row)error('Seleccioná una copia.');
    if(!await confirm(onlySheet?'¿Crear una nueva ficha con el guion, sin pistas ni portada?':'¿Restaurar la copia como proyecto nuevo en este dispositivo? No se modifica el actual.'))return 'Cancelado.';
    const {meta,value}=await client.download(row.slot);
    const project=meta.mode==='full'?await restoreBackup(value):await restoreMetadata(value,{onlySheet});
    await onRestore(project);return 'Nueva copia local recuperada; los proyectos anteriores permanecen.';
  }
  restore.onclick=()=>task(()=>recover(false));sheet.onclick=()=>task(()=>recover(true));
  remove.onclick=()=>task(async()=>{const row=selected();if(!row)return 'Elegí una copia.';if(!await confirm('¿Eliminar solo esta copia remota? Los proyectos y originales locales se conservan.'))return 'Cancelado.';await client.remove(row.slot);setRecords(await client.list());return 'Copia remota eliminada.';});
  redraw();
}
