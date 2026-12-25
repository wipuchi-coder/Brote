# Historial de versiones

## Sin publicar · después de v0.1.0

### Fase 1 completada · interfaz y sesión diaria

- Nuevo diseño propio con modo claro en índigo pizarra suave, logo verde botánico y modo oscuro. `theme.js` detecta el tema del sistema al inicio y recuerda la elección manual.
- Navegación centrada, controles discretos y **Meta diaria** con botones − / +. Las tarjetas compactas limitan los títulos a dos líneas. En Windows, cada tema guardado tiene un punto de color.
- El logo de `public/brote.svg` tiene un ciclo continuo de 4 s con hojas desfasadas. La cabecera acentúa el movimiento al pasar el cursor y respeta `prefers-reduced-motion`. En Windows, la planta cambia con el progreso diario (0 %, 1–49 %, 50–99 % y 100 %).
- Se corrigieron caracteres dañados y se normalizó la interfaz en UTF-8 sin BOM. Se eliminaron iconos duplicados y se unificaron «video», «videos» y «Tip de importación». Biblioteca distingue la selección en lote del marcado de tareas completadas.
- El generador de la demo de Windows carga las categorías de ejemplo en memoria para poder construir el plan de seis lecciones desde una biblioteca vacía.
- Al alcanzar o superar la meta, Web y Windows muestran «Meta alcanzada» y conservan visibles las actividades completadas con sus notas aunque reduzcas la meta.
- **286/286 pruebas automatizadas aprobadas** con `npm test`. El instalador sigue sin distribuirse.

### Hitos técnicos anteriores

Los identificadores corresponden al historial original de la rama main. Las fases son hitos de trabajo y pueden consultarse con `git show --stat <identificador>`. La numeración sigue el plan de trabajo. La preparación 0.2 se realizó después de 2.2.1.

| Fase | Cambio | Commit |
|---|---|---|
| 0.1 | [Respaldo e identidad SSH](docs/FASE_01.md) | `7bbf381` |
| 1.0 | [Diagnóstico de enlaces pendientes](docs/DIAGNOSTICOS.md) | Solo lectura |
| 1.1 | Normalización de enlaces y extracción de metadatos | `fe4d525` |
| 1.2 | [Simulación de 14 temas](docs/FASE_12.md) | `9781d31` |
| 1.3 | Vista previa, selección y reversión de recomendaciones | `dc4d1f6` |
| 1.4 | Preferencias por creador para enlaces futuros | `b0d59a0` |
| 1.5 | [Evaluación de precisión y cobertura](docs/FASE_15.md) | `269e96f` |
| 2.0 | [Auditoría de privacidad y seguridad](docs/DIAGNOSTICOS.md) | Solo lectura |
| 2.1 | Arranque local y filtros de WhatsApp | `d31cd43` |
| 2.2 | [Laboratorio de sesiones con DPAPI](docs/FASE_22.md) | `f59fade` |
| 2.2.1 | [Prueba de 30.000 registros sintéticos](docs/FASE_221.md) | `eb7c9ef` |
| 0.2 | [Preparación local para GitHub](docs/FASE_02.md) | `18b415b`, `5482e8f` |
| 0.3 | Transferencia privada de los 13 commits y verificación de firmas y Actions | Sin reescribir el historial |
| 2.2.2 | [SQLite incremental, cifrado y recuperación](docs/FASE_222.md) | `83abf4d`, `00ee81a` |
| 2.2.3 | [Compatibilidad con Baileys, concurrencia y resistencia](docs/FASE_223.md) | `4665e09`, `81041f7`, `dc0d543` |
| 2.2.4 | [Memoria y latencia durante 30 minutos](docs/FASE_224.md) | `eb88430`, `97b29a6` |
| 2.3 | [Acceso al panel y bloqueo automático](docs/FASE_23.md) | `56ea854`, `93180f5` |
| 2.4 | [Respaldo cifrado y recuperación en laboratorio](docs/FASE_24.md) | `167b576`, `f64c9ce` |
| 2.4.1 | [Recuperación entre procesos y resistencia a interrupciones](docs/FASE_241.md) | `df36115`, `d983707` |
| 2.4.2 | [Recuperación autónoma y cuarentena reversible](docs/FASE_242.md) | `a3596de`, `a9b77b2` |
| 3.0 | [Demo de evaluación 0.3.0 para Windows](docs/FASE_30.md) | `944908f`, `5099e18` |
| 3.1 | [Vista previa privada con biblioteca y conexión opcional](docs/FASE_31.md) | `685bb69`, `51161e4`, `a24f8d6`, `23cb4e0` |

## 0.1.0 · 14 de diciembre de 2026 · Prototipo privado

El commit `2b9342f` conserva el prototipo. La etiqueta v0.1.0 apunta a `22a8109`, que documenta la fase 0.

Primera captura en Git de la biblioteca local, importación de texto y TXT, clasificación por reglas, conexión opcional a WhatsApp, planificación diaria, notas, seguimiento semanal y demostración en memoria.

La fase 0 añade documentación de procedencia, huellas de integridad y plantillas para futuras pruebas. Se mantienen los archivos ejecutables originales.

Las 13 pruebas automatizadas pasaron. La recepción con una cuenta real y la entrega de notificaciones del sistema no están certificadas por estas pruebas. No se distribuyó un instalador.

## Vista previa privada 0.3.2

Extracción de enlaces sin contexto de WhatsApp y TXT. Búsqueda experimental en lotes de hasta 50 mensajes del chat personal. Se mantiene el pegado manual con categorías. Implementación 0a88436 y pruebas dfdc9a9.
