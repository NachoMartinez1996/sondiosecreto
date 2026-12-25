"""Real optional transcription smoke test; network only for preparation."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from functools import partial
from tempfile import TemporaryDirectory
import hashlib
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
Thread(target=srv.serve_forever,daemon=True).start()
try:
 with TemporaryDirectory() as tmp, sync_playwright() as p:
  wav=Path(tmp)/'voz.wav'
  # Licensed synthetic Rioplatense speech from mathigatti, Piper Daniela high reference (CC BY-SA 4.0).
  # Source card: https://huggingface.co/mathigatti/piper-es_AR-daniela-medium
  # eSpeak's robotic sample was badly recognized; use the more natural published reference for this smoke test.
  url='https://huggingface.co/mathigatti/piper-es_AR-daniela-medium/resolve/main/samples/daniela-high-referencia.wav'
  with urlopen(url,timeout=45) as source: sample=source.read(2*1024*1024)
  assert hashlib.sha256(sample).hexdigest()=='2c25035e2c2b1949a463016352e23ed00693134f2a27a4bcd21bba21eec91a19'
  wav.write_bytes(sample)
  browser=p.chromium.launch(args=['--no-sandbox'])
  context=browser.new_context(viewport={'width':390,'height':844})
  page=context.new_page()
  native_dialogs=[]
  page.on('dialog',lambda d:(native_dialogs.append(d.message),d.dismiss()))
  page.on('console',lambda m: print('Browser:',m.type,m.text[:500],flush=True) if m.type in ('error','warning') else None)
  page.on('requestfailed',lambda r: print('Request failed:',r.url.split('?')[0],r.failure,flush=True))
  page.goto(f'http://127.0.0.1:{srv.server_port}/')
  page.wait_for_function('!!navigator.serviceWorker.controller',timeout=30000)
  expect(page.locator('#studio-saved')).to_have_text('Guardado local',timeout=30000)
  page.locator('#studio-section-select').select_option('recording')
  page.locator('#studio-import-audio').set_input_files(wav)
  expect(page.locator('#studio-tracks .clip-btn')).to_have_count(1,timeout=30000)
  page.locator('#studio-section-select').select_option('podcast')
  expect(page.locator('#studio-panel-podcast')).to_be_visible()
  expect(page.locator('#asr-model-status')).to_contain_text('aún no descargado')
  page.locator('#asr-download').click()
  modal=page.get_by_role('dialog',name='Descargar modelo de transcripción')
  expect(modal).to_be_visible()
  modal.get_by_role('button',name='Cancelar').click()
  expect(page.locator('#asr-download')).to_be_enabled()
  expect(page.locator('#asr-model-status')).to_contain_text('aún no descargado')
  page.locator('#asr-download').click()
  modal.get_by_role('button',name='Descargar',exact=True).click()
  expect(page.locator('#studio-task-link')).to_contain_text('Transcripción local')
  page.locator('#studio-section-select').select_option('editor')
  expect(page.locator('#studio-panel-editor')).to_be_visible()
  page.locator('#studio-task-link').click()
  expect(page.locator('#studio-panel-podcast')).to_be_visible()
  expect(page.locator('#asr-cancel')).to_be_disabled(timeout=300000)
  print('Preparación:',page.locator('#asr-status').inner_text(),flush=True)
  expect(page.locator('#asr-status')).to_contain_text('Modelo preparado',timeout=3000)
  expect(page.locator('#asr-model-status')).to_contain_text('Descargado y verificado')
  expect(page.locator('#asr-model-status')).to_contain_text('10/10 archivos')
  expect(page.locator('#asr-download')).to_have_text('Modelo descargado')
  expect(page.locator('#asr-download')).to_be_disabled()
  page.locator('#asr-run').click()
  expect(page.locator('#asr-cancel')).to_be_disabled(timeout=300000)
  print('Inferencia:',page.locator('#asr-status').inner_text(),flush=True)
  expect(page.locator('#asr-status')).to_contain_text('Transcripción completada',timeout=3000)
  result=page.locator('#asr-text').input_value()
  print('Whisper result:',result)
  assert len(result.strip())>8 and sum(word in result.lower() for word in ('hola','costanera','paraguas','película','caminar','llover'))>=2
  page.locator('#asr-rebuild').click()
  page.get_by_role('dialog',name='Reunir segmentos').get_by_role('button',name='Cancelar').click()
  expect(page.locator('#asr-text')).to_have_value(result)
  page.locator('#asr-run').click()
  page.get_by_role('dialog',name='Reemplazar transcripción').get_by_role('button',name='Cancelar').click()
  expect(page.locator('#asr-text')).to_have_value(result)
  page.locator('#asr-text').fill('Narración revisada.')
  page.locator('#asr-apply').click()
  expect(page.locator('#studio-podcast [data-meta="transcript"]')).to_have_value('Narración revisada.')
  expect(page.locator('#studio-saved')).to_have_text('Guardado local')
  with page.expect_download() as dl:page.locator('#asr-export').click()
  assert '-->' in dl.value.path().read_text()
  context.set_offline(True);page.reload()
  expect(page.locator('#studio-section-select')).to_have_value('podcast')
  expect(page.locator('#studio-saved')).to_have_text('Guardado local',timeout=30000)
  expect(page.locator('#asr-run')).to_be_enabled(timeout=30000)
  expect(page.locator('#asr-model-status')).to_contain_text('✓ Descargado · 10/10')
  expect(page.locator('#asr-download')).to_be_disabled()
  page.locator('#asr-check').click()
  expect(page.locator('#asr-cancel')).to_be_disabled(timeout=300000)
  print('Verificación offline:',page.locator('#asr-status').inner_text(),flush=True)
  expect(page.locator('#asr-status')).to_contain_text('Carga local comprobada',timeout=3000)
  page.locator('#asr-run').click()
  expect(page.locator('#asr-cancel')).to_be_disabled(timeout=300000)
  print('Inferencia:',page.locator('#asr-status').inner_text(),flush=True)
  expect(page.locator('#asr-status')).to_contain_text('Transcripción completada',timeout=3000)
  offline_result=page.locator('#asr-text').input_value()
  print('Whisper offline:',offline_result,flush=True)
  assert len(offline_result.strip())>8 and sum(word in offline_result.lower() for word in ('hola','costanera','paraguas','película','caminar','llover'))>=2
  expect(page.locator('#studio-podcast [data-meta="transcript"]')).to_have_value('Narración revisada.')
  page.locator('#asr-clear').click()
  delete=page.get_by_role('dialog',name='Borrar modelo local')
  delete.get_by_role('button',name='Cancelar').click()
  expect(page.locator('#asr-model-status')).to_contain_text('10/10 archivos')
  # Remove one resource to simulate eviction: the state is recalculated from CacheStorage.
  page.evaluate("""async()=>{const m=await import('./studio-asr-core.mjs');const cache=await caches.open(m.ASR_MODEL_CACHE);await cache.delete(m.ASR_MODEL_FILES[0]);window.dispatchEvent(new Event('focus'));}""")
  expect(page.locator('#asr-model-status')).to_contain_text('Descarga incompleta · 9/10')
  expect(page.locator('#asr-run')).to_be_disabled()
  page.locator('#asr-clear').click()
  delete.get_by_role('button',name='Borrar modelo',exact=True).click()
  expect(page.locator('#asr-model-status')).to_contain_text('aún no descargado')
  expect(page.locator('#asr-run')).to_be_disabled()
  expect(page.locator('#studio-podcast [data-meta="transcript"]')).to_have_value('Narración revisada.')
  assert not native_dialogs,native_dialogs
  browser.close()
finally:srv.shutdown();srv.server_close()
print('Whisper: preparación, inferencia real, SRT y recarga sin conexión aprobados.')
