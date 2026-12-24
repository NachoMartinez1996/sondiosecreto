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
