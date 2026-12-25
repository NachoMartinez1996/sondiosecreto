"""Opt-in real model smoke test; needs Playwright Chromium + network for first download."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
run = """async () => {
 const mod = await import('./studio-restore.mjs');
 const before = await mod.noiseModelStatus();
 const ready = await mod.prepareNoiseModel({});
 const sr=48000, length=sr+17;
 const data=Float32Array.from({length},(_,i)=>.25*Math.sin(2*Math.PI*180*i/sr)+.025*Math.sin(2*Math.PI*2700*i/sr));
 const original=data.slice();
 const source={sampleRate:sr,length,numberOfChannels:1,getChannelData(){return data}};
 const restored=await mod.restoreNoise(source);
 const out=restored.source.getChannelData(0);
 return {before,ready,method:restored.method,length:out.length,finite:out.every(Number.isFinite),original:data.every((v,i)=>v===original[i]),changed:out.some((v,i)=>Math.abs(v-original[i])>.001)};
}"""
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(args=['--no-sandbox'])
  context=browser.new_context()
  page=context.new_page()
  url=f'http://127.0.0.1:{server.server_port}/'
  page.goto(url);page.wait_for_function('!!navigator.serviceWorker.controller',timeout=30000)
  first=page.evaluate(run);print('Primera carga:',first)
  assert first['method']=='rnnoise' and first['ready']['cached'] and first['finite'] and first['original'] and first['changed'] and first['length']==48017
  # Offline genuine: JS/PWA recarga desde el service worker y RNNoise desde CacheStorage.
  context.set_offline(True);page.reload()
  second=page.evaluate(run);print('Recarga offline:',second)
  assert second['before']['cached'] and second['method']=='rnnoise' and second['ready']['cached'] and second['finite'] and second['original'] and second['changed']
  browser.close()
finally:
 server.shutdown();server.server_close()
