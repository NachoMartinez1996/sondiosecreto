# Resonancia · 2.0.0

Estudio de grabación, edición y producción de audio y podcasts, con Sonido secreto como laboratorio de magia acústica independiente.

[Abrir Resonancia](https://nachomartinez1996.github.io/sondiosecreto/) · [Sonido secreto](https://nachomartinez1996.github.io/sondiosecreto/sonido-secreto.html)

- Edición local con pistas y clips no destructivos: los archivos originales se guardan como recursos inmutables en IndexedDB.
- Grabación e importación, mezcla, controles de voz, biblioteca sonora, edición reversible, organización de podcasts y exportación.
- Sonido secreto conserva su almacenamiento, formato `.ssecret`, reproducción mono/estéreo, grabación y mezcla anteriores. El repositorio y la identidad de instalación no cambian.
- El navegador determina los formatos de importación y grabación admitidos. Exportación WAV PCM; perfiles de mejora DSP básica, no restauración con IA. Los archivos no se envían a ningún servicio.
- La PWA funciona tras preparar la caché. Guardá respaldos: borrar datos del navegador o usar otro dispositivo no conserva automáticamente proyectos. No hay sincronización en la nube ni suscripción obligatoria.

Pruebas: `python tools/check_pwa.py .`, `node tests/audio.mjs`, `node tests/studio-audio.mjs`, `node tests/studio-store.mjs`, `node tests/latest.cjs`, `python tests/browser.py` (Playwright + Chromium). Ver [PLAN-CIERRE.md](PLAN-CIERRE.md).
