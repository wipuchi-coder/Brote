# Fase 2.2.3 · compatibilidad y resistencia del laboratorio

[Incidencia #3](https://github.com/wipuchi-coder/Brote/issues/3). El servidor no carga este adaptador. Las pruebas ejecutan procesos Node en carpetas temporales, con el paquete instalado de Baileys 7.2.2. No crean sockets ni utilizan datos de una cuenta. El formato de 2.2.2 para entradas de 32 bytes sigue separado de la variante v2 de longitud variable.

## Qué se probó

- Se generaron credenciales efímeras con initAuthCreds. Se guardaron mediante saveCreds y se comparó una huella de la serialización completa al reabrir una sesión sin cambios. Se comprobó la conservación de Buffer, Uint8Array, tipos escalares, mapas y la reconstrucción de AppStateSyncKeyData con marca temporal.
- Se ejercitaron get, set, list y listIds. Un mismo identificador con caracteres especiales se usó en las 11 familias de SignalDataTypeMap para comprobar su separación. Los valores null retiran un registro. Un tipo desconocido revierte el lote entero.
- Las familias son pre-key, session, sender-key, sender-key-memory, app-state-sync-key, app-state-sync-version, lid-mapping, device-list, tctoken, identity-key y message-secret. Cada una tiene un ejemplo representativo. No se probaron todas las combinaciones opcionales ni el intercambio real con un teléfono.
- Dos carpetas con identidades diferentes rechazaron el intercambio de bases. Una segunda instancia con credenciales obsoletas no pudo sobrescribir una actualización confirmada. La comparación se hace bajo el bloqueo de escritura de SQLite.
- addTransactionCapability de Baileys coordinó 16 incrementos asíncronos sobre el mismo registro en un proceso. Se verificó el valor 16 después de cancelar otra transacción. El ensayo entre procesos usa conjuntos de claves distintos. No establece garantías para dos procesos que lean y modifiquen la misma clave simultáneamente.

## Fallo reproducido y corrección

La primera prueba de dos minutos reveló SQLITE_BUSY al intentar BEGIN IMMEDIATE pese a superar el ensayo breve. El adaptador permite hasta tres reintentos con espera creciente y variación aleatoria después del intento inicial, solo si el bloqueo se produjo antes de empezar. Cada intento puede esperar hasta tres segundos en SQLite. Los errores durante la escritura o la confirmación se propagan. Una prueba de regresión retiene el bloqueo con una segunda conexión y lo libera cuando el reintento devuelve el control al bucle de eventos.

## Recuperación en frío

El supervisor conserva fuera de la base una copia cifrada ficticia y la huella SHA-256 de la última versión confirmada, calculada sin escritores. Se rechazó una base anterior al abrir con esa huella. Tras simular corrupción se rechazó también una copia antigua y se recuperó la versión correcta. Se comprobó la igualdad de los bytes y se volvieron a leer las 11 familias.

Esta comprobación requiere una huella externa vigente, una base cerrada y acceso exclusivo. Sin esa referencia la apertura ordinaria no detecta una reversión completa. La prueba no resuelve la persistencia segura de la huella después de perder el supervisor, la recuperación con diario activo ni un corte de energía. No se deben restaurar estados criptográficos antiguos en cuentas reales.

## Reproducción

En Windows con Node.js 24, ejecutar `npm.cmd test` para la suite completa con 30 segundos de carga. Para el ensayo extendido ejecutar en PowerShell en una consola de prueba

```powershell
$env:BROTE_LAB_LONG='1'
node --test --test-name-pattern="lotes simultáneos" test/baileys-lab.test.js
```

Cada escritor actualiza 16 posiciones propias por transacción y hace una pausa de 10 ms cada diez lotes. Al terminar se verifica el último valor de las 32 posiciones desde otro proceso y se vuelven a comprobar los datos iniciales. El conteo representa sobrescrituras de un conjunto fijo. El percentil 95 mide el tiempo de guardar un lote, incluyendo esperas del bloqueo. El RSS incluye Node y Baileys, sin sumar PowerShell ni el supervisor. Una muestra de dos minutos no descarta fugas a largo plazo.

## Resultados locales del ensayo extendido

Los procesos coincidieron durante 120,006 segundos. Se completaron 13.050 lotes de 16 entradas, equivalentes a 208.800 escrituras sobre 32 posiciones. Los valores finales coincidieron. Parte del ensayo compartió equipo con la suite general. Las cifras describen esta ejecución concreta.

| Escritor | Lotes | Percentil 95 por lote | RSS inicial | RSS final | Pico RSS |
|---|---:|---:|---:|---:|---:|
| Uno | 6.619 | 71,44 ms | 88 MiB | 161 MiB | 169 MiB |
| Dos | 6.431 | 71,63 ms | 88 MiB | 157 MiB | 169 MiB |

Los dos picos superaron la referencia exploratoria de 150 MiB por proceso. Las medidas de 2.2.2 correspondían a un proceso sin Baileys y una actualización individual. Aquí intervienen dos escritores con Baileys y lotes de 16. La memoria creció y queda por comprobar si se estabiliza bajo carga de mayor duración. El resultado permite continuar en laboratorio. No justifica migrar sesiones reales.
