# Fase 2.2.2 · almacenamiento incremental de laboratorio

La [incidencia #1](https://github.com/wipuchi-coder/Brote/issues/1) estudia el coste de modificar una entrada. Se conserva la [instantánea de referencia](FASE_221.md) para comparar. El nuevo módulo solo se ejecuta en pruebas de Windows con datos inventados. El servidor y el conector mantienen su implementación anterior.

## Resultados locales

Ensayo aislado de la implementación final en Windows con Node.js 24.19.0. Ejecutar `node --test test/incremental.test.js` desde la raíz. Cada carga usa una carpeta temporal nueva, cinco procesos sucesivos y entradas de 32 bytes derivadas de identificadores sintéticos. Se comparan todas las entradas con los valores esperados tanto al reabrir como después de la interrupción.

| Operación | Instantánea 30.000 | Incremental 30.000 | Incremental 100.000 |
|---|---:|---:|---:|
| Guardar lote (ms) | 802 | 3.373 | 12.689 |
| Reabrir (ms) | 443 | 315 | 319 |
| Comprobar todas las entradas (ms) | 435 | 3.405 | 10.651 |
| Actualización individual, mediana (ms) | 873 | 5,485 | 5,962 |
| Mayor pico RSS observado de Node (MiB) | 308 | 62,2 | 70,4 |
| Bytes estables, incluidas copias si existen | 5.378.444 | 6.483.968 | 22.011.904 |
| Bytes observados tras interrumpir | 10.756.888 | 8.623.352 | 25.822.272 |

Las tres escrituras de 30.000 tardaron 8,025 / 5,485 / 5,354 ms. Las de 100.000 tardaron 6,390 / 5,797 / 5,962 ms. La referencia histórica resume tres ensayos y nueve actualizaciones individuales. Los tiempos de actualización se midieron con la base abierta y excluyen creación del proceso y apertura. El lote incremental incluye generar las entradas al vuelo. El lote anterior se preparaba antes de medir. Abrir SQLite difiere el descifrado de cada fila hasta leerla.

El RSS corresponde al proceso hijo medido de mayor consumo. Excluye el supervisor, PowerShell y el proceso interrumpido. El laboratorio incremental evita cargar Baileys. El tamaño es lógico, sin una copia histórica completa en SQLite. Los objetivos exploratorios de 50 ms por cambio y 150 MiB por proceso se cumplieron en esta muestra. La carga inicial y la lectura completa resultaron más lentas y la base ocupa más espacio. Las mediciones no predicen rendimiento con sesiones reales.

## Diseño y recuperación

- La carpeta debe pertenecer al directorio temporal y tener el nombre generado para la prueba. La clave de cifrado y la de indexación se generan aleatoriamente y se guardan juntas bajo DPAPI CurrentUser con el identificador de carpeta. Cada proceso reabre la base sin recibir claves del anterior.
- HMAC-SHA-256 permite buscar por identificador. AES-256-GCM cifra identificador y valor con un nonce aleatorio de 12 bytes por escritura, la referencia como dato autenticado y una etiqueta de 16 bytes. La tabla exige nonces distintos entre filas actuales. La prueba busca el prefijo de los identificadores en base y diario.
- Una transacción inmediata confirma el lote completo. Una entrada inválida revierte el cambio previo del lote. El tercer proceso termina con código 73 después de 10.000 cambios sin confirmar. El siguiente proceso recupera la revisión 3, comprueba cada fila y ejecuta `PRAGMA integrity_check`. Se preservan todas las actualizaciones confirmadas.
- Se altera la etiqueta de una fila ficticia. La lectura posterior falla y la vecina conserva su valor. La prueba verifica detección, sin reconstruir la fila dañada. El supervisor retira únicamente los archivos de prueba esperados y comprueba que se eliminó la carpeta.

## Decisión

Mantener el experimento aislado. Faltan compatibilidad con los demás tipos y credenciales de Baileys, pruebas concurrentes, cortes de energía, reinicio del sistema y protección ante restauración de versiones antiguas o eliminación de filas. DPAPI sigue confiando en el usuario de Windows. El número y tamaño de los registros son observables. No se autorizó una migración ni una conexión real.
