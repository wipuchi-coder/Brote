# Decisiones del prototipo

| Decisión | Motivo | Consecuencia que se debe comprobar |
|---|---|---|
| Limitar el conector al chat personal | Requisito confirmado por Holger | Probar identificadores reales sin guardar otros chats |
| Reglas editables sin IA | Evitar dependencia de modelos | Medir cuántos enlaces quedan sin tema |
| Importación TXT independiente | Recuperar historial que falte | El usuario debe elegir el archivo correcto |
| SQLite local | Conservar notas y tareas entre sesiones | Proteger los archivos con la cuenta del sistema |
| Tres tareas iniciales | Probar una rutina breve | Validar si el tiempo estimado es realista |
| Repositorio local sin remoto | Preservar una base antes de compartir | Elegir licencia e identidad pública más adelante |

Las decisiones de implementación son propuestas de Codex plasmadas en el prototipo. El registro de aportes distingue los requisitos expresos del creador.

## SEC-01 · Baileys 7.2.2

Brote local es la opción inicial. Brote conectado prioriza minimizar datos sobre recuperar automáticamente enlaces omitidos. Los tipos instalados en lib/Types del paquete sustentan estas decisiones.

| Contrato | Configuración y efecto buscado |
|---|---|
| Socket.d.ts | syncFullHistory, autoImportGroupHistory y fireInitQueries en false. shouldSyncHistoryMessage siempre devuelve false. Evitar la solicitud completa, la importación grupal, las consultas iniciales automáticas y el procesamiento de historial. |
| Socket.d.ts | shouldIgnoreJid rechaza destinos desconocidos antes del descifrado según el contrato. La cuenta sigue vinculada de forma general. |
| Socket.d.ts | emitOwnEvents en false afecta acciones del propio socket. Los envíos del teléfono se identifican aparte. markOnlineOnConnect y generateHighQualityLinkPreview en false. |
| Socket.d.ts | enableRecentMessageCache en false desactiva la caché de enviados para reintentos. getMessage devuelve undefined. Sin almacenes propios de chats, contactos, medios o grupos. userDevicesCache, msgRetryCounterCache, callOfferCache y placeholderResendCache son adaptadores opcionales. Omitirlos no garantiza que desaparezcan las cachés internas. |
| Events.d.ts y Message.d.ts | notify indica recepción reciente. append agrega al historial. Sin suscripción a messaging-history.set. |
| Auth.d.ts | AuthenticationState combina creds y keys. SignalKeyStore admite message-secret. No hay interruptor documentado aquí para excluir su persistencia. Se conserva useMultiFileAuthState sin interceptar escrituras criptográficas. |

Los dobles prueban las opciones entregadas y el filtro de Brote. No miden tráfico, tamaño de sesión ni compatibilidad real de la vinculación o entrega con estos ajustes.

## Fase 2.2 · almacenamiento experimental

Se eligió DPAPI CurrentUser para evitar gestionar una contraseña adicional en el laboratorio. El adaptador cifra una instantánea completa para probar recuperación y retirada en aislamiento. Su coste y sus límites impiden activarlo automáticamente en el servidor. Véase [Fase 2.2](FASE_22.md).

## Plantilla para futuras decisiones

Registrar fecha, responsable, problema observado, alternativas consideradas, decisión, resultado medido y referencia al commit. Indicar qué parte se hizo con asistencia de IA.
