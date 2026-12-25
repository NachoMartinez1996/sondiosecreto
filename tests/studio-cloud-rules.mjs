// Run only against a synthetic local Firebase Database emulator. Never accesses production.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {get,ref,update,set} from 'firebase/database';
const env=await initializeTestEnvironment({
  projectId:'demo-resonancia',
  database:{
    host:'127.0.0.1',port:9000,
    rules:readFileSync(new URL('../studio-cloud.rules.json',import.meta.url),'utf8')
  }
});
const meta={mode:'metadata',title:'Prueba sintética',createdAt:'2026-01-01T00:00:00.000Z',bytes:1,sha256:'a'.repeat(64)};
const own=(db,owner='alice')=>ref(db,'users/'+owner+'/resonancia');
const create=(db,slot='slot0',m=meta,p='eA==',owner='alice')=>update(own(db,owner),{['index/'+slot]:m,['payloads/'+slot]:p});
const remove=(db,slot='slot0',owner='alice')=>update(own(db,owner),{['index/'+slot]:null,['payloads/'+slot]:null});
try{
 await env.clearDatabase();
 const alice=env.authenticatedContext('alice').database(),bob=env.authenticatedContext('bob').database(),anon=env.unauthenticatedContext().database();
 await assertSucceeds(create(alice));
 assert.equal((await assertSucceeds(get(ref(alice,'users/alice/resonancia/index/slot0/title')))).val(),meta.title);
 assert.equal((await assertSucceeds(get(ref(alice,'users/alice/resonancia/payloads/slot0')))).val(),'eA==');
 await assertFails(get(ref(anon,'users/alice/resonancia/index')));
 await assertFails(get(ref(bob,'users/alice/resonancia/index')));
 await assertFails(get(ref(bob,'users/alice/resonancia/payloads/slot0')));
 await assertFails(get(own(alice))); // whole account payload list is not readable
 await assertFails(get(ref(alice,'users/alice/resonancia/payloads')));
 await assertFails(create(anon,'slot1'));
 await assertFails(create(bob,'slot1'));
 await assertFails(remove(bob));
 await assertSucceeds(create(bob,'slot0',meta,'eA==','bob'));
 await assertFails(create(alice,'slot0',{...meta,title:'Overwrite'},'eQ=='));
 await assertFails(create(alice,'slot10'));
 await assertFails(create(alice,'evil'));
 await assertFails(create(alice,'slot1',{...meta,bytes:1048577}));
 await assertFails(create(alice,'slot1',{...meta,mode:'full',bytes:5242881}));
 await assertFails(create(alice,'slot1',{...meta,extra:'invalid'}));
 await assertFails(create(alice,'slot1',{...meta,sha256:'invalid'}));
 await assertFails(create(alice,'slot1',meta,'A'.repeat(1398105)));
 await assertFails(create(alice,'slot1',{...meta,mode:'full'},'A'.repeat(6990509)));
 await assertFails(set(ref(alice,'users/alice/resonancia/index/slot1'),meta));
 await assertFails(set(ref(alice,'users/alice/resonancia/payloads/slot1'),'eA=='));
 await assertSucceeds(create(alice,'slot1',{...meta,mode:'full'},'eA=='));
 await assertFails(set(ref(alice,'users/alice/resonancia/payloads/slot1'),null));
 await assertSucceeds(remove(alice,'slot1'));
 await assertSucceeds(remove(alice));
 assert.equal((await get(ref(alice,'users/alice/resonancia/index'))).val(),null);
 console.log('studio-cloud-rules: real local emulator passed authentication, UID separation, read scope, atomic pairs, no overwrite, slot and size limits.');
}finally{await env.cleanup();}
