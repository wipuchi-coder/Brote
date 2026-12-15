# Fase 3.0 · Brote Demo 0.3.0

El ejecutable WPF ofrece dos planes precalculados mediante Library en SQLite en memoria. El equipo de compilación usa Node 24 y el compilador de .NET Framework de Windows. El usuario final necesita Windows con .NET Framework 4.8. El binario solo incorpora código de la demo, XAML, icono y ejercicios propios. No se empaquetan Node, dependencias npm, navegador, servidor, bases, sesiones ni la carpeta de desarrollo.

Ejecutar desde la raíz en Windows PowerShell.

    powershell.exe -NoProfile -File demo/build.ps1
    powershell.exe -NoProfile -File demo/check.ps1

El resultado se guarda en .verificacion/demo/Brote.exe. Cada compilación puede generar una huella distinta. Verificar la huella del archivo exacto publicado. La prueba usa los controles del binario generado para recorrer seis ejercicios, comprobar notas, cambiar de día, desmarcar una tarea y reiniciar. En el equipo de desarrollo se comprobó también que una segunda ejecución muestra un aviso y ambas ventanas cierran. Pendientes prueba en un Windows limpio y firma Authenticode.

La autorización de evaluación gratuita sin redistribución cubre exclusivamente la demo. El aviso provisional de la raíz se mantiene para el proyecto privado. La identidad pública elegida es wipuchi-coder. La descarga y las incidencias se alojan en Brote-demo. Copiar únicamente README, vista previa sin datos y plantilla de experiencia al repositorio de distribución. Adjuntar el ejecutable a la versión y cotejar SHA-256 tras descargarlo. Para retirar una versión defectuosa, suspender su distribución y documentar el motivo.

Antes de ampliar la demo, revisar incidencias de apertura, primera tarea y segundo día. No se recoge telemetría. Los comentarios requieren cuenta de GitHub y son públicos.
