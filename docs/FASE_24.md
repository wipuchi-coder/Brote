# Fase 2.4 · Biblioteca y datos personales

## Qué se conserva

| Tabla | Información que puede identificar o perfilar | Tratamiento propuesto |
|---|---|---|
| reels | URL, identificador, título, notas, tema, ajuste manual y fechas de guardado y finalización | Incluir en la copia y en el borrado de biblioteca |
| reel_meta | Identificador, creador y etiquetas | Retirar junto con el enlace |
| tasks | Día y referencia al enlace | Retirar junto con el enlace para eliminar el historial asociado |
| settings | Objetivo, reglas, preferencias por creador, última revisión y lotes de evaluación | Incluir también los valores históricos al vaciar todo |

Inventario obtenido del código de Library, review y evaluation. La sesión vinculada está fuera de estas tablas. Una copia de la biblioteca no permite restaurar la conexión. El TXT de origen y los archivos que conserve el usuario quedan fuera.

## Decisión de cifrado

La base activa sigue en claro. Cifrar solo las notas dejaría visibles URL, intereses y fechas. Cifrar cada campo afectaría las búsquedas y las relaciones por código. Para cubrir también diarios y archivos auxiliares conviene evaluar un motor SQLite cifrado compatible con Node 24 y el instalador de Windows antes de elegir una migración. No se añadió ninguna dependencia.

El laboratorio usa DPAPI CurrentUser mediante el adaptador existente y un formato lógico propio versionado. Se evita guardar una base descifrada temporal. Está pensado para recuperar en el mismo perfil de Windows. No se ha probado recuperación tras reinstalar Windows o perder el perfil. Un programa con acceso al mismo perfil queda dentro del límite de confianza.

## Ensayo

Ejecutar `node --test test/library-lab.test.js` en Windows con Node 24.19.0. El módulo no se importa desde el servidor. Solo admite bibliotecas en memoria. El ensayo crea un directorio temporal exclusivo y escribe únicamente la copia cifrada con creación exclusiva. La huella SHA-256 queda en memoria separada del archivo. Los temporales se retiran al finalizar la prueba.

1. Leer las cuatro tablas en una transacción y comprobar columnas, integridad SQLite y referencias.
2. Cifrar la representación lógica de hasta 4 MiB. Este límite se aplica después de serializar y no limita el consumo de memoria previo.
3. Comparar la huella antes de descifrar. Una huella modificable junto al archivo no previene la sustitución del conjunto. Queda pendiente su custodia persistente independiente.
4. Insertar por parámetros en una biblioteca nueva en memoria. Verificar integridad y comparar byte a byte la representación lógica antes de confirmar. Cerrar el destino ante error. Esto no valida el significado de cada ajuste ni habilita importaciones externas.

Se sobrescriben los búferes principales en claro al terminar. Pueden quedar copias en memoria de JavaScript, SQLite o PowerShell. El adaptador es síncrono y requeriría aislamiento antes de conectarlo al panel.

## Diseño de eliminación voluntaria

La única operación implementada es una vista previa de cantidades por tabla en memoria. El flujo futuro requiere sesión vigente, pausa de importaciones y planificación, recuento actualizado y una confirmación nueva de un solo uso vinculada a esa versión. Cancelar o detectar cambios invalida la confirmación. Ofrecer un respaldo opcional y verificarlo antes de continuar si se solicita.

Para vaciar la biblioteca, retirar tareas, metadatos, enlaces y ajustes en una sola transacción. Verificar cero filas y referencias válidas antes de confirmar. Ante un fallo, revertir. Invalidar vistas y sesión después del éxito. Informar solo cantidades. No prometer borrado físico en SSD, diarios, copias externas o sincronizadas.

Las copias previas y la desvinculación de WhatsApp requieren decisiones independientes. No crear copias automáticas al solicitar el borrado. La integración real necesita pruebas de interrupción, recuperación entre procesos y autorización explícita.
