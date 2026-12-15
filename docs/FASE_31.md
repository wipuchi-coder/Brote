# Fase 3.1 · Vista previa privada de Windows 0.3.1

## Entrega

Ejecutar `powershell.exe -NoProfile -File desktop/build.ps1` desde la raíz con Node 24.19.0 en Windows x64. La última línea indica el directorio con el instalador, el ZIP y la carpeta portable. Ejecutar `powershell.exe -NoProfile -File desktop/check.ps1 -Folder RUTA` para comprobar el paquete en un directorio nuevo. El proceso usa el bloqueo npm sin ejecutar scripts de instalación e incluye la licencia de Node. La distribución contiene los módulos JavaScript del producto. Mantener privada hasta revisar distribución, licencias y permisos.

El instalador pide confirmación antes de extraer en %LOCALAPPDATA%\Programs\Brote-0.3.1 y abre el explorador con Brote.exe seleccionado. No reemplaza instalaciones anteriores. Para retirar el programa, cerrar el lanzador y retirar únicamente la carpeta de esa versión. La biblioteca opcional de BrotePreview31 se conserva aparte. No se instala sobre la demo pública ni sobre BroteLocal.

## Uso y privacidad

Consultar [guía del usuario](../desktop/LEEME.md). El lanzador inicia Node sin consola y solicita un código por una tubería. El navegador accede al servidor en 127.0.0.1, puerto 3783. La biblioteca es temporal por defecto. La opción de guardar usa SQLite sin cifrado propio. Los avisos pueden permanecer en el almacenamiento del navegador. El cierre de la ventana del lanzador detiene el servidor. El bloqueo del panel pausa WhatsApp.

El conector del paquete utiliza claves de sesión en memoria. El arranque tradicional del proyecto conserva su comportamiento anterior. No se modifica el perfil anterior. La conexión es opcional, no oficial y no está validada con cuentas reales. La desvinculación se gestiona en el móvil.

## Casos verificados

- Clasificación local por texto, etiquetas y reglas. Instagram, YouTube y Shorts, TikTok con rutas directas y algunas cortas, Facebook con reel o watch y Vimeo numérico. No se descarga el vídeo. Se normalizan identificadores sin resolver redirecciones. Un enlace corto y uno directo pueden guardarse por separado.
- Meta de 1 a 10 mediante la acción dedicada. Al reducir se retiran del plan los pendientes excedentes, conservando la biblioteca y las tareas ya completadas.
- Instalación en directorio temporal y rechazo de reemplazo. Comprobación local de archivos extraídos por SHA-256. Apertura y cierre del formulario de lanzamiento. Comprobación de interfaz en Edge con entrada manual de cinco plataformas, meta, progreso, ventana de WhatsApp sin vinculación, reinicio con persistencia y modo temporal. Vista de escritorio y 375 píxeles.
- Pruebas del conector con dobles y mensajes ficticios. Sin exposición de QR ni acceso a la biblioteca anterior.

## Antes de publicar

Probar desde Windows limpio el recorrido de instalación, apertura del navegador predeterminado, cierre, actualización y desinstalación. Revisar firma de editor, límites de almacenamiento y recuperación. Validar la vinculación únicamente con una cuenta de prueba autorizada. Acordar un formato de distribución compatible con la reserva de código y los permisos de terceros.
