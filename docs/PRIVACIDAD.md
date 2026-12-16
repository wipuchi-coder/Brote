# Privacidad de Brote

## Edición de escritorio 0.3.8

En modo temporal, la biblioteca está en memoria. Si eliges conservarla, Brote guarda la biblioteca sin cifrado propio en `%LOCALAPPDATA%\BroteDemo036`. Las claves del vínculo de escritorio permanecen en memoria. Para revocar el dispositivo, desvincúlalo desde el teléfono. Conectar WhatsApp es opcional y el dispositivo puede recibir mensajes de otras conversaciones antes del filtro local. Utiliza datos ficticios para probar el programa.

Al vincular el equipo se aplica la [política de WhatsApp](https://www.whatsapp.com/legal/privacy-policy). Cuando abres un enlace, el navegador contacta con el sitio elegido. Consulta las políticas de [Instagram](https://privacycenter.instagram.com/policy/), [Facebook](https://www.facebook.com/privacy/policy/), [YouTube](https://policies.google.com/privacy), [TikTok](https://www.tiktok.com/legal/page/row/privacy-policy/es) y [Vimeo](https://vimeo.com/privacy). El navegador puede conservar historial.

## Prototipo y arranque tradicional

Cuando eliges recordar una preferencia, Brote guarda en SQLite la cuenta o el nombre inferido del creador junto con la categoría. Puedes retirar la asociación en Ajustes. Los metadatos de los enlaces ya importados se conservan.

**Puedes probar Brote sin vincular WhatsApp.** La demostración se mantiene en memoria. Para importar tu historial, selecciona únicamente el TXT de tu conversación personal. El importador manual admite todos los remitentes del archivo elegido.

Solo en el pegado manual, el navegador extrae enlaces y hasta 240 caracteres de contexto por entrada. Desde la fase 1.1 también conserva la cuenta presente en la ruta y hasta 30 etiquetas de 64 caracteres antes del recorte. El posible creador se infiere del título guardado. La biblioteca guarda enlaces, títulos, categorías, notas, fechas, progreso y ajustes en `%LOCALAPPDATA%\BroteLocal` en Windows. El recordatorio y la fecha del último aviso quedan en el almacenamiento del navegador.

Baileys es un cliente no oficial. Un dispositivo vinculado puede recibir información de varias conversaciones antes de que Brote filtre los mensajes. Los archivos de sesión permanecen en el equipo. Pausar la conexión detiene la lectura. Para revocar el acceso, desvincula el dispositivo en WhatsApp desde el teléfono.

El panel local requiere un [código de un solo uso](FASE_23.md) generado en la consola. Protege el acceso a esa ventana y evita compartir capturas. Los archivos se guardan sin cifrado propio. Usa un perfil de Windows de confianza. Abrir un reel comunica tu visita a Instagram. El navegador puede guardar historial.

Nunca compartas la carpeta de datos, exportaciones de chats, códigos QR ni capturas con enlaces personales. Para informar de fallos utiliza datos inventados. Antes de una beta hay que revisar la eliminación de datos, copias de seguridad y acceso desde el mismo equipo.

## Modalidades y retención

**Brote local** es el inicio predeterminado. Pegar enlaces o importar un TXT no requiere credenciales de WhatsApp. Si ya existía una sesión, sus archivos permanecen intactos al iniciar en local.

**Brote conectado** requiere activación en cada arranque y puede reutilizar la sesión. El vínculo abarca la cuenta. WhatsApp puede entregar tráfico de otras conversaciones al equipo. La sincronización general permanece desactivada. En 0.3.2, cada búsqueda confirmada puede solicitar hasta 50 mensajes anteriores del chat personal. El teléfono puede entregar contenido completo al conector. El importador de WhatsApp y TXT solo pasa URL normalizadas a la biblioteca. La URL puede contener un usuario o identificadores. No se eliminan metadatos guardados anteriormente. El instalador utiliza autenticación en memoria y permite guardar la biblioteca sin cifrado en BrotePreview31. Puede omitir mensajes durante la vinculación o desconexión. Recupera esos enlaces mediante TXT.

El protocolo requiere identidad y claves para mantener la sesión. Baileys también puede conservar asociaciones de identificadores y registros message-secret vinculados a chat, remitente y mensaje para funciones como reacciones cifradas. No equivalen al texto del chat. Según Auth.d.ts carecen de caducidad general por antigüedad. Algunos registros efímeros expiran al consultarse. Esta fase no limpia archivos existentes ni garantiza una reducción concreta de disco.

### Contrato de 2.2 · prototipo aislado

El [laboratorio DPAPI](FASE_22.md) usa datos ficticios y la protección del usuario actual de Windows. La sesión real de Brote conectado conserva el almacenamiento anterior sin cifrado propio. La retirada y la recuperación descritas aquí siguen pendientes de integración.

- Separar la biblioteca del directorio de cada vínculo. Excluir sesiones, archivos auxiliares y QR de exportaciones, respaldos de biblioteca y registros. Mantener QR solo en memoria durante la vinculación.
- Conservar la biblioteca hasta que el usuario decida retirarla. Mantener la sesión protegida mientras quiera reutilizarla. Pausar conserva la sesión. Ofrecer revisión de sesiones inactivas sin borrado automático.
- Inventariar por tipo, cantidad y tamaño sin mostrar nombres, contenido ni identificadores. Probar un almacén protegido con datos sintéticos y validar recuperación tras fallos antes de cualquier migración.
- Para retirar un vínculo, detener reconexiones y esperar escrituras, confirmar revocación desde el teléfono y pedir autorización específica para retirar la carpeta completa seleccionada con sus auxiliares. Validar ruta, rechazar enlaces del sistema y verificar el resultado. Ante dudas o fallos, detenerse e informar. Nunca purgar claves individuales por edad o extensión. Tratar copias anteriores por separado y preservar SQLite y respaldos.

El [inventario de la biblioteca](FASE_24.md) incluye las preferencias y las revisiones históricas. El respaldo cifrado y la vista previa de eliminación solo existen en pruebas aisladas. El panel actual no realiza estas operaciones.
