# Categorías personalizadas
1. Migrar en transacción y conservar la etiqueta histórica junto al ID. Leer v1 sin sobrescribir hasta guardar.
2. Usar el catálogo activo en Hoy y Biblioteca. Evitar que las sugerencias recuperen temas eliminados.
3. Probar con datos ficticios, revisar el diff y validar Windows antes de integrar.

## Resultado
Implementado en Web y Windows. En Biblioteca abre Gestionar categorías. En Hoy selecciona + Nueva categoría… para crear y asignar en un paso. Las palabras clave se aplican a nuevas importaciones. Eliminar devuelve los vídeos a Por clasificar y olvida las preferencias de creador afectadas.

SQLite conserva reels.category por compatibilidad y sincroniza category_id mediante disparadores. El formato experimental de instantáneas de laboratorio pasa a v2 con cinco tablas. La clave web continúa en v1. La migración se comprobó con datos ficticios.

Validación local completada con npm test (106 de 106), npm run build:web-demo y revisión del diff. La integración requiere Windows en verde.
