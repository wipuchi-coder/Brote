# Fase 0.2 · preparación local para GitHub

## Línea base conservada

La rama main contenía 11 commits hasta `eb7c9efddaa13b8f92689b16f79d2e99dce03785`. Los dos iniciales y la etiqueta anotada v0.1.0 usan identidad local y carecen de firma. Los nueve siguientes tienen firma SSH válida contra la lista local y la misma dirección noreply con el formato de wipuchi-coder para autor y confirmante. Coincide con la configuración del proyecto. No se consultó ni modificó la cuenta.

Los 11 commits originales llevan la fecha 14 de diciembre de 2026. Se conservaron identificadores, fechas y atribuciones. La etiqueta apunta a 22a8109 y las 15 huellas de la [captura inicial](FASE_0.md) coinciden. El [historial](../CHANGELOG.md) distingue las fases de solo lectura.

## Revisión de privacidad

Se enumeraron 49 rutas y 100 objetos de contenido distintos alcanzables desde los 11 commits. Se buscaron archivos de sesión, bases, copias, exportaciones, credenciales reconocibles, rutas de usuario, correos, enlaces personales y formatos de tokens. Las coincidencias de direcciones en las pruebas fueron identificadores ficticios. Los nombres session-lab y session-load corresponden a código de laboratorio.

No se identificaron secretos mediante estas comprobaciones. La búsqueda por patrones puede omitir formatos no previstos. Antes de compartir, revisar la exposición voluntaria del nombre y alias del creador, las fechas, los metadatos de firma, el procedimiento de respaldo y las referencias al entorno local. La identificación pública y el uso de IA están descritos en [autoría](AUTORIA.md).

Git informó de cuatro objetos de contenido sin referencia durante la revisión inicial. No forman parte del historial de main ni de la etiqueta. No se inspeccionaron sus contenidos ni se eliminó ningún objeto. La revisión no abarca archivos personales, ignorados o externos al historial.

## Conservación y verificación

Se generó una copia Git de main y v0.1.0 fuera del árbol de trabajo, con su manifiesto SHA-256. La comprobación incluyó restauración en un repositorio temporal sin checkout, comparación de las referencias y de la lista de commits, y git fsck. El paquete conserva el historial. La configuración local de firma, las dependencias instaladas, la biblioteca y la sesión quedan fuera.

Para revisar la continuidad desde la raíz del proyecto, ejecuta en PowerShell

```powershell
git merge-base --is-ancestor eb7c9ef HEAD
git rev-list --count eb7c9ef
git rev-parse 'v0.1.0^{commit}'
git log --reverse --format="%h %G? %s"
git fsck --full
```

El primer comando debe terminar con código 0, el segundo devolver 11 y el tercero comenzar por 22a8109. Las firmas se evalúan con la configuración local de confianza.

## Antes de crear un remoto

1. Confirmar con el responsable la visibilidad y el nombre del repositorio. Para comprobar la atribución, cotejar la dirección noreply con la cuenta y registrar únicamente la parte pública de la clave como clave de firma si corresponde. La insignia Verified de GitHub sigue sin comprobarse.
2. Con autorización, usar un repositorio privado vacío y transferir main y la etiqueta histórica conservando los commits. Comprobar los identificadores en destino. Evitar compartir la carpeta de trabajo entera o el paquete de respaldo como adjunto.
3. Revisar permisos y disponibilidad de Actions antes de la transferencia. El flujo se ejecutará al enviar main si está habilitado. Comprobar en Windows el resultado de DPAPI antes de exigirlo como control de integración.
4. Antes de abrir el acceso público, decidir la licencia, revisar avisos de terceros, confirmar atribuciones y habilitar un canal privado de seguridad. El aviso era provisional en esta fase. La [licencia actual](../LICENSE) es Apache 2.0.

La fase 2.2.2 queda en pausa. Esta preparación no crea remotos, publicaciones, incidencias ni solicitudes de integración.
