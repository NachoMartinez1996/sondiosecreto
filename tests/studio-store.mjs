import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {newProject,validateProject,encodeBackup,decodeBackup,uid,listProjects} from '../studio-store.mjs';
if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:webcrypto});
const a={id:uid(),name:'grabación.wav',kind:'audio',duration:3,createdAt:new Date().toISOString(),blob:new Blob([new Uint8Array([1,2,3,4,255])],{type:'audio/wav'})};
const b={id:uid(),name:'portada.png',kind:'image',duration:0,createdAt:a.createdAt,blob:new Blob([new Uint8Array([137,80,78,71])],{type:'image/png'})};
const c={...a,id:uid(),name:'clip anterior'};
const p=newProject('Microhistorias');
p.tracks[0].clips=[{id:uid(),assetId:a.id,start:0,offset:0,duration:3,gain:1,fadeIn:0,fadeOut:0,effects:{preset:'none'}}];
p.podcast={...p.podcast,series:'Misterios',script:'Guión histórico',coverAssetId:b.id};
p.history=[{...p.tracks[0].clips[0],assetId:c.id}];
assert.equal(validateProject(p),p);
const archive=await encodeBackup(p,[a,b,c]);
assert.equal(await archive.slice(0,8).text(),'RESONA1\n');
const decoded=await decodeBackup(archive);
assert.deepEqual(decoded.project,p);
assert.equal(decoded.assets.length,3);
for(const asset of decoded.assets){
 const original=[a,b,c].find(x=>x.id===asset.id);
 assert.equal(asset.blob.type,original.blob.type);
 assert.deepEqual(new Uint8Array(await asset.blob.arrayBuffer()),new Uint8Array(await original.blob.arrayBuffer()));
}
await assert.rejects(()=>encodeBackup(p,[a,b]),/Falta/);
await assert.rejects(()=>encodeBackup(p,[{...a,kind:'image'},b,c]),/Tipo/);
await assert.rejects(()=>decodeBackup(new Blob(['INVALID!'])),/inválido/);
await assert.rejects(()=>decodeBackup(archive.slice(0,archive.size-1)),/Tamaño/);
await assert.rejects(()=>decodeBackup(new Blob([archive,'x'])),/coinciden/);
assert.throws(()=>validateProject({...p,tracks:[{...p.tracks[0],pan:5}]}),/panorama/);
assert.throws(()=>validateProject({...p,tracks:[{...p.tracks[0],clips:[p.tracks[0].clips[0],p.tracks[0].clips[0]]}]}),/repetido/);
const cyc={...p};cyc.history=[cyc];assert.throws(()=>validateProject(cyc),/inválidos/);
assert.throws(()=>validateProject({...p,history:JSON.parse('{"__proto__":{}}')}),/Clave/);
if(!globalThis.indexedDB)await assert.rejects(()=>listProjects(),/almacenamiento local/);
console.log('studio-store: binary backup, immutable originals, metadata validation and rejection checks passed');
// New format rejects same-length corruption of data and metadata.
const bytes=new Uint8Array(await archive.arrayBuffer());bytes[bytes.length-1]^=1;
await assert.rejects(()=>decodeBackup(new Blob([bytes])),/Integridad/);
const headerLen=new DataView(await archive.slice(8,12).arrayBuffer()).getUint32(0);
const header=JSON.parse(await archive.slice(12,12+headerLen).text());
function repack(h){const data=new TextEncoder().encode(JSON.stringify(h)),n=new Uint8Array(4);new DataView(n.buffer).setUint32(0,data.length);return new Blob(['RESONA1\n',n,data,archive.slice(12+headerLen)]);}
const changed=structuredClone(header);changed.project.title='Modificado';
await assert.rejects(()=>decodeBackup(repack(changed)),/Integridad/);
// A genuine legacy v1 archive remains readable, but it cannot claim checksum verification.
const legacy={format:'resonancia',version:1,project:header.project,assets:header.assets.map(({sha256,...meta})=>meta)};
assert.equal((await decodeBackup(repack(legacy))).verified,false);
assert.equal(decoded.verified,true);
const unused={...a,id:uid(),name:'Audio de biblioteca sin pista'};
const library=await decodeBackup(await encodeBackup(p,[a,b,c,unused],{includeLibrary:true}));
assert.equal(library.assets.length,4);
assert.ok(library.assets.some(a=>a.id===unused.id));
console.log('Checksums v2, backward compatibility v1, full library backup passed');
