# Fase 2.2.4 · memoria y estabilidad prolongada

[Incidencia #5](https://github.com/wipuchi-coder/Brote/issues/5) · [Referencia anterior](FASE_223.md) · [Datos por escritor](memoria-224.csv)

## Resultado

Los cuatro escritores completaron 120.208 lotes de 16 entradas, equivalentes a 1.923.328 escrituras. Tras la reapertura se verificaron las 64 posiciones finales entre las dos bases. La memoria residente siguió creciendo al terminar los descansos. No se confirmó una meseta ni una fuga atribuible a Baileys.

![Evolución de la memoria residente por grupo](memoria-224.svg)

| Proceso | Lotes | RSS al inicio | RSS a 10 min | RSS a 30 min | Pico RSS | RSS tras GC | Heap usado antes y después del GC final |
|---|---:|---:|---:|---:|---:|---:|---:|
| Control A | 30.057 | 52,60 | 58,54 | 109,58 | 109,59 | 108,57 | 9,26 → 4,83 |
| Control B | 30.045 | 52,48 | 58,74 | 108,37 | 108,37 | 92,31 | 8,87 → 4,82 |
| Baileys A | 30.043 | 90,14 | 125,39 | 131,74 | 132,89 | 118,62 | 31,79 → 18,44 |
| Baileys B | 30.063 | 90,54 | 123,40 | 135,37 | 135,39 | 135,39 | 23,96 → 18,31 |

Todas las medidas de memoria están en MiB por proceso. El máximo incluye la muestra posterior a la recolección (GC). Al inicio, cargar Baileys coincidió con unos 38 MiB adicionales de RSS en promedio. Entre los minutos 10 y 30 la media aumentó 9,16 MiB con Baileys y 50,34 MiB en el control. En el control, el salto del minuto 15 coincidió con una expansión del montón asignado por V8 desde 8,24 hasta unos 41 MiB.

Al forzar la recolección, el montón usado quedó por debajo del inicial en los cuatro procesos. En los dos escritores con Baileys, arrayBuffers pasó de 2,66 y 2,60 a 0,45 y 0,33 MiB. El RSS no regresó al valor de inicio. Esto justifica medir la memoria nativa y la retención del asignador antes de decidir una optimización. No se recomienda forzar la recolección periódicamente en el servidor.

El percentil 95 por lote osciló entre 25,02 y 29,68 ms en los 24 tramos. En el primer ciclo estuvo entre 27,41 y 28,02 ms, y en el último entre 25,19 y 25,69 ms. No se observó degradación sostenida de ese indicador. Hubo esperas aisladas de hasta 890,55 ms en el control y 754,95 ms con Baileys. No se instrumentó el origen individual de esas esperas.

La referencia exploratoria de 150 MiB no se superó en esta corrida. Como el ritmo cambió respecto a 2.2.3, queda pendiente repetir a saturación y comparar con cifrado y SQLite por separado. La prueba no establece el consumo de una sesión de WhatsApp activa. El adaptador permanece fuera del servidor.

## Diseño

El objetivo es separar el efecto de cargar Baileys del coste común del almacenamiento. En Windows con Node.js 24.19.0 se ejecutan dos grupos simultáneos, cada uno con dos procesos escritores y una base temporal propia. Ambos usan la misma ruta de escritura, serialización, SQLite, AES-GCM y DPAPI. Cada base se prepara con credenciales efímeras en un proceso aparte. Los escritores del grupo de control no importan Baileys. Los del otro grupo cargan Baileys 7.2.2 y su adaptador, sin abrir sockets. Ninguno lee una sesión personal.

Se miden seis ciclos consecutivos de cuatro minutos de actividad y uno de reposo. El minuto 10 es el segundo corte de la misma corrida de 30 minutos. Los lotes reescriben 16 posiciones por escritor, con un intervalo objetivo de 40 ms y sin compensar retrasos con ráfagas. La prueba de 2.2.3 empleaba otro ritmo. Las cifras no son una comparación directa con los 169 MiB de aquella prueba.

Cada proceso informa su memoria al abrir, cada 30 segundos de actividad, al terminar las escrituras y tras el reposo. Se solicita una recolección de basura adicional únicamente al final y se toma otra muestra 100 ms más tarde. Al cerrar, otro proceso comprueba las 32 posiciones de cada base y el supervisor verifica que las carpetas temporales desaparecieron.

## Cómo interpretar las medidas

- **RSS** corresponde a la memoria residente del proceso. El pico es el máximo acumulado reportado por Node. No incluye al supervisor ni a PowerShell.
- **heapUsed** mide la memoria ocupada en el montón de JavaScript. **heapTotal** es el espacio asignado por V8. **external** incluye memoria externa de objetos nativos asociados a JavaScript. **arrayBuffers** se solapa con external. No deben sumarse entre sí ni restarse del RSS para atribuir el resto a SQLite.
- La latencia se mide en milisegundos por lote, desde la llamada a guardar hasta su confirmación. Los percentiles se calculan por proceso y ciclo. El registro de tiempos se limita al ciclo actual.
- Para estudiar crecimiento se comparan los valores en reposo de cada escritor. El valor posterior a la recolección forzada se informa por separado. El RSS puede seguir alto después de liberar objetos. Se trata de una ejecución local, sin una cuenta conectada, sin lectura de medios y con un conjunto fijo de claves.

## Custodia de la huella de recuperación

La prueba de 2.2.3 mantuvo la huella de la copia cifrada en la memoria del supervisor. Para el próximo laboratorio se propone guardar, por sesión sintética, un manifiesto con formato, identificador de sesión, número de generación y SHA-256 de una instantánea consistente. Mantener el manifiesto fuera de la carpeta restaurada y protegerlo con DPAPI CurrentUser y permisos del usuario. No guardar identificadores de chat ni el contenido descifrado.

Publicar la nueva generación local solo después de cerrar los escritores, comprobar la instantánea y confirmar la escritura del manifiesto mediante sustitución atómica. Si faltan referencias, existe un diario activo o las generaciones difieren, detener la restauración sin sobrescribir la última copia válida. Probar la interrupción de cada paso con datos ficticios antes de considerar su integración.

Una copia anterior del manifiesto junto con una base anterior puede superar una comprobación local. DPAPI por sí solo no proporciona una referencia monotónica independiente. Para detectar una reversión de ambos hace falta anclar la última generación en un medio separado de confianza. Esta fase solo diseña ese mecanismo.

## Repetir el diagnóstico

Con Windows, Node.js 24 y las dependencias del proyecto instaladas, ejecutar desde la raíz en PowerShell

```powershell
$anterior = $env:BROTE_MEMORY_MINUTES
try {
    $env:BROTE_MEMORY_MINUTES = '30'
    node --test test/memory.test.js
} finally {
    $env:BROTE_MEMORY_MINUTES = $anterior
}
```

El valor 10 ejecuta dos ciclos. Al omitir la variable, la suite habitual y GitHub Actions usan una comprobación breve de funcionamiento. Los ensayos largos se ejecutan localmente. El CSV conserva las métricas por proceso, sin horas absolutas ni datos de credenciales. Los campos de latencia solo se rellenan al cerrar la actividad de cada ciclo.
