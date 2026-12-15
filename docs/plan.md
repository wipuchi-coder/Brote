# Brote · del reel a la práctica

Objetivo: organizar los reels de un chat personal en una rutina diaria local, sin modelos de IA ni envíos automáticos.

1. Extraer enlaces y metadatos de texto, eliminar duplicados y clasificar por reglas editables.
2. Guardar la biblioteca y las sesiones diarias en SQLite. Alternar categorías, dar prioridad a los pendientes antiguos y conservar el avance por fecha local.
3. Construir un panel de uso diario, con notas, importación de TXT y una demostración aislada.
4. Integrar Baileys opcionalmente. Restringir la selección a mensajes propios en el chat contigo mismo. No guardar conversaciones completas.
5. Validar con datos sintéticos, reloj simulado, eventos de WhatsApp simulados, servidor HTTP y navegador. Documentar límites de las pruebas.

Riesgos: la sincronización puede ser parcial y el dispositivo vinculado tiene alcance de cuenta. El conector es extraoficial. Un enlace sin contexto no revela por sí mismo el tema del vídeo. Guardar los datos de uso fuera de OneDrive.

## Fase 1.1 · 14 de diciembre de 2026

Respaldo SQLite verificado antes de implementar. Normalización local de Instagram y extracción antes del recorte, sin consultas externas ni reclasificación de duplicados. Al iniciar se crea la tabla auxiliar reel_meta si falta. Las filas anteriores se interpretan al leer sin reescribirlas. El texto ya descartado no es recuperable sin reimportar. La coincidencia de nombre no prueba identidad. Validación con pruebas sintéticas y una copia de la biblioteca, sin iniciar el conector.

## Cierre del prototipo · 14 de diciembre de 2026

Se implementaron los cinco pasos. El usuario confirmó que guarda enlaces en el chat consigo mismo. El conector excluye grupos y otros destinatarios. La importación de TXT es independiente. La meta inicial de tres reels es editable. El aviso del navegador requiere activación voluntaria.

Como la carpeta inicial estaba vacía y sin Git, la revisión se hizo con git diff --no-index respecto de archivos vacíos. Se corrigieron la edición de categorías manuales tras cambiar reglas y el cambio de biblioteca durante la carga de la demostración.

- npm.cmd test · 13 pruebas superadas con datos ficticios. Incluye SQLite tras reinicio, rotación por fecha y filtrado de eventos simulados.
- npm.cmd audit --omit=dev · cero vulnerabilidades informadas en la consulta.
- node --check public/app.js · correcto.
- Navegador en modo --prueba · importación, repetidos, progreso, notas, biblioteca, ajustes, aviso de privacidad y separación de ejemplos comprobados.

Pendiente para el uso personal: escanear el QR si se acepta el cliente no oficial, verificar la llegada de un reel real y comprobar el aviso con el permiso de notificaciones del navegador. No se configuró el arranque automático de Windows.

## Fase 1.3 · Centro de clasificación

La vista previa usa el motor de la fase 1.2 y excluye casos manuales, ambiguos o sin evidencia suficiente. Se comprueba la versión de las recomendaciones antes de aplicar y se conserva un lote para deshacer en SQLite. Ambas operaciones usan transacciones.

Validación con 24 pruebas y un recorrido en navegador sobre dos registros ficticios en memoria. La consulta en solo lectura produjo 26 identificadores distintos entre 50 pendientes. No se aplicaron cambios reales.

## Fase 1.4 · Preferencias por creador

El usuario puede guardar una regla local con o sin edición del reel actual. Se aplica únicamente al insertar enlaces nuevos. Se separan cuentas de nombres inferidos para reducir coincidencias por homónimos. Las correcciones individuales y los lotes anteriores no generan preferencias de forma implícita.

Se validaron la persistencia, la edición, la retirada, la protección de duplicados y la separación de identidades. El navegador de prueba mostró el primer ejemplo pendiente y el segundo en Cocina. Se comparó la huella de las filas de reels en solo lectura.

## Fase 1.5 · Evaluación de recomendaciones

Se recuperó el lote original de 26 sugerencias en modo de solo lectura. La evaluación separa la cobertura actual, la precisión por categoría y el avance. Las valoraciones se conservan en settings. Los lotes se archivan al sustituirse o deshacerse. No se reescriben categorías al evaluar. La selección de un lote puede sesgar la precisión. Véase FASE_15.md.

Validación con 32 pruebas y navegador en memoria. Un acierto y un error dieron 50 % incluso al añadir una duda. Se comprobó la retirada de la valoración y la persistencia al reabrir.

## Fase 2.1 · SEC-01

Inicio local, conexión voluntaria, rechazo temprano e historial desactivado. Riesgo de pérdida de avisos cuando falta identidad o llega un lote histórico. Recuperación por TXT. Validación con npm.cmd test en copia temporal, 34 pruebas superadas. Sin acceso a sesiones reales. El contrato de 2.2 queda en PRIVACIDAD.md.

## Fase 2.2 · sesiones ficticias

Se probaron DPAPI CurrentUser, inventario agregado, pausa, recuperación ante fallos y retirada confirmada. Se corrigió una referencia compartida que alteraba bytes al limpiar la memoria temporal. npm.cmd test superó 39 pruebas en Windows. Sin migración ni cambios en el servidor. Decisiones, riesgos y límites en [FASE_22.md](FASE_22.md).

