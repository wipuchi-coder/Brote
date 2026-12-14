# Fase 2.2.1 · persistencia y recuperación con 30.000 registros

## Resultado

Las tres ejecuciones independientes conservaron los 30.000 identificadores y los 32 bytes esperados por registro en cada verificación. La revisión recuperada dependió del fallo. Reescribir toda la sesión por un cambio pequeño tarda cerca de un segundo y bloquea al proceso que escribe. Mantener el sistema en laboratorio.

## Reproducción

En Windows con Node 24.19.0 y las dependencias instaladas, ejecutar tres veces por separado `node --test test/session-load.test.js`. Los diagnósticos JSON muestran tiempos en milisegundos y tamaños en bytes. La suite general también lo ejecuta con `npm.cmd test`. Fuera de Windows se omite.

Cada ensayo crea una carpeta temporal nueva y usa DPAPI CurrentUser. Se generan 30.000 entradas message-secret con identificadores inventados y 32 bytes deterministas derivados de SHA-256. La distribución es homogénea. No representa todos los tipos ni tamaños de Baileys. La comprobación recorre el mapa entero y compara orden, identificadores, contenido y recuento.

El supervisor inicia seis procesos Node secuenciales y conserva una referencia en memoria que pasa por entrada estándar. Se valida el nombre temporal, el volumen, el identificador de carpeta, la habilitación y el identificador interno de la instantánea. Se retira la habilitación antes de limpiar y se comprueba que la carpeta desapareció. Esta referencia coordina pruebas de confianza. No implementa exclusión entre escritores ni autorización frente a otros procesos del mismo usuario.

## Mediciones aisladas

| Operación | Ensayo 1 | Ensayo 2 | Ensayo 3 |
|---|---:|---:|---:|
| Guardar 30.000 entradas en lote (ms) | 853 | 802 | 802 |
| Primera reapertura con datos (ms) | 443 | 458 | 435 |
| Primera verificación completa (ms) | 430 | 436 | 435 |
| Tres escrituras individuales (ms) | 908 / 934 / 919 | 865 / 863 / 873 | 868 / 853 / 873 |
| Descartar escritura interrumpida (ms) | 434 | 467 | 480 |
| Restaurar versión anterior (ms) | 436 | 436 | 469 |
| Mayor pico RSS observado de un proceso Node (MiB) | 302,4 | 299,9 | 308,0 |

Medianas de 802 ms para tres lotes y 873 ms para nueve cambios individuales. Los tiempos incluyen llamadas síncronas a PowerShell y DPAPI dentro de cada operación. Excluyen arranque de Node y generación inicial del lote. La restauración se mide separada de la posterior apertura y comprobación. RSS incluye dependencias y datos del proceso medido. No suma PowerShell, supervisor ni proceso interrumpido. Son muestras locales, sin garantía de rendimiento sostenido.

La instantánea ocupó 2.689.222 bytes. Actual y anterior sumaron 5.378.444 bytes. Durante la interrupción quedaron cuatro archivos cifrados por 10.756.888 bytes. Son longitudes lógicas, sin sobrecarga del sistema de archivos.

## Fallos y límites

1. Un proceso confirmó las revisiones 1, 2 y 3 del primer registro. Otro terminó con código 73 al preparar la revisión 4, después de escribir los dos archivos provisionales y antes de renombrar la copia. El siguiente descartó esos archivos y verificó la revisión 3 sin perder cambios confirmados.
2. Al sobrescribir la instantánea actual con datos inválidos, DPAPI rechazó la apertura. Se recuperó explícitamente la revisión 2 desde la copia anterior. Se perdió el último cambio confirmado, aunque siguieran existiendo 30.000 registros. Un proceso adicional verificó el resultado.
3. El supervisor permaneció vivo. No se ensayó reiniciar Windows, perder el supervisor, cortar la alimentación, escribir simultáneamente ni recuperar claves de una cuenta real. No se debe restaurar automáticamente una versión criptográfica antigua en producción.

## Decisión

Comparar una alternativa incremental con transacciones y escrituras fuera del hilo del servidor usando la misma carga. Validar reinicio autónomo y control de versiones antes de considerar cualquier migración. El conector real sigue sin cambios.
