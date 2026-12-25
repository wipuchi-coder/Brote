# Brote · convierte tus reels guardados en un plan de estudio

¿Te envías enlaces a WhatsApp para verlos después y terminan olvidados? Brote organiza esos reels por tema y te propone tres actividades al día. Puedes cambiar la meta, escribir lo que aprendiste y revisar tu progreso semanal.

**Proyecto para Windows · distribución del instalador en pausa** · [Historial de desarrollo](CHANGELOG.md) · [Privacidad](docs/PRIVACIDAD.md) · [Pruebas de rendimiento](docs/FASE_221.md)

Proyecto de Holger Andrés Meneses Jaramillo (wipuchi-coder), desarrollado con [asistencia de Codex](AI_DISCLOSURE.md). La clasificación usa reglas locales, sin modelos de IA ni análisis del vídeo.

## Licencia y distribución

Copyright (c) 2026 Holger Andrés Meneses Jaramillo. El material propio de Brote se ofrece bajo [Apache License 2.0](LICENSE). Conserva los [avisos de atribución](NOTICE) y las licencias de terceros. Consulta el [registro de autoría](docs/AUTORIA.md).

[Code signing policy](docs/SIGNPATH.md) · [Seguridad](SECURITY.md) · [Privacidad](docs/PRIVACIDAD.md). La distribución del instalador está en revisión. La firma local del manifiesto no acredita la identidad del editor ante Windows. Brote aún no cuenta con firma de SignPath Foundation.

## [Probar la demo web sin instalar nada](https://wipuchi-coder.github.io/Brote/)

Pulsa **Probar con ejemplos** o importa enlaces. Guarda notas, cambia categorías y marca actividades completadas. La demo usa un plan diario simplificado y guarda los datos sin cifrado propio en este navegador. Usa datos ficticios. Puedes borrar la biblioteca con **Restablecer demo**. La conexión opcional con WhatsApp y la revisión avanzada requieren Brote en Windows.

## Fase 1 completada · una sesión de estudio más clara

Brote detecta el tema del sistema al abrirse por primera vez. El modo claro combina índigo pizarra suave con el verde botánico del logo. Si eliges el modo oscuro o vuelves al claro, [theme.js](public/theme.js) guarda tu preferencia en el navegador.

- Ajusta la **Meta diaria** con **− / +** y consulta el tiempo estimado. La navegación queda centrada y los controles ocupan menos espacio.
- En **Biblioteca**, los títulos ocupan hasta dos líneas. La casilla de selección sirve para trabajar en lote y el botón de completado registra tu avance.
- En Windows, los puntos de color distinguen los **Temas guardados**. La planta de la cabecera crece con la sesión de **Hoy** en cuatro etapas (0 %, 1–49 %, 50–99 % y 100 %).

El [logo animado](public/brote.svg) mueve las hojas a destiempo en ciclos de 4 segundos. El movimiento se acentúa al pasar el cursor y se desactiva si el sistema solicita reducirlo. La demo web muestra el logo animado sin las etapas de crecimiento.

El cierre pasó **285 de 285 pruebas automatizadas**. Consulta los [cambios de la fase](CHANGELOG.md) y los [próximos pasos](ROADMAP.md).

## Inicio rápido en Windows / Quick Start

