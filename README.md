# Resonancia · 2.1.5

Estudio de grabación, edición y producción local de audio y podcasts, con Sonido secreto como laboratorio de magia acústica independiente.

[Abrir Resonancia](https://nachomartinez1996.github.io/sondiosecreto/) · [Sonido secreto](https://nachomartinez1996.github.io/sondiosecreto/sonido-secreto.html)

- Estudio con seis vistas de trabajo (Proyecto, Grabación, Editor, Mezcla, Biblioteca y Podcasts), menú en móvil, navegación en escritorio y contexto persistente. La reproducción se pausa al salir de su vista; grabación y tareas locales conservan un acceso de retorno.
- Guía de uso integrada en el encabezado del estudio: 15 capítulos, ejemplos, diccionario y búsqueda de palabras; disponible offline y sin abandonar la edición.
- Edición local multipista no destructiva: los originales se guardan como recursos inmutables en IndexedDB. Grabación, mezcla, efectos DSP, biblioteca, guion, transcripción editable, respaldo y exportación WAV.
- Restauración de voz neuronal opcional [RNNoise](RNNOISE.md), descarga explícita de 4,83 MB. Compará antes de aplicar; se crea un WAV derivado, reversible con Deshacer. No recupera información perdida ni garantiza restauración profesional.
- [Whisper tiny multilingüe](TRANSCRIPCION.md) transcribe la mezcla o intervalos de hasta 10 minutos localmente tras preparar el modelo (aprox. 65–75 MB); revisá resultados, exportá SRT o incorporá a la ficha previa confirmación. 
- Diseñador de diez efectos sonoros procedurales adicionales, configurable y reproducible; no es un generador de audio por texto.
- [Copias privadas selectivas](CLOUD-SETUP.md) con Google Auth y Firebase Realtime Database: requieren un proyecto Spark dedicado configurado por el usuario; no hay configuración de producción incluida. Máximo 10 copias de hasta 1 MiB metadatos o 5 MiB completas. Ningún audio se envía automáticamente y no se requiere Firebase Storage. 
- Sonido secreto conserva su almacenamiento, formato `.ssecret`, mono/estéreo, grabación y mezcla anteriores. La URL y la identidad de instalación no cambian.
- Los modelos se descargan solamente bajo petición; disponibilidad offline sujeta a que el navegador conserve sus cachés. La nube requiere conexión. El resto de las funciones siguen locales sin suscripciones. Conviene guardar copias locales.

Pruebas: `python tools/check_pwa.py .`, `node tests/audio.mjs`, `node tests/studio-audio.mjs`, `node tests/studio-store.mjs`, `node tests/studio-restore.mjs`, `node tests/studio-asr.mjs`, `node tests/studio-cloud.mjs`, `node tests/latest.cjs`, `python tests/browser.py` (Chromium). Pruebas reales con descarga inicial: `python tests/restore-browser.py` y `python tests/asr-browser.py` (voz sintética de referencia licenciada).

- En Proyecto → Recuperación, las ediciones pendientes y el punto anterior guardado se pueden abrir como proyecto nuevo; los originales no se reemplazan. Si una toma se interrumpe, se pueden descargar los fragmentos ya confirmados o guardar una copia en la biblioteca; no se garantiza que sean reproducibles ni que incluyan los últimos segundos. La copia completa local incluye el proyecto activo y toda la biblioteca (no todos los demás proyectos). Los respaldos v2 verifican SHA-256 de metadatos y archivos, y los v1 siguen siendo importables sin esa verificación. Sonido secreto mantiene su archivo separado y permite descargar la versión anterior del borrador. Ningún respaldo se considera descargado únicamente por preparar el archivo. El navegador puede eliminar datos locales: conservá copias externas.
