# Fase 2.2 · laboratorio privado de sesiones

## Alcance

En Windows, npm.cmd test ejecuta test/session-lab.test.js. Los casos DPAPI se omiten fuera de Windows. El módulo lib/session-lab.js crea un directorio temporal propio por instancia. No admite una ruta de sesión existente. Solo las pruebas inyectan el adaptador al conector con un socket simulado. El servidor y la interfaz siguen usando el comportamiento de 2.1.

## Protección y gestión

- Windows PowerShell invoca ProtectedData con CurrentUser. Los datos pasan por tuberías, sin argumentos sensibles ni archivos intermedios en claro. Si falla DPAPI se rechaza la operación. La aplicación en ejecución y otros procesos del mismo usuario siguen siendo parte del entorno de confianza.
- Un sobre cifrado contiene la versión, un identificador aleatorio de laboratorio, las credenciales sintéticas y el mapa de claves. Cada instancia verifica su identificador para rechazar intercambios accidentales. El inventario devuelve estado, cantidad de archivos, bytes cifrados totales y conteos por tipo. No incluye identificadores de mensajes.
- El adaptador expone state.creds, state.keys con get, set, list y listIds, y saveCreds. Las bajas por valor null corresponden al contrato del almacén. No hay purga automática por tipo o antigüedad.
- Cada escritura valida la versión actual, prepara el nuevo cifrado, conserva una generación anterior cifrada y sustituye la actual mediante renombrado. Una escritura interrumpida bloquea cambios hasta recuperar explícitamente la versión actual o anterior en pausa. Recuperar la anterior descarta cambios más recientes. Solo se ha ensayado con datos ficticios.
- Pausar invalida los adaptadores anteriores. Desvincular simula el cambio de estado local sin contactar con WhatsApp. Para retirar se exige pausa previa, desvinculación y confirmación literal. Se comprueba identidad de directorio, lista de archivos, tipos y enlaces duros. La limpieza elimina solo archivos previstos y el directorio vacío. No garantiza borrado físico irreversible.

## Límites antes de integrar

En 2.2 la recuperación se probó dentro del mismo proceso. La [fase 2.2.1](FASE_221.md) añade reapertura entre procesos de prueba mientras un supervisor conserva en memoria la referencia. Un cierre abrupto del supervisor puede dejar un directorio temporal cifrado. No se ofrece migración ni administración de sesiones reales.

El prototipo serializa la sesión completa y ejecuta PowerShell de forma síncrona con límite de salida de 8 MiB y espera de 15 segundos por operación. Antes de usarlo con un vínculo real hay que medir tamaños y latencia, aislar la escritura del servidor, coordinar accesos concurrentes y verificar la compatibilidad binaria con Baileys. También quedan pendientes pruebas entre usuarios de Windows, reinicios reales, protección frente a cambios concurrentes de rutas y un protocolo de recuperación que evite reutilizar estado criptográfico obsoleto.

La fase posterior requiere una decisión expresa antes de migrar, desvincular o retirar cualquier sesión personal.
