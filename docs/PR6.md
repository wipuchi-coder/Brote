# PR 6 · Copia de biblioteca
Base 3039d5b. Contrato por lista de campos permitidos, SHA-256, vista previa y restauración con comprobación de cambios concurrentes. Combinar conserva los datos del destino. Reemplazar requiere descargar y volver a seleccionar la copia previa. Riesgos principales: cuota, fechas, relaciones entre categorías, tareas y vídeos, datos privados en notas. Validar sintéticos en ambos sentidos, 597, 1000 y 10000 vídeos, Edge a 390 px y escritorio, suite completa y CI sin generar ejecutables.

## Contrato implementado

El sobre contiene format, createdAt en UTC, data y sha256. La huella se calcula en hexadecimal sobre los bytes UTF-8 de JSON.stringify del sobre sin sha256, con el orden de las claves original. Se valida de nuevo en el adaptador. El archivo se nombra con la fecha local. La huella detecta corrupción accidental y no autentica el origen.

Se exportan campos explícitos de biblioteca. Las fechas de finalización son días locales ISO. Se preservan asociaciones por ID de categoría y se reconstruyen las referencias de tareas, revisiones y votos por URL. Las preferencias de creador se remapean al nombre local en Windows. Combinar preserva categorías equivalentes y evaluaciones locales. Reemplazar conserva la información de Windows cuando pasa por la demo. La demo mantiene su plan simplificado. Se excluyen credenciales y ajustes arbitrarios.

## Validación

Pruebas de esquema, corrupción, cuota, reversión en SQLite, caducidad de sesión, revisión obsoleta, colisiones y restauración cruzada. En Edge se descargaron y volvieron a seleccionar archivos con 597, 1000 y 10000 vídeos sintéticos. Recorrido Web a Windows y vuelta con comprobación de igualdad tras exportar desde Windows y volver a restaurar en Web. Se usaron perfiles temporales, SQLite en memoria, escritorio 1280 × 850 y móvil 390 × 844. No se generaron ejecutables.

El archivo tiene un límite de 32 MB. La ruta autenticada de restauración admite 33 MB para incluir los datos de control. Las demás operaciones conservan sus límites. El límite efectivo en Web depende de la cuota. La copia no está cifrada. Una nota escrita por el usuario puede contener información privada.
