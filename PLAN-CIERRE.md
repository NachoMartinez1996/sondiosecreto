# Hoja de ruta — Sonido secreto
## 14/12/2026 · 1.0.0
- Implementación inicial con módulos de PWA-Standards v1.0.2, mezcla exacta, WAV, micrófono, música original, ejemplo, temas, QR, contacto, actualización voluntaria, borrador IndexedDB y respaldo binario validado.
- No se necesita Firebase ni inicio de sesión: datos locales, sin transferencia automática. Contacto: solo canal de correo público existente, si configurado; confirmar si se desean WhatsApp y Telegram en esta aplicación.
- Pruebas incluidas; verificar resultado de Actions antes de certificar. Pendiente probar captura real, instalación Android/iOS, actualización directa y salto de versiones en navegador, compatibilidad WhatsApp y recuperación tras fallos de almacenamiento.
- Nombre visible Sonido secreto; repositorio conserva la grafía sondiosecreto.
- Futuro: mejora de inteligibilidad, alineación temporal, escucha individual y exportación de formatos adicionales con advertencia de cancelación.

## 14/12/2026 · 1.0.2
- Forma de onda en directo (sin realimentación al parlante), contador de tiempo, onda completa y reproductor independiente de cada pista, incluidas las restauradas offline. Confirmación antes de sustituir una pista; errores conservan la anterior.
- Pruebas de navegador ampliadas para captura con micrófono virtual, previsualización, eliminación y recuperación. Pendiente verificar micrófono físico Android/iOS.

## 24/12/2026 · 1.0.3
- Migración al pie fijo de PWA-Standards 1.6: versión, compartir y búsqueda manual; preferencias, instalación, contacto y diagnóstico sin conexión en un diálogo independiente. Se reutilizan los controles anteriores y se reserva la altura real del pie.
- Pruebas: revisión de estructura y versión; verificar CI y comprobación visual en navegador antes de certificar. No modificado el almacenamiento ni el motor.

## 25/12/2026 · Resonancia 2.0.0
- El estudio es la entrada principal; Sonido secreto conserva su pantalla, cálculos, recursos, borrador y formato de respaldo en una ruta propia. Se mantiene el ID del manifest, la URL y la clave de caché del repositorio.
- Arquitectura separada: motor DSP determinista, almacenamiento IndexedDB de originales y proyectos, editor multipista, podcast y biblioteca. No se envían audios a servidores. Los efectos son síntesis procedural original; se pueden incorporar archivos propios.
- Se conserva la edición no destructiva, exportación WAV PCM estéreo e historial reversible (hasta 50 cambios en sesión y hasta 20 por sentido, dentro de un presupuesto de 1 MB, al reabrir). La biblioteca también alimenta directamente cualquiera de las dos pistas de Sonido secreto. El respaldo binario versionado incluye los originales referenciados, metadatos y portada sin sustituir proyectos existentes.
- Los perfiles de voz aplican filtros, compresión, puerta de ruido y normalización básicos. No equivalen al aislamiento de voces por IA; ninguna transcripción automática se promete en esta etapa.
- Pendientes: pruebas con micrófonos físicos/Android/iOS y proyectos largos, compresión avanzada/restauración espectral, formatos de salida adicionales, transcripción automática local y sincronización selectiva opcional. El almacenamiento y la memoria dependen del dispositivo.

## 2.0.1
- Si el navegador graba pero no logra decodificar una toma, conserva el archivo original en la biblioteca; ante error de almacenamiento prepara su descarga. Guarda cambios pendientes también al ocultar la página.

## 2.1.0
- Restauración RNNoise local con comparación y original inmutable; transcripción Whisper tiny con descarga optativa, trabajador independiente, intervalos y SRT; síntesis parametrizable de efectos no musicales; respaldo Firebase selectivo sin subidas automáticas, configuración propia y reglas privadas incluidas. Consultar RNNOISE.md, TRANSCRIPCION.md y CLOUD-SETUP.md. Pruebas en dispositivos físicos y configuración Firebase real pendientes; ningún proveedor obligatorio.

## 2.1.5 — Recuperación local
- Borradores de texto y edición registrados al modificar, punto anterior guardado transaccionalmente, copia recuperada con identidad nueva y detección de escrituras concurrentes. Exportación disponible aun con fallo de guardado de metadatos.
- Fragmentos de tomas guardados localmente durante grabación; finalización elimina únicamente sus fragmentos tras guardar el original en la misma transacción. Los fragmentos interrumpidos pueden ser incompletos.
- Respaldo v2 con SHA-256, compatibilidad de lectura v1, exportación de biblioteca con originales no asignados, estado persistencia y fecha de preparación (no descarga confirmada). Sonido secreto conserva su formato y respaldo anterior separado. Sin cambios de Firebase.
