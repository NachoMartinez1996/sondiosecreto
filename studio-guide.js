// Guía de consulta local. No accede al proyecto, almacenamiento, micrófono ni red.
const lessons = [
 ['Primeros pasos: tu primera grabación', `
  <p>Imaginá Resonancia como una mesa donde acomodás grabaciones sin romper el original. No necesitás saber editar audio.</p>
  <ol><li>Elegí <b>Proyecto</b> en el menú de secciones y tocá <b>Nuevo proyecto</b> y escribí un nombre.</li><li>Elegí <b>Grabación</b> en el menú y, arriba, <b>Pista de destino</b> (Pista 1) y tocá <b>Grabar</b>. Permití el micrófono cuando el dispositivo lo pida. Decí una frase.</li><li>Tocá <b>Finalizar toma</b>.</li><li>En <b>Mezcla y exportación</b>, tocá <b>Preparar mezcla</b> y reproducí el audio.</li><li>Tocá <b>Exportar WAV estéreo</b>. Tu archivo queda en Descargas.</li></ol>
  <aside class="guide-tip"><b>Ejercicio de cinco minutos:</b> grabá "Esta es mi primera grabación en Resonancia". Escuchala antes de probar funciones avanzadas.</aside>
  <p><b>Proyectos guardados</b> abre otro proyecto; <b>Guardar</b> conserva cambios localmente; <b>Eliminar proyecto</b> pide confirmación y conserva los originales en la biblioteca.</p>
  <p>En el menú de secciones cambiá entre Proyecto, Grabación, Editor, Mezcla, Biblioteca y Podcasts. El nombre del proyecto, el guardado y la pista de destino quedan arriba. Las vistas mantienen tu trabajo; si salís de una reproducción, se pausa. Si estás grabando o usando IA, el acceso de retorno te permite ir al proceso en curso.</p><p>Al pie: <b>Buscar actualización</b> comprueba versiones, <b>Compartir</b> comparte el enlace a Resonancia (no tu grabación) y <b>Preferencias</b> incluye apariencia, instalación y preparación sin conexión.</p>`],
 ['Diccionario: proyecto, pista, clip, línea temporal y onda', `
  <dl><dt>Proyecto</dt><dd>Una carpeta de trabajo: pistas, cortes, guion y portada de un episodio.</dd>
  <dt>Biblioteca</dt><dd>El cajón de todos tus archivos. Una grabación puede servir en varios proyectos.</dd>
  <dt>Original</dt><dd>El archivo tal como entró; los cambios de edición no lo modifican.</dd>
  <dt>Pista</dt><dd>Una fila de sonidos. Por ejemplo, tu voz en una fila y la lluvia en otra.</dd>
  <dt>Clip o fragmento</dt><dd>Un pedacito de un archivo colocado en una pista. Puede ser el audio completo o solo una parte.</dd>
  <dt>Línea temporal</dt><dd>Una regla en segundos: te muestra cuándo suenan los fragmentos.</dd>
  <dt>Forma de onda</dt><dd>El dibujo de montañitas del sonido: altas suelen indicar más volumen, bajas menos volumen o silencio.</dd>
  <dt>Edición no destructiva</dt><dd>Como cortar una fotocopia en lugar del original. Podés experimentar sin modificar la fuente; aun así, hacé respaldos.</dd></dl>`],
 ['Grabar e importar audios', `
  <p>Una toma es una grabación hecha de una sola vez. Elegí <b>Pista de destino</b> en la barra superior antes de empezar.</p>
  <ol><li>Tocá <b>Grabar</b>. La onda y el contador muestran la grabación en marcha.</li><li>Usá <b>Pausar</b> y <b>Continuar</b> si querés pensar o respirar sin empezar otra toma.</li><li>Tocá <b>Finalizar toma</b>. Se guarda el original en la biblioteca y, si se puede leer, se incorpora a la pista elegida.</li></ol>
  <p>Para un audio existente, elegí la pista y tocá <b>Importar grabaciones</b>. Seleccioná el archivo WAV, MP3, OGG, WebM u otro formato compatible con tu navegador.</p>
  <aside class="guide-tip"><b>Consejo:</b> grabá una prueba corta en un lugar tranquilo. Si una toma no se puede decodificar, buscá el original en la biblioteca y descargalo.</aside>`],
 ['Editor multipista: voz, ambiente, volumen y panorama', `
  <p>Las pistas pueden sonar a la vez: una con tu voz y otra con lluvia.</p>
  <figure class="guide-figure" aria-label="Ejemplo: voz del segundo cero al diez y lluvia del segundo dos al ocho">
   <div class="guide-scale"><span>0 s</span><span>6 s</span><span>12 s</span></div>
   <div class="guide-row"><span>Voz</span><div class="guide-bar"><i style="width:83.33%">Narración</i></div></div>
   <div class="guide-row"><span>Lluvia</span><div class="guide-bar"><i style="margin-left:16.67%;width:50%">Ambiente</i></div></div>
   <figcaption>Durante los segundos 2 a 8 suenan las dos.</figcaption>
  </figure>
  <ol><li>Tocá <b>+ Pista</b> y poné nombres fáciles, como Voz y Ambiente.</li><li><b>Volumen (%)</b>: 100% es la amplitud original; 50% la reduce. Probá el ambiente al 15%.</li><li><b>Panorama</b>: -1 izquierda, 0 centro, +1 derecha. Dejá tu voz en 0.</li><li><b>Silenciar</b> apaga una pista; <b>Solo</b> permite escuchar únicamente las pistas marcadas (si no están silenciadas). Revisá estas opciones antes de exportar.</li></ol>
  <p><b>Quitar pista</b> elimina la fila y sus clips del proyecto, tras confirmar, sin borrar los originales. Debe quedar al menos una pista.</p>`],
 ['Recortar y mover un fragmento: inicio, duración y fundidos', `
  <p>Tocá un clip para abrir <b>Edición del fragmento</b>.</p>
  <figure class="guide-figure" aria-label="Ejemplo: de un original de diez segundos se utiliza el intervalo de dos a siete">
   <div class="guide-scale"><span>0 s</span><span>5 s</span><span>10 s</span></div>
   <div class="guide-bar"><i style="margin-left:20%;width:50%">5 s</i></div>
   <figcaption>Inicio en el original: 2 s. Duración: 5 s.</figcaption>
  </figure>
  <dl><dt>Inicio en línea temporal (s)</dt><dd>En qué segundo del proyecto empieza a escucharse. Si ponés 10, comienza en el segundo 10.</dd>
  <dt>Inicio en el original (s)</dt><dd>Desde qué parte de la grabación tomás el sonido. Si escribís 2, salta los primeros dos segundos.</dd>
  <dt>Duración (s)</dt><dd>Cuántos segundos usás. En el ejemplo: del segundo 2 al 7.</dd>
  <dt>Volumen del clip (%)</dt><dd>Solo cambia ese fragmento, no toda la pista.</dd>
  <dt>Fundido de entrada / salida</dt><dd>Hace que el sonido empiece o termine suavemente. Probá 1 segundo en un efecto de ambiente.</dd></dl>
  <aside class="guide-tip"><b>Ejercicio:</b> grabá diez segundos y poné inicio en el original = 2, duración = 5, inicio en línea temporal = 0. Prepará mezcla y escuchá esos cinco segundos.</aside>`],
 ['Dividir, duplicar, ordenar, unir y deshacer', `
  <dl><dt>Dividir</dt><dd>En <b>Cortar en el segundo del fragmento</b>, escribí 3 para dividir un clip de 8 segundos en dos de 3 y 5.</dd>
  <dt>Duplicar</dt><dd>Crea otra aparición del clip al final de la pista.</dd>
  <dt>Mover de pista</dt><dd>Elegí la fila en <b>Mover a pista</b> y tocá <b>Mover de pista</b>. Conserva su momento en el tiempo.</dd>
  <dt>Quitar fragmento</dt><dd>Lo saca del proyecto, pero deja su original en la biblioteca.</dd>
  <dt>Escuchar original</dt><dd>Reproduce el archivo fuente completo, sin cortes.</dd>
  <dt>Ordenar clips consecutivamente</dt><dd>Coloca uno detrás de otro desde cero en la pista de Destino.</dd>
  <dt>Unir clips consecutivos</dt><dd>Crea un WAV derivado con las posiciones actuales de la pista, incluso sus huecos o superposiciones. Confirmá si querés unirlos.</dd></dl>
  <aside class="guide-tip"><b>Deshacer</b> vuelve atrás un cambio; <b>Rehacer</b> lo vuelve a aplicar. El historial tiene límite: guardá respaldos antes de grandes cambios.</aside>`],
 ['Mejora de voz: compresión, puerta de ruido, filtros y normalizar', `
  <p>Seleccioná un clip y abrí <b>Mejora y restauración</b>. Primero probá el perfil <b>Voz para podcast</b>, Entrevista, Grabación exterior, Audiolibro o Audio antiguo. <b>Sin efectos</b> desactiva el procesamiento básico; Personalizado permite ajustar manualmente.</p>
  <dl><dt>Compresión (ratio)</dt><dd>Reduce diferencias entre partes fuertes y suaves. 1 casi no comprime; 3 puede emparejar una voz. No comprime el tamaño del archivo.</dd>
  <dt>Puerta de ruido (0-1)</dt><dd>Baja sonidos muy débiles, como el zumbido entre frases. 0 la desactiva. Demasiado alta puede comerse palabras.</dd>
  <dt>Filtro pasaaltos (Hz)</dt><dd>Quita frecuencias muy graves; probá 85 Hz para una voz. 0 lo desactiva.</dd>
  <dt>Filtro pasabajos (Hz)</dt><dd>Recorta frecuencias agudas; 12.000 Hz puede reducir parte del siseo. 0 lo desactiva. Hz mide qué tan grave o agudo es un sonido.</dd>
  <dt>Normalizar volumen</dt><dd>Ajusta el pico del clip. No garantiza que todo suene igual ni evita saturación en la mezcla.</dd></dl>
  <aside class="guide-tip">Probá un perfil y escuchá la mezcla. Si perdés naturalidad, elegí Sin efectos o deshacé.</aside>`],
 ['Quitar silencios y pausas largas', `
  <ol><li>Seleccioná un fragmento; abrí <b>Detección de silencios</b> dentro de Mejora y restauración.</li><li><b>Umbral de amplitud</b>: qué tan bajito es un silencio. Probá 0,025 (0.025 en la app).</li><li><b>Duración mínima (s)</b>: probá 0,6 s; para pausas largas, 1 o 2 s.</li><li>Tocá <b>Detectar</b>. Te indica cuántos intervalos y segundos encontró; aún no cambió nada.</li><li>Tocá <b>Quitar silencios detectados</b> si estás de acuerdo. Las demás pistas no se mueven: escuchá el resultado.</li></ol>
  <aside class="guide-tip">Si cortó palabras, deshacé, bajá el umbral o aumentá la duración mínima. No elimina el ruido mientras hablás y no sabe distinguir una pausa expresiva de una indeseada.</aside>`],
 ['Restauración de voz con IA local: RNNoise', `
  <p>RNNoise intenta distinguir tu voz del ruido, sin enviar audios a Internet.</p>
  <ol><li>Elegí un clip de voz corto y abrí <b>Restauración de voz por IA local (RNNoise)</b>.</li><li>Con Wi-Fi, tocá <b>Preparar modelo local</b> (unos 4,83 MB). La etiqueta <b>Descargado y comprobado</b> indica que quedó disponible sin conexión mientras el navegador conserve los archivos.</li><li>Regulá <b>Intensidad de reducción (%)</b>. Si al 100% queda rara la voz, probá 50% o 70%.</li><li>Tocá <b>Procesar fragmento seleccionado</b> y esperá. Podés cancelar. Hasta cinco minutos por clip; si falta memoria, usá trozos más cortos.</li><li>Escuchá la vista previa. <b>Usar versión restaurada</b> crea un WAV derivado y cambia el clip; el original sigue en la biblioteca.</li></ol>
  <aside class="guide-tip">Podés deshacer. RNNoise no separa dos personas que hablan a la vez, no recupera audio perdido ni garantiza restauración profesional.</aside>`],
 ['Mezclar, escuchar y exportar: WAV, estéreo y mono', `
  <ol><li>En <b>Mezcla y exportación</b>, tocá <b>Preparar mezcla</b> y reproducí.</li><li><b>Comparar sin efectos</b> conserva cortes, posiciones y volúmenes, pero omite efectos básicos. Si ya aplicaste un WAV restaurado con RNNoise, usá Deshacer o el original para volver a la toma anterior.</li><li><b>Exportar WAV estéreo</b> crea el archivo de audio del proyecto; buscalo en Descargas.</li></ol>
  <p>WAV es un formato que conserva buena calidad y suele ocupar más espacio que MP3. Estéreo: dos canales, derecho e izquierdo. Mono: uno.</p>
  <aside class="guide-tip">Si suena demasiado fuerte, bajá volúmenes y revisá Silenciar y Solo. La mezcla admite aproximadamente 18 minutos por sus límites de memoria.</aside>`],
 ['Biblioteca sonora y diseñador de efectos: intensidad y semilla', `
  <p><b>Agregar sonidos a la biblioteca</b> incorpora archivos sin ponerlos todavía en una pista. En cada elemento podés <b>Escuchar</b>, <b>Agregar a pista</b> (al Destino elegido) o descargar el <b>Original</b>.</p>
  <ol><li>En <b>Efecto original</b>, elegí campana, pasos, trueno, puerta, ambiente natural, murmullo o transición de aire. Tocá Generar y guardar efecto.</li><li>En <b>Diseñador de efectos sonoros</b> hay lluvia, viento, fogata, agua corriente, reloj, papel, golpes en madera, interferencia, ambiente urbano y goteo.</li><li>Elegí Tipo, Duración de 0,5 a 30 s e Intensidad. La <b>Semilla</b> es un número que permite recrear el mismo sonido: dejala vacía para una variación al azar.</li><li>Tocá <b>Crear efecto y guardar</b>. Escuchalo y agregalo a una pista.</li></ol>
  <aside class="guide-tip">Probá lluvia de 10 segundos al 70%. Bajá la pista Ambiente para que no tape tu voz. Son sonidos sintetizados, no grabaciones externas ni IA por texto.</aside>`],
 ['Producción de podcasts: guion, portada y teleprompter', `
  <p>La ficha de <b>Producción de podcasts</b> organiza un episodio.</p>
  <dl><dt>Serie y Episodio</dt><dd>Nombre del programa y título o número de este episodio.</dd>
  <dt>Guion, Introducción y Despedida</dt><dd>Escribí lo que contarás, cómo saludarás y cerrarás. El texto no se transforma automáticamente en voz.</dd>
  <dt>Descripción, Créditos, Fuentes y bibliografía</dt><dd>De qué trata, quién colaboró y qué documentos consultaste.</dd>
  <dt>Transcripción</dt><dd>Lo que realmente se dijo; podés escribirlo o usar Whisper.</dd>
  <dt>Portada</dt><dd>Imagen PNG, JPEG o WebP hasta 15 MB. También podés descargarla aparte.</dd></dl>
  <ol><li>Tocá <b>Abrir teleprompter</b>: muestra introducción, guion y despedida. Ajustá la velocidad de desplazamiento.</li><li>Tocá <b>Reproducir desplazamiento</b>; podés pausarlo y volver <b>Al inicio</b>.</li><li><b>Grabar / finalizar toma</b> graba mientras leés y termina al tocarlo otra vez.</li><li><b>Exportar ficha y transcripción</b> descarga un .txt.</li></ol>`],
 ['Transcripción automática local: Whisper y subtítulos SRT', `
  <p>Whisper escucha tu mezcla y escribe lo que cree entender sin enviar el audio a Internet.</p>
  <ol><li>En Producción de podcasts, abrí <b>Transcripción automática local</b>. Si no está descargado, tocá <b>Descargar y preparar</b> y confirmá en el modal; requiere unos 65–75 MB.</li><li>El indicador al lado de la descarga distingue pendiente, parcial (archivos faltantes) y <b>Descargado · 10/10 archivos</b>. <b>Verificar caché local</b> comprueba que el modelo pueda cargarse sin conexión. Si ya está descargado no hace falta volver a bajarlo.</li><li>Elegí <b>Idioma</b> (o detectar automáticamente). En <b>Desde</b>, dejá 0 y en <b>Hasta</b>, vacío si dura hasta 10 minutos. Para piezas largas, 0 a 600, luego 600 a 900, por ejemplo.</li><li>Tocá <b>Transcribir mezcla</b>. Revisá nombres, fechas y errores. Podés cancelar.</li><li>Corregí <b>Segmentos</b> (inicio, fin y texto) o <b>Texto reconocido</b>. <b>Reunir segmentos en texto</b> reemplaza el texto libre tras confirmar.</li><li><b>Usar en ficha de podcast</b> guarda el texto revisado, con confirmación si reemplaza uno anterior. Para piezas largas, conservá y uní las partes antes de reemplazarlo.</li></ol>
  <p><b>Descargar SRT</b> crea subtítulos según los segmentos y tiempos, no según el texto libre.</p>
  <aside class="guide-tip"><b>Borrar modelo descargado</b> libera el espacio del modelo sin borrar proyectos ni audios; después necesitarás volver a prepararlo. Si no carga, probá con menos memoria ocupada o intervalos más cortos.</aside>`],
 ['Respaldo, seguridad y copias privadas en la nube', `
  <p><b>Guardado local</b> significa que tus datos están en este dispositivo, no en todos.</p>
  <ol><li>En Tu proyecto tocá <b>Guardar</b> o esperá Guardado local. Elegí <b>Exportar respaldo</b>. El .resonancia contiene originales referenciados, edición, ficha, portada e historial disponible.</li><li>Guardalo fuera de la app. Los archivos no usados en el proyecto se descargan desde <b>Original</b> en la biblioteca.</li><li>En otro dispositivo (o el mismo), <b>Importar respaldo</b> abre el archivo como proyecto independiente.</li></ol>
  <p>La <b>nube opcional</b> requiere un proyecto Firebase propio (plan Spark, Google y reglas privadas). En Configurar Firebase propio encontrás instrucciones. Usá Guardar configuración local, Preparar conexión Google e Iniciar sesión con Google.</p>
  <p>Elegí <b>Solo ficha, guion y edición</b> (hasta 1 MiB sin audios) o <b>Copia completa con originales</b> (hasta 5 MiB). Máximo 10 copias por cuenta; se suben únicamente al confirmarlas. Para recuperarlas: Restaurar como proyecto nuevo; Recuperar solo ficha y guion si faltan originales. Eliminar copia remota no borra los locales.</p>
  <aside class="guide-tip">No borres datos del navegador ni desinstales sin respaldos. La nube no es automática. Si perdés la caché, podrías necesitar volver a descargar modelos.</aside>`],
 ['Receta de un podcast y solución de problemas', `
  <ol><li>Nuevo proyecto y guion.</li><li>Grabá o importá la voz.</li><li>Cortá errores. Si hace falta, probá un perfil o RNNoise.</li><li>Agregá ambiente bajito, prepará mezcla y escuchá con auriculares.</li><li>Transcribí y corregí si querés; exportá WAV, ficha y respaldo.</li></ol>
  <dl><dt>No puedo grabar</dt><dd>Revisá permiso del micrófono y auriculares; también podés importar un archivo.</dd>
  <dt>No encuentro mi audio</dt><dd>Revisá Biblioteca sonora y Destino.</dd>
  <dt>No suena una pista</dt><dd>Comprobá Silenciar, Solo, volumen y prepará la mezcla después de editar.</dd>
  <dt>La IA tarda o falla</dt><dd>Verificá la descarga, usá Wi-Fi para prepararla y probá clips cortos. El resto del estudio sigue funcionando.</dd></dl>
  <aside class="guide-tip">No necesitás usar todos los botones. Grabar, cortar, escuchar y exportar ya es suficiente para empezar.</aside>`]
];

