# PR 4 · Importación local
Base ea8fa66. Procesar un origen cada vez en un worker, previsualizar y confirmar solo candidatos nuevos. Conservar tareas y datos existentes. Usar el mismo motor para navegador y SQLite sin alterar WhatsApp. La lectura HTML será textual, sin cargar documentos externos. Validar con muestras ficticias, cuotas, archivos grandes, Edge, suite y CI Windows. No compilar ejecutables.

## Implementación y comprobaciones

El diálogo compartido analiza en un worker los enlaces pegados, TXT, marcadores HTML y guardados de Instagram HTML o JSON. Los archivos permanecen en el navegador. La ruta manual-import recibe únicamente la selección, comprueba otra vez la identidad y guarda en una transacción SQLite o una escritura de localStorage. El flujo anterior de WhatsApp se mantiene separado. Se actualizó el gestor de categorías y la lista de recursos de distribución.

Se corrigió el tratamiento de la cuenta opcional al pegar enlaces sin autor. Se revisaron los cambios y se validaron las interfaces con Edge en perfiles temporales, la Demo Web estática bajo /Brote/ y el panel de Windows con SQLite en memoria. Se probó cancelar, revisar duplicados, asignar carpetas, editar el catálogo, filtrar y confirmar con datos ficticios. Se comprobó la vista estrecha de 390 px.

| Enlaces TXT | Web vista previa / total (ms) | Windows vista previa / total (ms) |
|---|---|---|
| 100 | 153 / 281 | 136 / 286 |
| 1000 | 235 / 365 | 235 / 380 |
| 10000 | 457 / 857 | 431 / 877 |

Una ejecución local por tamaño, con lotes acumulativos. El total incluye navegación hasta Biblioteca. El tiempo varía por equipo y tamaño de los registros. Validar con npm test, npm run build:web-demo y git diff --check. La compatibilidad de exportaciones queda limitada a las estructuras descritas en README y muestras sintéticas. No se resuelven redirecciones ni se abren ZIP. No se probó el instalador.