Necesitas [Node.js 24 o superior](https://nodejs.org/) con npm y conexión a Internet para la primera instalación.

1. Descarga el ZIP de [Brote](https://github.com/wipuchi-coder/Brote) y extráelo, o clona el repositorio.
2. Haz doble clic en **iniciar-brote.bat**. Las dependencias se instalan automáticamente en el primer inicio. Mantén abierta la consola y pulsa Enter para generar el código temporal.
3. Introduce el código en el navegador y empieza a organizar enlaces. Puedes pegarlos, importar un TXT o vincular WhatsApp opcionalmente.

La ejecución desde código fuente es el canal oficial recomendado y auditable mientras avanza el proceso de firma digital pública de instaladores.

## Estudio con clasificación automática

Abre **Estudiar Brote.cmd** para entrar en Hoy con tu biblioteca de BrotePreview31. El código aparece en la consola. Al iniciar se aplican las sugerencias altas y medias del lote guardado a vídeos pendientes sin marca manual. Se omiten los rechazos. Las correcciones del lote tienen prioridad sobre las propuestas y se guardan como manuales. Las categorías existentes se conservan.

**Biblioteca** muestra 24 vídeos por página. Puedes elegir 12 o 48, buscar por título, URL o nota y filtrar por categoría y estado. La vista automática contrae las tarjetas al superar 100 vídeos. Abre una fila para editarla. La preferencia de vista se guarda en el navegador.

**Seleccionar página** marca solo los resultados visibles. La selección se conserva al cambiar de página o filtro. Revisa el total antes de asignar una categoría existente o crearla para el lote. Usa **Deseleccionar** para limpiar todas las páginas.

En **Hoy → Priorizar hoy** marca uno o varios temas y pulsa **Aplicar**. Si faltan pendientes de esos temas, el plan se completa con otros. Para quitar la prioridad elige **Todas las categorías** y aplica. La meta y los completados se mantienen.

Para corregir un tema en Hoy o Biblioteca, pulsa su etiqueta y elige otro. Se guarda al instante. El centro de validación queda como herramienta opcional de evaluación. Las valoraciones posteriores no sobrescriben las categorías aplicadas.

## Centro de validación de recomendaciones · 0.3.5.4

En Windows con Node.js 24 y las dependencias del proyecto, abre **Validar recomendaciones.cmd**. Es un panel privado independiente para la biblioteca de BrotePreview31. Puedes aceptar, corregir o rechazar propuestas sin cambiar las categorías de los vídeos. La primera captura requiere tu autorización. Para probarlo con 60 sugerencias ficticias, ejecuta `node desktop/validate.mjs --prueba --abrir`. Consulta la [guía de validación](docs/PLAN_0354.md).

## Prueba Brote sin vincular WhatsApp

Desde una copia limpia del proyecto, con Node.js 24 y npm en Windows, abre PowerShell en la carpeta del repositorio.

```powershell
npm.cmd ci --ignore-scripts --no-audit --no-fund
node server.js --prueba
```

Abre [la prueba local](http://127.0.0.1:3782/), pulsa Enter en la consola, introduce el código en el navegador y pulsa **Probar con ejemplos** y explora **Hoy**, **Biblioteca** y **Clasificar**. Este modo usa memoria, desactiva WhatsApp y pierde los cambios al terminar el proceso con Ctrl+C. La instalación de dependencias requiere acceso al registro de npm.

| Modalidad | Cómo añadir enlaces | Qué debes tener en cuenta |
|---|---|---|
| **Brote local** · predeterminada | Pega enlaces o importa el TXT del chat personal | La biblioteca se guarda en el PC. El TXT incluye todos los remitentes del archivo. |
| **Brote conectado** · opcional | Activa la captura de nuevos mensajes del chat contigo mismo | Baileys es extraoficial. El vínculo abarca la cuenta y puede guardar claves e identificadores de otras conversaciones. |

**Antes de usar datos reales**, ten en cuenta que quien tenga acceso a tu consola puede desbloquear el panel. La protección DPAPI sigue en pruebas aisladas. No compartas el QR ni la carpeta `%LOCALAPPDATA%\BroteLocal`.

## Documentación del proyecto

Si ya tienes una biblioteca local, ejecuta `npm.cmd run simular` en Windows para ver las sugerencias agregadas del [clasificador experimental](docs/FASE_12.md). El centro usa ese motor y las importaciones mantienen las reglas anteriores.

- [Origen](docs/ORIGEN_DEL_PROYECTO.md) · [Autoría](docs/AUTORIA.md) · [Uso de IA](AI_DISCLOSURE.md) · [Preparación para la DNDA](docs/REGISTRO_DNDA.md)
- [Fase 0 y verificación](docs/FASE_0.md) · [Historial](CHANGELOG.md) · [Hoja de ruta](ROADMAP.md)
- [Arquitectura](docs/ARQUITECTURA.md) · [Decisiones](docs/DECISIONES_TECNICAS.md) · [Plan original](docs/plan.md)
- [Privacidad](docs/PRIVACIDAD.md) · [Seguridad](SECURITY.md) · [Colaboración](CONTRIBUTING.md) · [Apache 2.0](LICENSE) · [Atribuciones](NOTICE)

## Preferencias por creador

Abre **Biblioteca → Notas y categoría** o **Editar nota** y elige una categoría concreta. Si Brote reconoce al creador, puedes elegir entre dos acciones.

- **Guardar solo para futuros enlaces** guarda la regla y descarta los cambios del formulario. El enlace actual queda intacto.
- Marca **Recordar esta categoría para enlaces nuevos** y pulsa **Guardar cambios** para editar también el enlace actual. Si dejas la casilla vacía, solo editas ese enlace.

La cuenta incluida en la URL tiene prioridad. Cuando falta, puedes guardar una regla por nombre inferido de la vista previa. Dos cuentas pueden compartir nombre. Las reglas de nombre solo funcionan en enlaces sin cuenta y no se mezclan con reglas por usuario. Sin identidad reconocible se mantienen las reglas de texto.

La preferencia prevalece sobre las palabras y etiquetas del nuevo enlace. Su categoría queda fijada como manual y puedes corregirla. Los duplicados y los registros anteriores conservan su categoría. En **Ajustes → Preferencias por creador** puedes dejar de recordar una regla. Para cambiarla, guarda otra categoría desde un enlace del mismo creador.

## Centro de clasificación

Para evaluar un lote ya aplicado, entra en **Clasificar → Evaluar recomendaciones anteriores**. Revisa el reel y elige **Acertada**, **Incorrecta** o **Tengo dudas**. Cada clic guarda la valoración en SQLite. Puedes cambiarla, quitarla o continuar más tarde. Usa **Ir a la próxima sin revisar** para retomar la revisión. Las valoraciones no cambian las categorías. Consulta la [guía de métricas](docs/FASE_15.md).

Abre **Clasificar** para revisar el tema, las palabras y la puntuación. Ninguna recomendación viene marcada. Selecciona enlaces individuales o filtra por tema y usa **Seleccionar visibles**. Las selecciones se mantienen al cambiar de filtro. **Limpiar selección** desmarca todos los temas.

**Revisar selección** muestra el lote completo. **Cancelar** conserva las casillas y cerrar descarta la selección. Solo **Confirmar y aplicar** guarda las categorías como manuales. Si la lista ha cambiado, vuelve a abrir el centro.

En **Clasificar → Deshacer último lote**, confirma para devolver esos enlaces a Por clasificar. Solo se conserva el lote más reciente, incluso al reiniciar. Si cambiaste después una categoría del lote, Brote bloquea la reversión completa para proteger esa corrección. No cambia notas ni progreso.

## Usa la biblioteca persistente en Windows

1. Haz doble clic en **Iniciar Brote.cmd**. Si el navegador no se abre, entra en [Brote](http://127.0.0.1:3781/). Mantén la consola abierta, pulsa Enter en ella e introduce el código de ocho dígitos en el navegador. Dura dos minutos. Usa **Bloquear** antes de alejarte. El bloqueo pausa WhatsApp y se activa tras 20 minutos sin interacción o al cumplir ocho horas. [Guía de acceso](docs/FASE_23.md).
2. Pulsa **Probar con ejemplos** para ensayar. La demostración usa enlaces ficticios, oculta el acceso a Instagram y se reinicia al cerrar el programa. Vuelve con **Volver a mi biblioteca** antes de añadir datos personales.
3. Para cargar los enlaces antiguos, exporta **solo el chat contigo mismo** desde WhatsApp sin archivos multimedia. En Android, busca **⋮ → Más → Exportar chat** dentro de esa conversación. Si el resultado es un ZIP, extrae el TXT. En el panel elige **Añadir vídeos**, elige **Archivo TXT** y pulsa **Vista previa**. Revisa la selección antes de confirmar. También puedes pegar enlaces, uno por línea.
4. En **Hoy**, abre el reel, prueba la actividad sugerida, escribe una idea en **Notas y categoría** y marca el círculo cuando termines. Puedes desmarcarlo el mismo día.
5. Abre **Biblioteca** para buscar por título, nota o tema y filtrar los pendientes.

En **Biblioteca → Metadatos** puedes consultar el posible creador, la cuenta de la ruta y las etiquetas disponibles. La importación normaliza el dominio, las barras, las rutas de reels y el código sin cambiar sus mayúsculas. Elimina parámetros y fragmentos. No sigue redirecciones. La importación manual omite los vídeos existentes y conserva sus notas, categorías y progreso.

### Copia de seguridad y restauración JSON

En **Biblioteca → Copia de seguridad** guarda los cambios de tus tarjetas antes de descargar. Guarda el archivo en una ubicación privada. Es un JSON legible con enlaces, notas, categorías, palabras clave, fechas, meta, prioridades y progreso. Puede contener cuentas de creadores, etiquetas, tareas y evaluaciones de Windows. No incluye las credenciales de WhatsApp, la sesión del panel, los vídeos multimedia ni los ajustes visuales del navegador. Evita escribir secretos en notas o títulos.

1. Selecciona una copia de Brote de hasta 32 MB. Comprueba la fecha, los recuentos y los conflictos. SHA-256 detecta cambios accidentales, pero cualquiera que edite el archivo también podría recalcular la huella. Usa solo archivos de confianza.
2. **Combinar** mantiene los datos del destino, incluidas meta, prioridades y evaluaciones. Añade vídeos nuevos y categorías. Los duplicados no sobrescriben tus notas. Si los nombres de categoría coinciden, prevalecen las palabras clave locales.
3. **Reemplazar biblioteca** es la opción para trasladar la biblioteca completa, también entre Web y Windows. Descarga el respaldo previo, vuelve a seleccionarlo para verificarlo y confirma. Si cambió la biblioteca durante la revisión, vuelve a abrir la vista previa.

La demo depende de la cuota del navegador. En Windows el modo temporal sigue siendo temporal tras restaurar. Al abrir Hoy se completa el plan según las reglas de cada versión. Para recuperar la biblioteca anterior, restaura el archivo Brote-previo con la opción Reemplazar.

### Importar vídeos en Web y Windows

Abre **Importar vídeos** en la demo o **Añadir vídeos** en Windows. Pega enlaces con un título por línea o selecciona un archivo descomprimido. También puedes arrastrarlo al diálogo.

- **TXT** extrae únicamente enlaces.
- **Marcadores** lee archivos HTML o HTM exportados por el navegador. Activa **Usar carpetas como categorías** para proponer el nombre de la carpeta inmediata.
- **Instagram** admite JSON de guardados con enlaces en `string_map_data` o `string_list_data` y HTML de publicaciones guardadas, por ejemplo `saved_posts.html`. Selecciona solo ese archivo. Las variantes sin enlaces compatibles no se importan.

En **Vista previa** filtra, desmarca o asigna categorías. El lote afecta a todos los seleccionados, incluso fuera del filtro. Una elección individual tiene prioridad. Al cancelar se descartan las categorías propuestas. Al confirmar se vuelven a comprobar los duplicados. El espacio de la demo depende de la cuota del navegador.

El archivo se procesa en el navegador. La importación manual incluye enlaces de **todos los remitentes** del TXT seleccionado. Revisa que sea el chat correcto. Brote admite hasta 32 MB de texto, 30.000 enlaces por lote y 12 MB de datos extraídos por solicitud. Divide archivos más grandes. Las variantes de un mismo código se combinan. Los enlaces de tipo /share/reel/ tienen su propio identificador y podrían duplicar un enlace directo.

## Brote conectado · captura opcional

Cada arranque usa **Brote local** con TXT y pegado manual, sin abrir credenciales. Activa la conexión en cada ejecución si quieres usarla. Puede reutilizar una sesión guardada.

1. Lee el aviso en **Conectar WhatsApp** y pulsa **Activar recepción de enlaces** si aceptas usar un cliente no oficial.
2. En el móvil, abre **WhatsApp → Dispositivos vinculados → Vincular un dispositivo** y escanea el QR del panel. Mantén el QR privado.
3. Cuando diga **Conectado**, envíate un enlace real en el **chat contigo mismo**. Envíalo como texto. Al recibirlo se habilita **Buscar enlaces anteriores**, con confirmación para cada lote de hasta 50 mensajes. El panel visible comprueba los cambios cada 15 segundos. Si el plan ya está lleno, revisa **Biblioteca**.
4. Para detener la lectura usa **WhatsApp → Pausar conexión** en Brote. Para revocar el acceso, desvincula el dispositivo en el móvil. Cerrar el navegador no detiene el programa. Puedes cerrarlo con Ctrl+C en la consola.

[Baileys](https://github.com/WhiskeySockets/Baileys#disclaimer) es una integración extraoficial. Puede perder compatibilidad o implicar restricciones de cuenta. Un dispositivo vinculado recibe datos de la cuenta, incluidos mensajes de otras conversaciones. El filtro se aplica en el PC antes de añadir enlaces a la biblioteca. El conector exige mensajes propios con destino al chat personal. No envía mensajes de estudio ni responde a terceros. La sincronización general está desactivada. El historial bajo demanda es experimental. Usa el TXT para recuperar mensajes anteriores o perdidos durante desconexiones. No lee la sección Guardados de Instagram.

## Cómo se organiza el día

- Brote usa la fecha local de Windows. Genera el plan al arrancar y lo comprueba cada 30 segundos. Con el PC apagado, el plan se calcula al volver a abrir el programa. Cada inicio requiere activar WhatsApp manualmente si quieres conectarlo.
- La meta inicial es de tres reels. Los cinco minutos por tarea son una estimación para ver y practicar. Elige entre uno y diez en **Ajustes**. Aumentar la meta añade pendientes si los hay. Reducirla conserva las tareas ya seleccionadas.
- Se alternan temas y se priorizan enlaces que aún no han aparecido. Los pendientes anteriores vuelven a participar en la selección. Los completados salen de la rotación.
- En **Ajustes**, elige una hora para el aviso diario y permite las notificaciones si quieres recibirlo. Funciona mientras el programa y la pestaña estén abiertos, con el panel desbloqueado y tareas pendientes. La suspensión del PC o de la pestaña puede retrasarlo. Borra la hora para desactivarlo.
- Si quieres abrir Brote al iniciar sesión en Windows, puedes colocar un acceso directo de **Iniciar Brote.cmd** en la carpeta que se abre con Win+R y `shell:startup`. El prototipo no configura el inicio automático de Windows.

## Clasificación sin IA

Al pegar manualmente, Brote compara tus palabras y etiquetas con las reglas de **Ajustes**. Las etiquetas tienen prioridad. Puedes añadir una línea como `Música = guitarra, piano, acordes`. Al guardar, el programa recalcula las categorías automáticas. Las asignadas a mano se conservan.

Un enlace sin texto puede aparecer como **Por clasificar**. También se incluirá en tu plan. Puedes titularlo y elegir su tema tras verlo. Para mejorar un enlace sin contexto, también puedes reenviártelo con una etiqueta. Brote no descarga ni analiza audio o vídeo y no consulta modelos de IA. El navegador accede a Instagram cuando eliges **Ver reel**.

## Privacidad y pruebas

Para el instalador privado consulta la [guía específica](desktop/LEEME.md). En el arranque tradicional la biblioteca SQLite y la sesión se almacenan en `%LOCALAPPDATA%\BroteLocal` en Windows, por separado del proyecto. El programa guarda enlaces, hasta 240 caracteres de texto por entrada, categorías, notas y progreso. No cifra esos archivos por separado. Protege tu sesión de Windows y no compartas esa carpeta. El panel solo escucha en la interfaz local. Está pensado para un equipo personal de confianza. El código protege el panel y deja el acceso directo a los archivos bajo los permisos de Windows.

Consulta la [auditoría local de distribución 0.3.8](docs/AUDITORIA_038.md). Se probó en Node.js 24.24.0. Para reinstalar desde el archivo de bloqueo usa `npm.cmd ci --ignore-scripts`. Ejecuta `npm.cmd test` para validar con datos ficticios. El modo `node server.js --prueba` usa el puerto 3782, una base en memoria y la conexión a WhatsApp desactivada.