const dialog=document.querySelector('#studio-guide');
if(dialog){
 const topics=dialog.querySelector('#guide-topics'),search=dialog.querySelector('#guide-search'),count=dialog.querySelector('#guide-count'),close=dialog.querySelector('#guide-close'),open=document.querySelector('#guide-open');
 const normalized=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const entries=lessons.map(([title,html],i)=>{
  const detail=document.createElement('details'),summary=document.createElement('summary'),body=document.createElement('div');
  summary.textContent=(i+1)+' · '+title;body.className='guide-lesson';body.innerHTML=html;
  detail.append(summary,body);topics.append(detail);detail.open=i===0;
  return {detail,haystack:normalized(detail.textContent)};
 });
 let beforeSearch=null,opener=null;
 function filter(){
  const query=normalized(search.value.trim()),terms=query.split(/\s+/).filter(Boolean);
  if(terms.length&&!beforeSearch)beforeSearch=entries.map(e=>e.detail.open);
  let visible=0;
  for(const [i,e] of entries.entries()){
   const match=terms.every(term=>e.haystack.includes(term));e.detail.hidden=!match;
   if(match)visible++;
   if(terms.length)e.detail.open=match;
   else if(beforeSearch)e.detail.open=beforeSearch[i];
  }
  if(!terms.length)beforeSearch=null;
  count.textContent=terms.length?(visible?visible+' de '+entries.length+' capítulos encontrados.':'No encontré ese término. Probá "clip", "ruido" o "WAV".'):entries.length+' capítulos · abrí el que necesites.';
 }
 search.addEventListener('input',filter);
 open.addEventListener('click',()=>{if(dialog.open)return;opener=document.activeElement;dialog.showModal();close.focus({preventScroll:true})});
 close.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>opener?.focus({preventScroll:true}));filter();
}
