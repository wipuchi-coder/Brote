# Arquitectura de Brote 0.1.0

El lanzador de Windows ejecuta Node.js 24. El servidor HTTP escucha en 127.0.0.1, puerto 3781. El modo de pruebas usa 3782 y almacenamiento en memoria. Ambos modos usan [sesiones efímeras](FASE_23.md) gestionadas por lib/panel-access.js. public/access.js carga la interfaz después del desbloqueo. El servidor controla el acceso a cada operación.

| Componente | Responsabilidad |
|---|---|
| public/index.html, style.css y brote.svg | Presentación e ilustración local |
| public/app.js | Biblioteca, formularios, notas, progreso y avisos del navegador |
| public/rules.js | Separación de mensajes, normalización de enlaces y clasificación |
| lib/whatsapp.js | Sesión de Baileys, filtro de identidad y recepción en directo |
| lib/session-lab.js | Laboratorio DPAPI de Windows, exclusivo de pruebas con sesiones sintéticas |
| lib/dpapi-lab.js y lib/incremental-lab.js | Protección DPAPI compartida por los laboratorios y almacenamiento por fila con SQLite y AES-GCM para pruebas aisladas |
| lib/baileys-lab.js | Adaptador experimental de credenciales y claves sintéticas. La restauración en frío requiere una huella de confianza externa. |
| lib/typed-lab.js | Almacén común del ensayo de memoria. El adaptador aporta el inicializador y el tipo de sincronización de Baileys. El control solo reabre y escribe entradas de tipo session. |
| test/session-load.test.js y test/session-load-worker.js | Supervisor y procesos secuenciales para verificar persistencia, coste y recuperación de 30.000 registros ficticios |
| lib/store.js | Persistencia, eliminación de duplicados y rotación diaria |
| server.js | Rutas HTTP, demostración aislada y temporizador |
| test/brote.test.js | Pruebas con datos sintéticos y conector simulado |

## Recorrido de un enlace

El navegador extrae solo URL del TXT. El pegado manual admite títulos y etiquetas. La vía alternativa recibe eventos de WhatsApp y comprueba remitente y destino antes de extraer enlaces. Ambas rutas convergen en Library.import.

SQLite guarda preferencias en settings, contenido y notas en reels, y asignaciones por fecha en tasks. El código de publicación identifica duplicados. Los enlaces compartidos con identificadores diferentes pueden quedar separados.

El programa revisa la fecha local al abrir el panel y cada 30 segundos. Conserva las tareas asignadas, alterna categorías al llenar huecos y excluye las completadas de planes posteriores. La pestaña comprueba cambios cada 15 segundos cuando está activa o necesita gestionar avisos.

## Dependencias directas

El archivo package-lock.json fija las versiones. Baileys 7.2.2 gestiona la conexión opcional y qrcode 1.5.4 genera localmente la imagen de vinculación. El paquete node:sqlite forma parte de Node.js.

## SEC-01 · límites del conector

**Brote local** inicia con TXT y pegado manual. Construir Connector no abre la sesión. El servidor ignora el antiguo ajuste resume. Solo la acción start de /whatsapp activa **Brote conectado**. Puede reintentar durante esa ejecución hasta la pausa. Cerrar la pestaña deja activo el servidor.

1. El socket compara el JID (identificador de WhatsApp) con el teléfono o LID propio normalizado. Sin identidad reconocida, descarta. El filtro solo recibe un JID y puede perder mensajes si aún falta el LID.
2. Brote escucha connection.update, creds.update y messages.upsert. Para recepción directa solo procesa notify sin requestId. Desde 0.3.2 admite además messaging-history.set bajo demanda. La solicitud usa fetchMessageHistory con el destino, ID y tiempo en milisegundos de una referencia propia. Se exige ON_DEMAND y coincidencia de peerDataRequestSessionId antes de procesar. Una sola solicitud por vez, con vencimiento a los 45 segundos. Una pausa o desconexión cancela la espera y elimina la referencia.
3. Antes de leer contenido o fecha exige fromMe estrictamente verdadero y destino personal. Una dirección alternativa puede confirmar la identidad si llega al evento y no contradice otra conocida. Grupos, estados, canales y terceros quedan fuera.
4. Desde el conector solo pasan URL normalizadas con título vacío a Library.import. La autenticación de Baileys puede persistir información antes de este filtro.
