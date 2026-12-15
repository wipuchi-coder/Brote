# Fase 2.4.1 · Recuperación entre procesos

Ejecutar `node --test test/archive.test.js test/library-lab.test.js` en Windows con Node 24.19.0. El supervisor crea directorios temporales privados del ensayo, genera un identificador aleatorio por copia y espera la salida del escritor antes de iniciar el lector. Ambos usan el mismo perfil de Windows. Solo se generan datos ficticios.

## Medición local

Una ejecución por tamaño. Cada enlace tiene una tarea, metadatos y nota. Se incluye un ajuste por biblioteca. Se compararon el total y la huella lógica de las cuatro tablas entre procesos.

| Enlaces | Archivo cifrado en bytes | Crear en ms | Recuperar en ms | Pico Node al crear en MiB | Pico Node al recuperar en MiB |
|---:|---:|---:|---:|---:|---:|
| 1.000 | 289.446 | 907 | 1.103 | 54 | 56 |
| 10.000 | 2.971.446 | 933 | 1.018 | 88 | 88 |
| 30.000 | 770.726 | 1.078 | 1.330 | 155 | 180 |

Crear incluye serialización, cifrado DPAPI, escritura y confirmación del recibo. Recuperar incluye lectura, descifrado y verificación de la nueva base en memoria. Los tiempos excluyen preparar datos, iniciar Node y comparar las huellas externas. El pico de memoria residente incluye la preparación hasta terminar cada operación y excluye los procesos PowerShell. Las cifras son observaciones locales, sin garantía de latencia.

El formato lógico se conserva. Por encima de 4 MiB se aplica gzip antes del cifrado. Solo el ensayo mayor activó la compresión y su contenido repetitivo explica el menor tamaño. Se rechazan más de 24 MiB lógicos o más de 4 MiB tras preparar la entrada para DPAPI. La descompresión también limita la salida. La serialización inicial sigue ocurriendo en memoria. No se garantiza que cualquier biblioteca de 30.000 entradas quepa.

Durante la suite completa con otras pruebas concurrentes, el ensayo de 30.000 enlaces tardó 2.264 ms al crear y 2.083 ms al recuperar, con picos de 158 y 183 MiB. Conviene mantener las operaciones fuera del proceso de la interfaz.

## Recuperación y fallos

Cada generación usa una carpeta nueva bajo copies. El recibo en vault contiene versión, identificador y SHA-256 del archivo cifrado, protegidos con DPAPI CurrentUser. El escritor solicita vaciar los archivos a disco y renombra el recibo temporal al final. El lector necesita el identificador esperado y el recibo final. Una copia incompleta carece de confirmación. La restauración crea una biblioteca independiente.

Se interrumpió el escritor con salida 73 a mitad del archivo y justo antes de confirmar el recibo. Ambas generaciones quedaron inaccesibles y se volvió a verificar la anterior. También se rechazaron un recibo alterado y otro de distinta generación. La biblioteca abierta conservó su objetivo modificado y sus 1.000 enlaces. Los directorios del ensayo se eliminan al terminar.

## Límites antes de integrar

- El supervisor conserva el identificador durante el ensayo. Falta seleccionar una generación confiable tras reiniciar todo el programa.
- La separación de carpetas permite validar sustituciones individuales. Ambas comparten perfil y disco. No se cubren pérdida del perfil, restauración conjunta de una versión antigua ni programas con los mismos permisos.
- Se simularon salidas de proceso. Quedan por probar corte eléctrico, disco lleno, datos poco compresibles y retención de generaciones incompletas.
- Sin conexión al panel, migración, reemplazo de SQLite persistente ni acceso a WhatsApp.
