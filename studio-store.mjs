// Resonancia: independent local project and immutable original-asset store.
const DB_NAME='resonancia-studio-v1', DB_VERSION=2;
const MAGIC='RESONA1\n', MAX_HEADER=8*1024*1024, MAX_TOTAL=512*1024*1024;
const MAX_AUDIO=256*1024*1024, MAX_IMAGE=16*1024*1024;
const MAX_TIME=24*60*60, MAX_STRING=500000;
const PODCAST_FIELDS=['series','episode','script','intro','outro','description','credits','sources','transcript'];
const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(x);
const fail=message=>{throw new Error(message)};
const clone=x=>JSON.parse(JSON.stringify(x));
function text(x,field,max=MAX_STRING){if(typeof x!=='string'||x.length>max)fail('Texto inválido: '+field);return x;}
function num(x,field,min,max){if(typeof x!=='number'||!Number.isFinite(x)||x<min||x>max)fail('Valor inválido: '+field);return x;}
function id(x,field){if(!validId(x))fail('Identificador inválido: '+field);return x;}
function bool(x,field){if(typeof x!=='boolean')fail('Valor inválido: '+field);}
function record(x,field){if(!x||typeof x!=='object'||Array.isArray(x))fail('Objeto inválido: '+field);return x;}
export function uid(){
  if(globalThis.crypto?.randomUUID)return globalThis.crypto.randomUUID();
  if(!globalThis.crypto?.getRandomValues)fail('El navegador no ofrece identificadores seguros.');
  return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
}
export function newProject(title='Nuevo proyecto'){
  text(title,'título',300);
  return {id:uid(),title,updatedAt:new Date().toISOString(),tracks:[{id:uid(),name:'Pista 1',gain:1,pan:0,muted:false,solo:false,clips:[]}],
    podcast:{...Object.fromEntries(PODCAST_FIELDS.map(k=>[k,''])),coverAssetId:null}};
}
// Validate JSON structure before cloning. Reject cyclic, oversized, non-JSON data.
function inspectJSON(value){
  let nodes=0,chars=0;
  const ancestors=new Set();
  function visit(v,depth){
    if(++nodes>250000||depth>50)fail('Proyecto demasiado complejo.');
    if(v===null||typeof v==='boolean')return;
    if(typeof v==='number'){if(!Number.isFinite(v))fail('Número inválido.');return;}
    if(typeof v==='string'){chars+=v.length;if(v.length>MAX_STRING||chars>MAX_HEADER)fail('Metadatos demasiado grandes.');return;}
    // Undefined properties from in-memory optional fields are tolerated and omitted by JSON.
    if(v===undefined)return;
    if(typeof v!=='object'||ancestors.has(v))fail('Metadatos inválidos.');
    const proto=Object.getPrototypeOf(v);
    if(!Array.isArray(v)&&proto!==Object.prototype&&proto!==null)fail('Metadatos no admitidos.');
    ancestors.add(v);
    for(const [key,item] of Object.entries(v)){
      if(['__proto__','prototype','constructor'].includes(key))fail('Clave no admitida.');
      visit(item,depth+1);
    }
    ancestors.delete(v);
  }
  visit(value,0);
}
export function validateProject(project){
  inspectJSON(project);
  record(project,'proyecto');
  id(project.id,'proyecto');text(project.title,'título',300);
  if(project.updatedAt!==undefined&&(!Number.isFinite(Date.parse(project.updatedAt))))fail('Fecha inválida.');
  if(!Array.isArray(project.tracks)||project.tracks.length>100)fail('Cantidad de pistas no admitida.');
  const trackIds=new Set(),clipIds=new Set();let clips=0;
  for(const track of project.tracks){
    record(track,'pista');id(track.id,'pista');if(trackIds.has(track.id))fail('Pista repetida.');trackIds.add(track.id);
    text(track.name,'pista',300);num(track.gain,'ganancia de pista',0,16);num(track.pan,'panorama',-1,1);bool(track.muted,'silencio');bool(track.solo,'solo');
    if(!Array.isArray(track.clips))fail('Clips no válidos.');
    for(const clip of track.clips){
      if(++clips>10000)fail('Demasiados clips.');
      record(clip,'clip');id(clip.id,'clip');if(clipIds.has(clip.id))fail('Clip repetido.');clipIds.add(clip.id);
      id(clip.assetId,'audio original');
      for(const k of ['start','offset','duration','fadeIn','fadeOut'])num(clip[k],k,0,MAX_TIME);
      if(clip.start+clip.duration>MAX_TIME||clip.offset+clip.duration>MAX_TIME)fail('Duración máxima de proyecto excedida.');
      num(clip.gain,'ganancia de clip',0,16);
      record(clip.effects,'efectos');
      if(clip.effects.preset!==undefined)text(clip.effects.preset,'ajuste de efectos',100);
    }
  }
  record(project.podcast,'podcast');
  for(const field of PODCAST_FIELDS)text(project.podcast[field]??'',field);
  if(project.podcast.coverAssetId!=null)id(project.podcast.coverAssetId,'portada');
  if(project.history!==undefined&&project.history!==null&&typeof project.history!=='object')fail('Historial inválido.');
  // Also reject malformed asset references in saved editing history.
  assetRefs(project);
  return project;
}
function assetRefs(value){
  const refs=new Map();
  function visit(v){
    if(!v||typeof v!=='object')return;
    for(const [k,x] of Object.entries(v)){
      if((k==='assetId'||k==='coverAssetId')&&x!=null&&x!==''){
        id(x,'referencia de biblioteca');
        const kind=k==='coverAssetId'?'image':'audio';
        if(refs.has(x)&&refs.get(x)!==kind)fail('Una referencia no puede ser audio e imagen a la vez.');
        refs.set(x,kind);
      }else if(typeof x==='object')visit(x);
    }
  }visit(value);return refs;
}
function remapRefs(value,ids){
  if(!value||typeof value!=='object')return;
  for(const [k,x] of Object.entries(value)){
    if((k==='assetId'||k==='coverAssetId')&&x!=null&&x!==''){
      if(!ids.has(x))fail('Falta un original en el respaldo.');
      value[k]=ids.get(x);
    }else if(typeof x==='object')remapRefs(x,ids);
  }
}
function validateAssetInfo(info,requireId=true){
  record(info,'original');if(requireId)id(info.id,'original');
  text(info.name,'nombre',500);
  if(!['audio','image'].includes(info.kind))fail('Tipo de recurso no admitido.');
  num(info.duration,'duración',0,MAX_TIME);
  return info;
}
function blobLimit(kind){return kind==='image'?MAX_IMAGE:MAX_AUDIO;}
function checkBlob(blob,kind){
  if(!(blob instanceof Blob)||blob.size<=0||blob.size>blobLimit(kind))fail(kind==='image'?'Portada vacía o superior a 16 MiB.':'Audio vacío o superior a 256 MiB.');
}
function openDB(){
  return new Promise((resolve,reject)=>{
    if(!globalThis.indexedDB){reject(new Error('El almacenamiento local no está disponible.'));return;}
    let req;
    try{req=indexedDB.open(DB_NAME,DB_VERSION)}catch(e){reject(e);return;}
    req.onupgradeneeded=()=>{
      const db=req.result;
      if(!db.objectStoreNames.contains('projects'))db.createObjectStore('projects',{keyPath:'id'});
      if(!db.objectStoreNames.contains('assets'))db.createObjectStore('assets',{keyPath:'id'});
      if(!db.objectStoreNames.contains('previous'))db.createObjectStore('previous',{keyPath:'id'});
      if(!db.objectStoreNames.contains('takeChunks'))db.createObjectStore('takeChunks',{keyPath:['takeId','seq']});
    };
    let blocked=false;
    req.onblocked=()=>{blocked=true;reject(new Error('Cerrá otras pestañas de Resonancia para habilitar la biblioteca.'));};
    req.onerror=()=>reject(req.error||new Error('No se pudo abrir el almacenamiento local.'));
    req.onsuccess=()=>{
      const db=req.result;
      if(blocked){db.close();return;}
      db.onversionchange=()=>db.close();
      resolve(db);
    };
  });
}
function reqValue(req){return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
function txDone(tx){return new Promise((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error||new Error('Operación cancelada.'));tx.onerror=()=>reject(tx.error||new Error('Error de almacenamiento.'));});}
function friendly(e){
  if(e?.name==='QuotaExceededError')return new Error('No queda espacio para guardar. Exportá un respaldo y liberá espacio del dispositivo.');
  if(e?.name==='SecurityError'||e?.name==='InvalidStateError')return new Error('No se pudo acceder al almacenamiento local. Revisá los permisos del navegador.');
  return e instanceof Error?e:new Error(String(e||'Error de almacenamiento local.'));
}
async function withTx(names,mode,action){
  let db,tx,done;
  try{
    db=await openDB();tx=db.transaction(names,mode);done=txDone(tx);
    // Attach handler immediately in case a request fails before we await transaction completion.
    done.catch(()=>{});
    const result=await action(tx);
    await done;
    return result;
  }catch(e){
    if(tx){try{tx.abort()}catch{}if(done)await done.catch(()=>{});}
    throw friendly(e);
  }finally{db?.close();}
}
export async function listProjects(){
  const all=await withTx(['projects'],'readonly',tx=>reqValue(tx.objectStore('projects').getAll()));
  return all.sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)));
}
export async function getProject(projectId){id(projectId,'proyecto');return (await withTx(['projects'],'readonly',tx=>reqValue(tx.objectStore('projects').get(projectId))))??null;}
export function projectVersion(p){return p?.storageRevision??p?.updatedAt??null;}
export async function verifyProjectAssets(project){
  validateProject(project);const refs=assetRefs(project);
  return withTx(['assets'],'readonly',async tx=>{
    const values=await Promise.all([...refs.keys()].map(key=>reqValue(tx.objectStore('assets').get(key))));
    for(const [index,kind] of [...refs.values()].entries()){
      const a=values[index];if(!a||a.kind!==kind)fail('Falta un original del proyecto. Recuperá una copia con sus archivos.');
      checkBlob(a.blob,kind);
    }
    return project;
  });
}
export async function saveProject(project,{expectedVersion}={}){
  validateProject(project);const saved={...clone(project),updatedAt:new Date().toISOString(),storageRevision:uid()};
  await withTx(['projects','previous','assets'],'readwrite',async tx=>{
    const current=await reqValue(tx.objectStore('projects').get(saved.id));
    if(expectedVersion!==undefined&&projectVersion(current)!==expectedVersion)fail('Este proyecto cambió en otra pestaña. Conservá tu borrador desde Recuperación o exportá una copia.');
    if(current){
      // Never overwrite a malformed original on an ordinary autosave.
      validateProject(current);
    }
    const refs=assetRefs(saved), originals=await Promise.all([...refs.keys()].map(key=>reqValue(tx.objectStore('assets').get(key))));
    for(const [index,kind] of [...refs.values()].entries()){
      const a=originals[index];if(!a||a.kind!==kind)fail('Falta un original; el proyecto anterior se conservó.');
      checkBlob(a.blob,kind);
    }
    // Previous metadata and current metadata commit atomically. Originals remain immutable.
    if(current)await reqValue(tx.objectStore('previous').put(current));
    await reqValue(tx.objectStore('projects').put(saved));
  });
  return saved;
}
export async function listPrevious(){
  return withTx(['previous'],'readonly',tx=>reqValue(tx.objectStore('previous').getAll()));
}
export async function deleteProject(projectId){
  id(projectId,'proyecto');await withTx(['projects','previous'],'readwrite',async tx=>{
    await reqValue(tx.objectStore('projects').delete(projectId));
    await reqValue(tx.objectStore('previous').delete(projectId));
  });
}
export async function recoverProject(project){
  await verifyProjectAssets(project);
  const copy=clone(project),oldId=copy.id,newId=uid();
  function visit(p){
    if(!p||typeof p!=='object')return;
    if(p.id===oldId&&Array.isArray(p.tracks)&&p.podcast)p.id=newId;
    for(const v of Object.values(p))if(v&&typeof v==='object')visit(v);
  }
  visit(copy);copy.title=(copy.title.slice(0,280)+' (recuperado)').slice(0,300);
  return saveProject(copy,{expectedVersion:null});
}
export async function listAssets(){
  const all=await withTx(['assets'],'readonly',tx=>reqValue(tx.objectStore('assets').getAll()));
  return all.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
}
export async function getAsset(assetId){id(assetId,'original');return (await withTx(['assets'],'readonly',tx=>reqValue(tx.objectStore('assets').get(assetId))))??null;}
export async function appendTakeChunk({takeId,seq,name,type,blob}){
  id(takeId,'toma');num(seq,'fragmento',0,1000000);text(name,'nombre',500);text(type,'tipo',300);checkBlob(blob,'audio');
  await withTx(['takeChunks'],'readwrite',tx=>reqValue(tx.objectStore('takeChunks').add({takeId,seq,name,type,blob,createdAt:new Date().toISOString()})));
}
export async function listInterruptedTakes(){
  const chunks=await withTx(['takeChunks'],'readonly',tx=>reqValue(tx.objectStore('takeChunks').getAll()));
  const grouped=new Map();
  for(const c of chunks){
    if(!grouped.has(c.takeId))grouped.set(c.takeId,[]);
    grouped.get(c.takeId).push(c);
  }
  return [...grouped.entries()].map(([takeId,parts])=>{
    parts.sort((a,b)=>a.seq-b.seq);const first=parts[0],last=parts.at(-1);
    return {takeId,name:first.name,type:first.type,at:last.createdAt,blob:new Blob(parts.map(c=>c.blob),{type:first.type}),completeSequence:parts.every((x,i)=>x.seq===i)};
  });
}
export async function putAsset(blob,{name=blob?.name||'Sin título',kind='audio',duration=0,finishedTake=null}={}){
  const info={id:uid(),name,kind,duration,blob,createdAt:new Date().toISOString()};
  validateAssetInfo(info);checkBlob(blob,kind);
  await withTx(finishedTake?['assets','takeChunks']:['assets'],'readwrite',async tx=>{
    await reqValue(tx.objectStore('assets').add(info));
    if(finishedTake){
      id(finishedTake,'toma');
      await reqValue(tx.objectStore('takeChunks').delete(IDBKeyRange.bound([finishedTake,0],[finishedTake,1000000])));
    }
  });
  return info;
}
// Binary container: 8 magic bytes, 4-byte BE manifest length, UTF-8 manifest, then original blobs.
// The Blob constructor retains binary parts rather than allocating giant base64 strings.
async function digest(data){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',data))].map(x=>x.toString(16).padStart(2,'0')).join('');}
const jsonBytes=value=>new TextEncoder().encode(JSON.stringify(value));
export async function encodeBackup(project,assets,{includeLibrary=false}={}){
  validateProject(project);const snapshot=clone(project),refs=assetRefs(snapshot);
  if(includeLibrary)for(const a of assets){validateAssetInfo(a);if(!refs.has(a.id))refs.set(a.id,a.kind);}
  if(refs.size>10000)fail('Demasiados originales referenciados.');
  const index=new Map(assets.map(a=>[a.id,a])),entries=[],parts=[];
  let total=0;
  for(const [assetId,kind] of refs){
    const asset=index.get(assetId);if(!asset)fail('Falta un original: '+assetId);
    validateAssetInfo(asset);if(asset.kind!==kind)fail('Tipo de original incompatible.');checkBlob(asset.blob,kind);
    const {id:aid,name,duration,createdAt,blob}=asset;
    total+=blob.size;if(total>MAX_TOTAL)fail('El respaldo supera 512 MiB.');
    entries.push({id:aid,name,kind,duration,createdAt:typeof createdAt==='string'?createdAt:new Date().toISOString(),type:blob.type,size:blob.size,sha256:await digest(await blob.arrayBuffer())});
    parts.push(blob);
  }
  const body={format:'resonancia',version:2,scope:includeLibrary?'library':'project',createdAt:new Date().toISOString(),project:snapshot,assets:entries};
  const manifest=jsonBytes({...body,sha256:await digest(jsonBytes(body))});
  if(manifest.length>MAX_HEADER||total+manifest.length+12>MAX_TOTAL)fail('El respaldo es demasiado grande.');
  const length=new Uint8Array(4);new DataView(length.buffer).setUint32(0,manifest.length);
  return new Blob([MAGIC,length,manifest,...parts],{type:'application/octet-stream'});
}
export async function makeBackup(project){
  validateProject(project);const snapshot=clone(project),refs=assetRefs(snapshot);
  const assets=await withTx(['assets'],'readonly',tx=>Promise.all([...refs.keys()].map(key=>reqValue(tx.objectStore('assets').get(key)))));
  if(assets.some(a=>!a))fail('Falta un audio o portada original; no se creó un respaldo incompleto.');
  return encodeBackup(snapshot,assets);
}
export async function makeLibraryBackup(project){
  const assets=await listAssets();return encodeBackup(project,assets,{includeLibrary:true});
}
export async function decodeBackup(blob){
  if(!(blob instanceof Blob)||blob.size<12||blob.size>MAX_TOTAL)fail('Archivo de respaldo inválido o demasiado grande.');
  const magic=await blob.slice(0,8).text();if(magic!==MAGIC)fail('No es un respaldo de Resonancia.');
  const length=new DataView(await blob.slice(8,12).arrayBuffer()).getUint32(0);
  if(!length||length>MAX_HEADER||12+length>blob.size)fail('Cabecera de respaldo inválida.');
  let manifest;try{manifest=JSON.parse(await blob.slice(12,12+length).text());}catch{fail('Manifiesto de respaldo inválido.');}
  record(manifest,'respaldo');
  if(manifest.format!=='resonancia'||![1,2].includes(manifest.version)||!Array.isArray(manifest.assets)||manifest.assets.length>10000)fail('Formato de respaldo no admitido.');
  if(manifest.version===2){
    const {sha256,...body}=manifest;
    if(!['project','library'].includes(manifest.scope)||!Number.isFinite(Date.parse(manifest.createdAt))||sha256!==await digest(jsonBytes(body)))fail('Integridad de metadatos del respaldo incorrecta.');
  }
  const project=manifest.project;
  validateProject(project);const refs=assetRefs(project),seen=new Set(),assets=[];
  let offset=12+length;
  for(const info of manifest.assets){
    validateAssetInfo(info);
    if(seen.has(info.id)||(refs.has(info.id)?refs.get(info.id)!==info.kind:manifest.version!==2||manifest.scope!=='library'))fail('Original repetido o no referenciado.');
    seen.add(info.id);
    if(!Number.isSafeInteger(info.size)||info.size<=0||info.size>blobLimit(info.kind)||offset+info.size>blob.size)fail('Tamaño de original inválido.');
    text(info.type,'tipo MIME',300);
    const original=blob.slice(offset,offset+info.size,info.type);checkBlob(original,info.kind);offset+=info.size;
    if(manifest.version===2&&info.sha256!==await digest(await original.arrayBuffer()))fail('Integridad de un original incorrecta.');
    assets.push({id:info.id,name:info.name,kind:info.kind,duration:info.duration,createdAt:typeof info.createdAt==='string'&&Number.isFinite(Date.parse(info.createdAt))?info.createdAt:new Date().toISOString(),blob:original});
  }
  if(offset!==blob.size||[...refs.keys()].some(key=>!seen.has(key)))fail('Los originales del respaldo no coinciden con el proyecto.');
  return {project,assets,verified:manifest.version===2};
}
export async function restoreBackup(blob){
  const decoded=await decodeBackup(blob),project=clone(decoded.project),ids=new Map();
  const assets=decoded.assets.map(asset=>{const aid=uid();ids.set(asset.id,aid);return {...asset,id:aid};});
  const oldProjectId=project.id,newProjectId=uid();
  function remapProjectId(snapshot){
    if(!snapshot||typeof snapshot!=='object')return;
    if(snapshot.id===oldProjectId&&Array.isArray(snapshot.tracks)&&snapshot.podcast)snapshot.id=newProjectId;
    for(const v of Object.values(snapshot))if(v&&typeof v==='object')remapProjectId(v);
  }
  remapProjectId(project);project.id=newProjectId;project.updatedAt=new Date().toISOString();remapRefs(project,ids);validateProject(project);
  // Atomic add: no partial import, no overwrite of previous projects or originals.
  await withTx(['projects','assets'],'readwrite',tx=>{
    const requests=assets.map(a=>reqValue(tx.objectStore('assets').add(a)));
    requests.push(reqValue(tx.objectStore('projects').add(project)));
    return Promise.all(requests);
  });
  return project;
}
