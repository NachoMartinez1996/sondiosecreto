import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {newProject,uid} from '../studio-store.mjs';
import {validateCloudConfig,prepareCloudBackup,verifyRemote,restoreMetadata,createCloudClient,MAX_AUDIO_BACKUP} from '../studio-cloud.mjs';
if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:webcrypto});
const cfg={projectId:'resonancia-demo',authDomain:'resonancia-demo.firebaseapp.com',databaseURL:'https://resonancia-demo-default-rtdb.firebaseio.com',apiKey:'AIza'+ 'x'.repeat(35),appId:'1:123:web:abcdef'};
assert.equal(validateCloudConfig(cfg).databaseURL,cfg.databaseURL);
assert.throws(()=>validateCloudConfig({...cfg,databaseURL:'https://otro-proyecto.firebaseio.com'}),/mismo proyecto/);
assert.throws(()=>validateCloudConfig({...cfg,private_key:'redacted'}),/pública/);
assert.throws(()=>validateCloudConfig({...cfg,authDomain:'example.net'}),/dominio/);
const p=newProject('Microhistorias');
p.podcast.script='Guión original';
const assetId=uid();p.tracks[0].clips=[{id:uid(),assetId,start:0,offset:0,duration:3,gain:1,fadeIn:0,fadeOut:0,effects:{preset:'none'}}];
const metadata=await prepareCloudBackup(p,'metadata',()=>{throw Error('never include audio')});
assert.deepEqual(await verifyRemote(metadata.meta,metadata.payload),p);
await assert.rejects(()=>verifyRemote({...metadata.meta,sha256:'0'.repeat(64)},metadata.payload),/incompleta/);
await assert.rejects(()=>prepareCloudBackup(p,'full',async()=>new Blob([new Uint8Array(MAX_AUDIO_BACKUP+1)])),/5 MiB/);
const fullBlob=new Blob(['hello audio'],{type:'application/octet-stream'});
const full=await prepareCloudBackup(p,'full',async()=>fullBlob);
assert.equal(await (await verifyRemote(full.meta,full.payload)).text(),'hello audio');
const save=async x=>x;
await assert.rejects(()=>restoreMetadata(p,{save,getOriginal:async()=>null}),/Faltan/);
const copy=await restoreMetadata(p,{save,getOriginal:async()=>({kind:'audio'})});
assert.notEqual(copy.id,p.id);assert.equal(copy.tracks[0].clips[0].assetId,assetId);
const sheet=await restoreMetadata(p,{onlySheet:true,save});assert.notEqual(sheet.id,p.id);assert.equal(sheet.podcast.script,p.podcast.script);assert.equal(sheet.tracks[0].clips.length,0);
const accounts=new Map(),requests=[];
const response=(value,status=200)=>({ok:status===200,status,json:async()=>value});
async function mock(url,options){
 const u=new URL(url);const [,owner,suffix]=u.pathname.match(/^\/users\/([^/]+)\/resonancia(.*)\.json$/)||[];
 requests.push({owner,method:options.method,suffix});
 if(!owner||u.searchParams.get('auth')!=='token-'+owner)return response(null,403);
 if(!accounts.has(owner))accounts.set(owner,{index:{},payloads:{}});
 const a=accounts.get(owner);
 if(options.method==='PATCH'){
   const updates=JSON.parse(options.body);
   for(const [key,v] of Object.entries(updates)){const [k,s]=key.split('/');assert.match(s,/^slot[0-9]$/);if(v!==null&&Object.hasOwn(a[k],s))return response(null,403);}
   for(const [key,v] of Object.entries(updates)){const [k,s]=key.split('/');if(v===null)delete a[k][s];else a[k][s]=v;}
   return response(updates);
 }
 if(suffix==='/index')return response(Object.keys(a.index).length?a.index:null);
 const [,slot]=suffix.match(/^\/payloads\/(slot[0-9])$/)||[];
 return response(a.payloads[slot]||null);
}
let account='alice';
const client=createCloudClient(cfg,()=>({uid:account,getIdToken:async()=> 'token-'+account}),mock);
assert.equal(requests.length,0);
const uploaded=await client.upload(metadata);assert.equal(uploaded.slot,'slot0');
assert.equal((await client.list()).length,1);
assert.deepEqual((await client.download('slot0')).value,p);
account='bob';assert.equal((await client.list()).length,0);
await assert.rejects(()=>client.download('slot0'),/disponible/);
account='alice';
await client.remove('slot0');assert.equal((await client.list()).length,0);
for(let i=0;i<10;i++)await client.upload(metadata);
await assert.rejects(()=>client.upload(metadata),/10 copias/);
assert.ok(requests.every(r=>['alice','bob'].includes(r.owner)));
console.log('studio-cloud: validation, SHA-256, metadata and full backup, quota, no-overwrite and mock account isolation passed');
