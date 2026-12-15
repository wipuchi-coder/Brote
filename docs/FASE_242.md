# Fase 2.4.2 · Recuperación autónoma

## Decisión

Avanzar al prototipo de Windows con demostración aislada. Mantener las copias fuera del panel hasta verificar la integración con una biblioteca persistente ficticia. El laboratorio se ejecuta con `node --test test/generations.test.js` en Windows y Node 24.19.0.

## Resultados

- Cinco escrituras independientes. Un lector nuevo recibió únicamente el directorio. Recuperó el objetivo 5, y tras alterar el archivo más reciente recuperó el 4 e informó de una copia omitida. Si todas fallan, se informa del fallo sin crear una base vacía ni mover archivos.
- Se inyectó ENOSPC tras escribir media copia y antes de confirmar el recibo. El lector omitió las dos incompletas y encontró la anterior. No se llenó el disco real.
- Con 3.500.000 bytes aleatorios representados en base64 se recuperó el contenido exacto. Con 4.600.000 bytes se rechazó el respaldo por exceder 4 MiB comprimidos y se conservó el anterior. El límite lógico sigue en 24 MiB.
- El supervisor ejecutó 26 pulsos de un temporizador de 25 ms durante la primera escritura aislada con 128 KiB aleatorios. El proceso hijo contiene SQLite y DPAPI. Esto demuestra que el supervisor pudo seguir trabajando. Falta medir interacción y latencia visual con el ejecutable.
- Se conservaron las tres copias válidas más recientes y una ilegible para diagnóstico. Se recuperó desde cuarentena la válida más antigua. La cuarentena también recibe las incompletas y no libera espacio. Es una política provisional del ensayo.

## Contrato y riesgos

Un escritor por directorio temporal de confianza. El mantenimiento se ejecuta después de terminar las escrituras. Cada carpeta usa una secuencia hexadecimal de doce dígitos y un sufijo aleatorio de veinte. El identificador está vinculado al recibo protegido. Se examinan carpetas en orden descendente sin depender de fechas de archivos. Este diseño aplica a las nuevas carpetas del laboratorio. No importa ni reordena las copias de fases anteriores.

El lector devuelve el número de intentos omitidos. Una omisión también puede deberse a un fallo transitorio. No reemplazar una base activa automáticamente. Antes de integrar, mostrar la versión recuperada y las omisiones, permitir cancelar, validar un bloqueo exclusivo entre procesos, gestionar el espacio disponible y ensayar interrupciones del mantenimiento. La pérdida del perfil, la eliminación del conjunto y la sustitución por un conjunto anterior válido siguen fuera de cobertura.

## Ruta al piloto

1. **Windows de demostración.** Crear un ejecutable autónomo que abra ejemplos sin WhatsApp ni acceso al perfil de Brote. Verificar en Windows limpio sin Node preinstalado, con usuario estándar y sin red. Resolver el desbloqueo sin exponer códigos, comprobar cierre completo y evitar una segunda instancia accidental.
2. **Persistencia ficticia.** Probar instalación, actualización, reversión, recuperación y desinstalación con datos de prueba. Exigir preservación de la biblioteca y confirmación explícita para borrar. Medir capacidad de respuesta durante un respaldo. Revisar dependencias, firma, licencia y avisos de privacidad antes de distribuir.
3. **Piloto privado voluntario.** Proponer cinco personas durante una semana con ejemplos. Registrar manualmente cuántas llegan a su primera tarea sin ayuda, fallos de inicio y bloqueos. Detener el piloto ante pérdida de datos o exposición de información. Compartir únicamente con autorización.
4. **Android.** Separar reglas, normalización y planificación de las dependencias de Windows. Ensayar una APK interna que reciba un enlace compartido por el usuario y funcione sin cuenta. Probar almacenamiento protegido propio de Android, permisos mínimos, reinicio, accesibilidad y borrado en dispositivo físico. Evaluar Google Play después de verificar las políticas vigentes, firma, formato de distribución y privacidad. No se presupone compatibilidad con DPAPI ni acceso directo a chats.

## Ficha voluntaria para el piloto

Puede completarse sin cuenta de GitHub. Revisar el texto antes de compartirlo. Omitir nombres, enlaces, capturas, chats, códigos y rutas personales.

- ¿Qué versión probaste y lograste abrirla sin ayuda?
- ¿Pudiste guardar un ejemplo y completar tu primera tarea? ¿Dónde te detuviste?
- ¿Qué esperabas que ocurriera y qué ocurrió?
- ¿Qué cambiarías para volver mañana?

Sin telemetría ni envíos automáticos. Resumir las respuestas por problema y frecuencia. Acordar el plazo de conservación antes de recogerlas.
