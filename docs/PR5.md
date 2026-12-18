# PR 5 · Biblioteca
Base d524a39. Medir en Edge con datos ficticios antes y después. Compartir consultas, selección y prioridades entre adaptadores, mantener una sola página en el DOM y confirmar lotes atómicos. Proteger progreso, aislar las bibliotecas y vigilar el coste de obtener el estado completo. Verificar escritorio, 390 px, pruebas, build estático y CI Windows.

## Decisiones y resultados

Se filtra el estado en memoria, se conserva la selección por URL normalizada y se reutilizan las filas visibles sin cambios. El tamaño por defecto es 24, con opciones 12 y 48. La vista automática es compacta con más de 100 vídeos. Se guarda solo la preferencia visual en brote:view. La selección dura mientras se permanece en Biblioteca. La asignación por lote usa una transacción en Windows y una escritura en la demo. Las prioridades se guardan por identificador de categoría, manteniendo las tareas completadas y rellenando los huecos con otros temas. El importador mantiene la confirmación visible.

## Medición en Edge

Datos ficticios, perfil temporal por caso, Web estática en localhost y panel de Windows con SQLite en memoria. Ventana 1280 × 850. Se prepararon las bibliotecas antes del cronómetro. Medición desde el clic hasta el segundo requestAnimationFrame. Apertura única y mediana de cinco clics consecutivos. Antes se añadían 40 tarjetas con Ver más. Ahora Siguiente sustituye una página de 24 filas compactas. Son recorridos distintos, no una medición de la misma cantidad de vídeos ni una garantía de latencia.

| Vídeos | Abrir Web antes → después (ms) | Abrir Windows (ms) | Avanzar Web (ms) | Avanzar Windows (ms) |
|---:|---:|---:|---:|---:|
| 597 | 27 → 16 | 20 → 15 | 22 → 23 | 58 → 22 |
| 1.000 | 23 → 17 | 22 → 17 | 22 → 23 | 63 → 22 |
| 10.000 | 74 → 19 | 27 → 18 | 33 → 22 | 66 → 22 |

Después de cinco avances quedaron 24 filas frente a 240 tarjetas. Los cambios de 1 ms se encuentran dentro de la variación esperable entre fotogramas. El estado completo todavía se obtiene al actualizar Windows y localStorage serializa toda la biblioteca al guardar. La paginación limita el DOM, no el volumen persistido.

## Verificación

Edge en ambas versiones a 1280 y 390 px. Se confirmó la selección de 25 vídeos en dos páginas, creación en lote, filtros, tamaños, búsqueda de una nota guardada manteniendo la fila vecina, priorización y botón de importación visible en tres posiciones. Build estático con npm run build:web-demo. Suite de regresión con npm test y revisión del diff antes del PR. Se excluyen los ejecutables y las bibliotecas personales.
