# Brote 0.3.4 · Entrega privada

- [x] Recuperar los enlaces visibles sin reiniciar el proceso. Verificar unicidad, integridad SQLite y coincidencia de la copia local. Solo se reconstruyen las URL, sin conversaciones, notas, fechas originales ni credenciales.
- [x] Reconocer la biblioteca al abrir. Permitir conservar una sesión temporal cuando no exista otra base. Evitar reemplazos y advertir antes de salir.
- [x] Separar altas del historial y en directo, indicar lotes y mensajes revisados sin guardar su contenido. El total histórico disponible es desconocido.
- [x] Mejorar reglas locales para títulos aportados por la persona. Sin consultas externas ni clasificación inventada para URL opacas.
- [x] Verificar recuperación, contadores, cancelación y paquete con datos ficticios. No instalar ni publicar. La aplicación abierta conserva su versión y su modo temporal.

Validación local con 48 pruebas de persistencia, acceso, enlaces, WhatsApp, clasificación y revisión. El instalador se extrajo en un directorio aislado y se comprobó el lanzador. La reconexión real con esta versión queda pendiente del cambio de aplicación. El guardado desde memoria requiere un volumen compatible con enlaces físicos y una ruta de destino libre.
