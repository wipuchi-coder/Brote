# Cómo contribuir a Brote

El material propio se rige por [Apache 2.0](LICENSE). Revisa también [NOTICE](NOTICE) y la [política de firma](docs/SIGNPATH.md).

1. Describe el problema con un caso ficticio reproducible y acuerda el alcance.
2. Trabaja en una rama breve. Documenta el cambio, su responsable y la asistencia de IA utilizada.
3. Usa Node.js 24 y el archivo de bloqueo. En una copia limpia, instala con `npm.cmd ci --ignore-scripts`.
4. Ejecuta `npm.cmd test` y comprueba la interfaz con `node server.js --prueba` en http://127.0.0.1:3782/.
5. Revisa el diff y actualiza el historial de cambios. Excluye datos de usuarios, QR y sesiones.

No se aceptan contribuciones externas hasta habilitar el proceso de revisión. Toda propuesta externa requiere revisión humana antes de su incorporación.

## Flujo propuesto para las próximas fases

- Mantén `main` en un estado comprobable. Crea una rama por tarea desde una base limpia, por ejemplo `git switch -c codex/mejora-importador` cuando trabajes con Codex.
- Agrupa cada cambio con sus pruebas. Usa mensajes concretos como `fix(importacion): conservar la fecha al reimportar`. Separa cambios independientes y evita dividir una tarea solo para aumentar el contador.
- Prepara archivos por nombre. Revisa `git diff --cached` y `git diff --cached --check` antes de confirmar. Si firmas, comprueba `git verify-commit HEAD`.
- Cuando exista un remoto autorizado, abre un borrador de pull request con la plantilla. Explica la necesidad, los límites y la evidencia. Identifica la autorrevisión cuando trabajes solo. Conserva los commits mediante integración con commit de merge.
- Para cambios en WhatsApp usa dobles. Para bases y credenciales emplea datos ficticios. La suite utiliza Windows para ejercitar DPAPI. El modo de prueba desactiva la conexión real.
- Actualiza la sección sin publicar del [historial](CHANGELOG.md). Una fase no requiere una versión nueva. Reserva etiquetas anotadas y firmadas `vX.Y.Z` para entregas aprobadas. Conserva la etiqueta histórica v0.1.0.

El [flujo de pruebas](.github/workflows/pruebas.yml) está preparado para cambios en main, propuestas hacia main y ejecución manual. La activación remota, las reglas de rama y las publicaciones se decidirán por separado.
