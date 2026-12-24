# Sonido secreto · 1.0.3
Laboratorio de magia acústica. Dos pistas, una mezcla estéreo, cancelación en mono. [Abrir aplicación](https://nachomartinez1996.github.io/sondiosecreto/).

Sin servidores ni cuentas. Usa Web Audio, MediaRecorder, IndexedDB y WAV PCM. El archivo de proyecto .ssecret conserva ambas pistas y ajustes. Grabación requiere HTTPS o localhost. Enviar WAV como archivo; los dispositivos estéreo o la compresión pueden alterar la cancelación.

Publicación: GitHub Pages desde main, raíz. Pruebas: `python tools/check_pwa.py .`, `node tests/audio.mjs`, `node tests/latest.cjs`, `python tests/browser.py` (Playwright + Chromium). Ver [PLAN-CIERRE.md](PLAN-CIERRE.md) y [PWA-GUIA.md](PWA-GUIA.md).

Cada pista se puede escuchar por separado antes de mezclar. La grabación muestra su forma de onda y duración en directo; después se muestra la onda completa. Reemplazar una pista requiere confirmación.
