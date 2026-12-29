"""Regression tests using only isolated, fictitious data in a fresh browser."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright,expect
import os
ROOT=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
  context=browser.new_context(viewport={'width':380,'height':720})
  page=context.new_page()
  page.goto(base)
  expect(page.locator('#studio-saved')).to_have_text('Guardado local')
  # Editing while the field still has focus, before the debounced IDB save.
  page.locator('#studio-section-select').select_option('podcast')
  script=page.locator('[data-meta="script"]')
  page.evaluate("""()=>{const e=document.querySelector('[data-meta="script"]');e.value='Borrador sin perder el foco';e.dispatchEvent(new Event('input',{bubbles:true}));}""")
  assert page.evaluate("""()=>Object.keys(localStorage).some(k=>k.startsWith('resonancia-draft-v2:')&&JSON.parse(localStorage[k]).project.podcast.script==='Borrador sin perder el foco')""")
  expect(page.locator('#studio-saved')).to_have_text('Guardado local')
  # Another tab changes the same project: stale edits must remain in the recovery journal.
  other=context.new_page();other.goto(base)
  expect(other.locator('#studio-saved')).to_have_text('Guardado local')
  project_id=page.locator('#studio-project-list').input_value()
  page.locator('#studio-section-select').select_option('project')
  page.locator('#studio-title').fill('Versión confirmada de otra pestaña')
  expect(page.locator('#studio-saved')).to_have_text('Guardado local')
  other.locator('#studio-section-select').select_option('project')
  other.locator('#studio-title').fill('Borrador concurrente')
  expect(other.locator('#studio-saved')).to_contain_text('No guardado')
  assert page.evaluate("""async id=> (await (await import('./studio-store.mjs')).getProject(id)).title""",project_id)=='Versión confirmada de otra pestaña'
  other.locator('#studio-recovery summary').click()
  row=other.locator('#studio-recovery-list .library-item').filter(has_text='Borrador concurrente')
  expect(row).to_be_visible()
  row.get_by_role('button',name='Recuperar como copia').click()
  other.get_by_role('dialog').get_by_role('button',name='Recuperar copia').click()
  expect(other.locator('#studio-title')).to_have_value('Borrador concurrente (recuperado)')
  assert other.locator('#studio-project-list').input_value()!=project_id
  assert page.evaluate("""async id=> (await (await import('./studio-store.mjs')).getProject(id)).title""",project_id)=='Versión confirmada de otra pestaña'
  # A library original not referenced by any clip remains in the local full backup.
  other.evaluate("""async()=>{const m=await import('./studio-store.mjs');const a=await m.putAsset(new Blob([new Uint8Array([1,2,3])],{type:'audio/wav'}),{name:'Ficticio sin pista.wav',duration:0});const p=await m.getProject(document.querySelector('#studio-project-list').value);const d=await m.decodeBackup(await m.makeLibraryBackup(p));if(!d.verified||!d.assets.some(x=>x.id===a.id))throw Error('missing library asset');}""")
  # An interrupted recording retains its confirmed fragments; normal finalization removes only its own.
  other.evaluate("""async()=>{const m=await import('./studio-store.mjs');const take=m.uid(),another=m.uid();for(const id of [take,another])await m.appendTakeChunk({takeId:id,seq:0,name:id+'.webm',type:'audio/webm',blob:new Blob([new Uint8Array([7,8])])});const before=await m.listInterruptedTakes();if(before.length!==2)throw Error('missing saved chunks');await m.putAsset(new Blob([new Uint8Array([7,8])]),{name:'terminada.webm',duration:0,finishedTake:take});const after=await m.listInterruptedTakes();if(after.length!==1||after[0].takeId!==another)throw Error('incorrect chunk cleanup');}""")
  other.reload()
  expect(other.locator('#studio-saved')).to_have_text('Guardado local')
  other.locator('#studio-section-select').select_option('project')
  expect(other.locator('#studio-recovery-list')).to_contain_text('toma interrumpida')
  # The game keeps its own previous saved draft instead of replacing it with a studio project.
  game=context.new_page();game.goto(base+'sonido-secreto.html')
  game.evaluate("""async()=>{const m=await import('./project.js');const val={format:'sonido-secreto',version:1,settings:{pg:50,sg:50,mg:0,music:false},names:{pub:'A',sec:''},pub:new Float32Array([0.1]),sec:null};await m.save(val);await m.save({...val,names:{pub:'B',sec:''}});const prev=await m.readPrevious();if(prev.names.pub!=='A')throw Error('previous game draft lost');}""")
  browser.close()
  print('Recovery: unblurred input, concurrent editor conflict, independent draft copy, library, interrupted take, and legacy draft passed')
finally:server.shutdown()
