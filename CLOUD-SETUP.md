# Resonancia: copias privadas opcionales

**Estado:** no existe todavía una configuración Firebase verificada y exclusiva de Resonancia. El estudio funciona sin cuenta; no envía audio ni otros datos automáticamente. Esta integración se habilita solo al configurar un proyecto propio. Los archivos de la biblioteca y el respaldo local descargable siguen siendo la opción recomendada para audio grande.

## Preparación del proyecto

1. En [Firebase Console](https://console.firebase.google.com/), creá un proyecto dedicado a Resonancia, usando el plan Spark (sin vincular facturación). No se reutiliza la configuración ni las reglas de otras aplicaciones.
2. Registrá una app web, sin necesidad de Analytics. Copiá únicamente el objeto público de configuración web (JSON con comillas dobles; no incluyas código JS, comentarios o claves privadas).
3. En **Authentication > Sign-in method**, habilitá Google. En dominios autorizados, agregá `nachomartinez1996.github.io`. No habilites proveedores que no necesites.
4. Creá una Realtime Database en modo bloqueado. En su pestaña **Reglas**, revisá y publicá íntegramente [studio-cloud.rules.json](studio-cloud.rules.json) **solo en la base exclusiva de Resonancia**. No uses modo de prueba ni reglas públicas. Las reglas niegan lecturas y escrituras por defecto, y restringen cada UID y cada una de las diez ranuras permitidas. Las copias existentes no se sobrescriben; se pueden eliminar individualmente.
5. Volvé a configuración de la app web y copiá su `databaseURL` junto al resto de los campos. Debe ser el proyecto propio con dominio `<projectId>.firebaseapp.com` y una URL estándar de la base. En Resonancia, abrí **Copias privadas en la nube**, guardá la configuración local y pulsá **Preparar conexión Google** y luego **Iniciar sesión con Google** (dos acciones separadas para evitar bloqueos de ventanas). Esta configuración es pública de cliente (no una cuenta de servicio); no compartas secretos. Cada sesión requiere acción explícita.

Fuentes oficiales: [Configuración web](https://firebase.google.com/docs/web/setup), [Google Sign-In](https://firebase.google.com/docs/auth/web/google-signin), [Autenticación REST](https://firebase.google.com/docs/database/rest/auth), [Reglas](https://firebase.google.com/docs/database/security/index), [cuotas de RTDB](https://firebase.google.com/docs/database/usage/limits) y [planes](https://firebase.google.com/pricing).

## Qué se guarda y qué no

- Solo al pulsar Guardar y confirmar se transmite una copia del proyecto abierto. Metadatos (hasta 1 MiB UTF-8) incluyen texto del guion, fuentes, descripción, créditos, transcripción, nombres, edición e historial, pero **no incluyen audio ni portada**. Al restaurar metadatos completos, deben existir todos los originales referenciados localmente. La acción separada **Recuperar solo ficha y guion** crea una ficha independiente sin pistas, portada ni historial de edición, útil en otro dispositivo.
- Copia completa (hasta 5 MiB binarios antes de base64) incluye originales referenciados, portada e historial. No sube toda la biblioteca. La restauración crea un proyecto y recursos independientes, sin alterar los existentes.
- Cada cuenta tiene diez ranuras remotas, limitadas por reglas hasta 6.990.508 caracteres base64 cada una (unos 67 MiB en total más metadatos). La UI aplica límites más estrictos por tipo. No es un límite de facturación: otros usuarios del mismo proyecto también consumen la cuota global del servicio. No se requiere Firebase Storage. Para archivos grandes, usá respaldo local.
- La lista remota lee solo el índice, no todos los audios. Una subida escribe índice y contenido de forma atómica y luego vuelve a leer y comprobar SHA-256. Una restauración comprueba longitud y hash. No es cifrado de extremo a extremo: el proveedor aloja los datos. Solo usá esta copia si querés enviar esos materiales a tu propio Firebase.
- La API REST usa token temporal de Firebase y no pone escrituras en una cola offline. Si la conexión falla, actualizá la lista antes de volver a enviar; una operación interrumpida puede haber llegado al servidor. No hay reintentos automáticos.
- Cerrar sesión no borra archivos locales; quitar la configuración no borra copias remotas. Eliminar una copia remota no borra originales locales.
- Google Auth y las copias requieren internet y permiso para abrir la ventana de inicio de sesión. El resto de la PWA sigue sin conexión.

## Pruebas

`node tests/studio-cloud.mjs` no requiere dependencias, prueba el cliente REST contra backend simulado, los límites, verificación de integridad y restauración de metadatos. No constata reglas reales ni login: antes de usar información personal, en Firebase Emulator/Rules Playground probá con dos cuentas que Alice no puede leer o escribir nada de Bob, que anónimo y ranuras fuera de 0–9 son rechazados y que no se permite sobrescribir una ranura. Publicá las reglas únicamente cuando verificaste esos casos. Comprobá inicio de sesión, creación, lectura, descarga y borrado con un archivo de prueba propio antes de subir una grabación importante.

Para ejecutar pruebas de reglas reales sin credenciales ni proyecto de producción, en un entorno de desarrollo con Java y Node instalados:

```sh
npm install --no-save --no-package-lock firebase@12.11.0 @firebase/rules-unit-testing firebase-tools
npx firebase emulators:exec --only database --project demo-resonancia --config firebase-resonancia-emulator.json 'node tests/studio-cloud-rules.mjs'
```

El script está fijado a 127.0.0.1:9000 y al proyecto sintético demo-resonancia. No ejecutar `firebase deploy`. Las reglas del emulador prueban autenticación, separación de UID, límite de ranuras y bytes, creación/eliminación atómica y rechazo de sobrescrituras.
