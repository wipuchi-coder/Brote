# Seguridad y comunicación de incidentes

La distribución de escritorio está en revisión. Consulta la [política de firma](docs/SIGNPATH.md). El conector opcional utiliza un cliente no oficial. Consulta [privacidad](docs/PRIVACIDAD.md).

Ante una posible exposición de la sesión, pausa el conector y desvincula el dispositivo desde el teléfono. Protege el acceso al equipo. No adjuntes archivos de sesión a un informe.

Comunica los fallos de seguridad en privado al responsable del proyecto. Incluye versión, impacto y pasos de reproducción con datos ficticios. Evita publicar detalles sensibles en incidencias abiertas. El canal privado de contacto para terceros está pendiente de definición antes de la beta.

## Límites actuales

- El panel local requiere un [código de un solo uso](docs/FASE_23.md) generado en la consola. Protege el acceso a esa ventana y evita compartir capturas. Usa un perfil de confianza. Brote local admite TXT y pegado manual sin vinculación.
- En Brote conectado, el vínculo abarca la cuenta. El filtrado reduce los datos procesados. Pausar conserva la sesión. El [laboratorio DPAPI](docs/FASE_221.md) sigue separado del almacenamiento real.
- La cobertura de pruebas usa datos sintéticos. La compatibilidad de una cuenta activa y la seguridad frente a procesos del mismo usuario requieren validación específica.

## Antes de informar de un incidente

Detén la reproducción si necesitas una cuenta, un chat o una credencial real. Guarda en privado la versión afectada, el efecto observado y un ejemplo inventado. Excluye claves, códigos QR, volcados, archivos de sesión, rutas personales, capturas y copias de la biblioteca. Si aún no tienes un canal privado acordado, conserva el informe hasta disponer de uno.

Antes de compartir un cambio revisa también el historial. Añadir una ruta a .gitignore no elimina versiones ya confirmadas. Ante una exposición, detén la publicación y coordina la revocación con el responsable antes de modificar el historial.
