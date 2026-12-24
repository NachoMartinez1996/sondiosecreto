from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(args=['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
  c=browser.new_context(viewport={'width':320,'height':640},permissions=['clipboard-read','clipboard-write','microphone'])
  page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_port}/');page.wait_for_function('!!navigator.serviceWorker.controller')
  expect(page.locator('#offline')).to_contain_text('Recursos preparados')
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert page.locator('#pwa-dock').evaluate("e=>getComputedStyle(e).position==='fixed' && Math.abs(e.getBoundingClientRect().bottom-innerHeight)<1")
  for selector in ('#version','#share','#check-update','#pwa-settings-open'): expect(page.locator('#pwa-dock '+selector)).to_be_visible()
  page.locator('#pwa-settings-open').click();expect(page.locator('#pwa-settings-menu')).to_be_visible()
  page.locator('#appearance').select_option('dark');expect(page.locator('html')).to_have_attribute('data-theme','dark')
  page.locator('#pwa-settings-close').click();expect(page.locator('#pwa-settings-menu')).to_be_hidden();expect(page.locator('#pwa-settings-open')).to_be_focused()
  page.locator('#recPub').click()
  expect(page.locator('#pubLive')).to_be_visible()
  expect(page.locator('#pubTime')).not_to_have_text('00:00',timeout=6000)
  page.locator('#recPub').click()
  expect(page.locator('#pubPreview')).to_be_visible(timeout=15000)
  expect(page.locator('#pubLive')).to_be_hidden()
  page.wait_for_function("document.querySelector('#pubAudio').readyState>=1")
  assert page.locator('#pubAudio').evaluate('a=>a.duration')>0
  page.locator('#recPub').click()
  page.get_by_role('dialog').get_by_role('button',name='Cancelar').click()
  expect(page.locator('#pubPreview')).to_be_visible()
  page.locator('#removePub').click()
  page.get_by_role('dialog').get_by_role('button',name='Aceptar').click()
  expect(page.locator('#pubPreview')).to_be_hidden()
  page.locator('#demo').click();expect(page.locator('#draftStatus')).to_contain_text('Borrador guardado')
  expect(page.locator('#pubPreview')).to_be_visible();expect(page.locator('#secPreview')).to_be_visible()
  page.wait_for_function("document.querySelector('#pubAudio').readyState>=1 && document.querySelector('#secAudio').readyState>=1")
  page.locator('#pubAudio').evaluate('a=>a.play()');page.locator('#secAudio').evaluate('a=>a.play()');assert page.locator('#pubAudio').evaluate('a=>a.paused')
  page.locator('#mix').click();expect(page.locator('#result')).to_be_visible()
  with page.expect_download() as d:page.locator('#backup').click()
  path=d.value.path()
  page.locator('#reset').click();page.get_by_role('dialog').get_by_role('button',name='Nuevo proyecto').click()
  expect(page.locator('#pubStatus')).to_have_text('Sin pista seleccionada.')
  page.locator('#backupInput').set_input_files(path);page.get_by_role('dialog').get_by_role('button',name='Importar').click()
  expect(page.locator('#pubStatus')).to_contain_text('Melodía')
  expect(page.locator('#draftStatus')).to_contain_text('Borrador guardado')
  page.locator('#share').click();expect(page.locator('#share-qr')).to_be_visible();page.locator('#copy-url').click();expect(page.locator('#share-info')).to_have_text('Copiado.');page.locator('#share-close').click()
  page.locator('#pwa-settings-open').click();page.locator('#contact-open').click();page.locator('#contact-message').fill('Prueba ficticia');page.locator('#contact-copy').click();expect(page.locator('#contact-info')).to_have_text('Mensaje copiado.');page.locator('#contact-close').click();page.locator('#pwa-settings-close').click()
  c.set_offline(True);page.reload();expect(page.locator('#connection')).to_contain_text('Sin conexión');expect(page.locator('#pubStatus')).to_contain_text('Melodía');expect(page.locator('html')).to_have_attribute('data-theme','dark');expect(page.locator('#pubPreview')).to_be_visible();expect(page.locator('#secPreview')).to_be_visible();page.locator('#mix').click();expect(page.locator('#result')).to_be_visible();assert not errors,errors
  browser.close()
finally:server.shutdown()
print('OK: móvil, temas, borrador, respaldo, QR, contacto, mezcla y offline.')