## Fase 2.2.1 · carga y persistencia

Tres ensayos con 30.000 entradas sintéticas verificaron reapertura entre procesos supervisados, interrupción y corrupción. La copia anterior perdió un cambio confirmado. La suite superó 40 pruebas. Mantener el prototipo aislado por el coste de las escrituras individuales y comparar una alternativa incremental. [Mediciones y límites](FASE_221.md).

## Fase 0.2 · preparación para GitHub

Se pausó 2.2.2 para conservar el historial, revisar privacidad, actualizar documentación y preparar la colaboración. Se validaron el respaldo restaurado, los formularios YAML y las 40 pruebas en una instalación limpia de Windows. Pendientes la verificación de identidad en GitHub y la ejecución alojada del flujo. [Alcance y controles](FASE_02.md).

## Fase 2.2.2 · incidencia #1

Con el repositorio privado y las pruebas de Windows ya verificadas en 0.3, comparar escrituras individuales y por lote sobre 30.000 y 100.000 entradas ficticias. Usar SQLite en un proceso de laboratorio, cifrar por registro y envolver la clave mediante DPAPI. Verificar reapertura, integridad, interrupción y limpieza. Documentar memoria, latencia, tamaño y riesgos de recuperación. Revisar el diff y exigir pruebas correctas del PR antes de integrar. Sin cambios al servidor, sesiones ni bibliotecas personales.

Validación local completada con 42 pruebas. Se conservaron todos los cambios confirmados tras la interrupción. El coste de lectura completa y el tamaño aumentaron. [Mediciones y límites](FASE_222.md).

## Fase 2.2.3 · incidencia #3

Ensayar credenciales inventadas y las 11 familias de SignalDataTypeMap con Baileys 7.2.2. Mantener el formato de 2.2.2 separado. Probar concurrencia, aislamiento, escrituras sostenidas y restauración en frío con huella externa. El supervisor es de confianza y no se pretende resolver la pérdida de esa referencia. Validar en Windows local y Actions, sin sockets ni migraciones.

Pasaron 46 pruebas locales y la repetición extendida tras corregir un bloqueo al iniciar escrituras. Se observaron picos de 169 MiB por proceso. [Evidencia y limitaciones](FASE_223.md).

## Fase 2.2.4 · incidencia #5

Medir memoria de Node, latencia y estabilidad en dos grupos de escritores con y sin Baileys. Alternar actividad y reposo, comparar los cortes de 10 y 30 minutos y verificar las filas al terminar. Guardar solo métricas agregadas. Proponer custodia de la huella externa. Revisar el diff y ejecutar pruebas en Windows antes de integrar. Sin acceso a cuentas de WhatsApp ni datos reales.

Completados seis ciclos y 47 pruebas locales. Se comprobaron los valores finales y la limpieza de las bases temporales. El RSS aumentó en ambos grupos pese a la caída del montón usado después de la recolección. [Resultados y límites](FASE_224.md).

## Fase 2.3 · incidencia #7

Proteger todas las rutas de datos con un código efímero emitido por la consola y una sesión en memoria. Mantener Host, Origin, JSON y la escucha local. Limitar intentos y duración, retirar acceso en bloqueo y pausar el conector. Validar con reloj controlado, conexiones de prueba, SQLite en memoria y dobles de WhatsApp. Revisar el diff y verificar Actions antes de integrar. La cuenta del sistema y la consola son de confianza.

Implementado y revisado. Se verificaron en Edge el desbloqueo, la demostración, el bloqueo, la recarga y la caducidad con datos ficticios. [Alcance y pruebas](FASE_23.md).

## Fase 2.4 · incidencia #9

Inventariar los datos, evaluar cifrado y ensayar copias verificadas en memoria antes de diseñar el borrado. Se verificaron las cuatro tablas, los rechazos y la vista previa con 55 pruebas locales aprobadas en total. [Decisiones y límites](FASE_24.md).

## Fase 2.4.1 · incidencia #11

Medir tres tamaños, proteger huellas entre procesos y provocar cortes antes de confirmar la copia. Se verificaron las cuatro tablas y la conservación de la generación anterior. Pasaron 59 pruebas locales. [Resultados y límites](FASE_241.md).

## Fase 2.4.2 · incidencia #13

Recuperar sin identificador, conservar copias válidas y simular falta de espacio con datos ficticios. Se verificó la ejecución en segundo plano y pasaron 63 pruebas locales. [Criterios para Windows, piloto y Android](FASE_242.md).

## Fase 3.0 · incidencia #15

Compilar una experiencia local con ejemplos, validar controles, revisar contenidos y separar la distribución pública del historial privado. [Pruebas y permisos](FASE_30.md).

## Fase 3.1 · incidencia #17

Reutilizar el panel, aislar el perfil, adaptar el fondo, incorporar cinco plataformas y revisar la meta diaria. 67 pruebas locales aprobadas. [Validaciones y pendientes](FASE_31.md).

## 0.3.2 · incidencia #19

Limitar WhatsApp y TXT a URL y validar historial voluntario del chat personal. Pasaron 70 pruebas locales y un recorrido de Edge con dobles. Falta verificar en un teléfono autorizado que el identificador de respuesta coincida y que lleguen los mensajes. Se mantiene privada.
