import {MAX} from './audio.mjs';
const DB='sonido-secreto-v1';
let db;async function open(){if(db)return db;db=await new Promise((ok,no)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('draft');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});return db}
async function readKey(key){const d=await open();return new Promise((ok,no)=>{const r=d.transaction('draft').objectStore('draft').get(key);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
export const read=()=>readKey('current');
export const readPrevious=()=>readKey('previous');
export async function save(project,{recover=false}={}){
 valid(project);const d=await open();
 return new Promise((ok,no)=>{
 const t=d.transaction('draft','readwrite'),store=t.objectStore('draft'),current=store.get('current');let failure;
 current.onsuccess=()=>{
   try{
     const old=current.result;
     if(old){try{valid(old);store.put(old,'previous')}catch(e){if(!recover)throw Error('El borrador anterior no se puede leer. Recuperá una copia antes de reemplazarlo.');store.add(old,'damaged-'+crypto.randomUUID());}}
     store.put(project,'current');
   }catch(e){failure=e;t.abort()}
 };
 t.oncomplete=()=>ok();t.onabort=()=>no(failure||t.error||Error('No se pudo guardar el borrador.'));t.onerror=()=>no(failure||t.error);
 });
}
export function valid(p){if(!p||p.format!=='sonido-secreto'||p.version!==1||!p.settings||!p.names||typeof p.settings.music!=='boolean')throw Error('Proyecto inválido');for(const k of ['pg','sg','mg'])if(!Number.isFinite(p.settings[k])||p.settings[k]<0||p.settings[k]>100)throw Error('Volumen inválido');for(const k of ['pub','sec']){const a=p[k];if(typeof p.names[k]!=='string'||p.names[k].length>512||a!==null&&(!(a instanceof Float32Array)||a.length<1||a.length>MAX))throw Error('Pista inválida');if(a)for(const x of a)if(!Number.isFinite(x)||Math.abs(x)>1.001)throw Error('Muestra inválida')}return p}
export function pack(p){valid(p);const info={format:p.format,version:p.version,settings:p.settings,names:p.names,lengths:[p.pub?.length||0,p.sec?.length||0]},head=new TextEncoder().encode(JSON.stringify(info)),prefix=new ArrayBuffer(4);new DataView(prefix).setUint32(0,head.length,true);return new Blob([prefix,head,p.pub||new Uint8Array(),p.sec||new Uint8Array()],{type:'application/octet-stream'})}
export async function unpack(file){if(file.size>MAX*8+8196||file.size<5)throw Error('Tamaño de proyecto inválido');const buf=await file.arrayBuffer(),v=new DataView(buf),n=v.getUint32(0,true);if(n>8192||n+4>buf.byteLength)throw Error('Encabezado inválido');const h=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n)));if(!Array.isArray(h.lengths)||h.lengths.length!==2||!h.lengths.every(x=>Number.isInteger(x)&&x>=0&&x<=MAX)||4+n+4*(h.lengths[0]+h.lengths[1])!==buf.byteLength)throw Error('Longitudes inválidas');let pos=4+n;const get=len=>{const a=len?new Float32Array(buf.slice(pos,pos+len*4)):null;pos+=len*4;return a};return valid({...h,pub:get(h.lengths[0]),sec:get(h.lengths[1])})}
