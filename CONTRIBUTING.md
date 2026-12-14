# Cómo contribuir a Brote

El desarrollo sigue siendo privado. Esta guía prepara la colaboración futura.

1. Describe el problema con un caso ficticio reproducible y acuerda el alcance.
2. Trabaja en una rama breve. Documenta el cambio, su responsable y la asistencia de IA utilizada.
3. Usa Node.js 24 y el archivo de bloqueo. En una copia limpia, instala con `npm.cmd ci --ignore-scripts`.
4. Ejecuta `npm.cmd test` y comprueba la interfaz con `node server.js --prueba` en http://127.0.0.1:3782/.
5. Revisa el diff y actualiza el historial de cambios. Excluye datos de usuarios, QR y sesiones.

No se aceptan contribuciones externas hasta definir las condiciones de licencia y colaboración.
