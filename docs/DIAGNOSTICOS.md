# Diagnósticos de solo lectura

Resumen retrospectivo preparado en la fase 0.2 a partir de las conclusiones de trabajo. No se reabrieron datos personales para redactarlo. Los diagnósticos originales no generaron commits. Sus decisiones se pueden seguir en el [historial](../CHANGELOG.md).

## Fase 1.0 · enlaces pendientes

**Pregunta.** ¿Qué señales permiten sugerir un tema sin consultar un modelo de IA?

**Observación.** Una URL de reel por sí sola aporta un identificador, pero puede carecer de información temática. Una vista previa, etiquetas o texto cercano permiten explicar la sugerencia. Las variantes de un enlace pueden duplicar el trabajo.

**Decisiones.** Separar normalización, extracción de metadatos y puntuación. Mostrar la evidencia antes de aplicar categorías, preservar las correcciones y medir cobertura y precisión por separado. Ver [simulación](FASE_12.md) y [evaluación](FASE_15.md). Una sugerencia pendiente de validación no cuenta como acierto.

## Fase 2.0 · seguridad y privacidad

**Pregunta.** ¿Qué información puede recibir el equipo antes del filtro del chat personal y cuánto puede persistir?

**Observación.** Un dispositivo vinculado puede recibir tráfico de otras conversaciones. El almacén de autenticación puede conservar claves y asociaciones de identificadores al margen de la biblioteca. El panel local carece de autenticación adicional. La biblioteca y sus copias requieren protección independiente.

**Decisiones.** Iniciar en local, limitar el historial y filtrar por identidad. Probar protección y recuperación con datos ficticios. Mantener pendiente la integración de DPAPI, la autenticación del panel y la protección de la biblioteca. Ver [privacidad](PRIVACIDAD.md) y [pruebas del laboratorio](FASE_221.md).

Estos resúmenes no certifican la seguridad de una instalación ni sustituyen un informe de auditoría independiente.
