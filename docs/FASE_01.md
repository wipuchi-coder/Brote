# Fase 0.1 · Identidad de Git y firma local

El 14 de diciembre de 2026 se conservó el historial de la fase 0. Los commits 2b9342f y 22a8109 y la etiqueta v0.1.0 mantienen sus identificadores originales y siguen sin firma. El primer commit firmado incorpora este documento.

## Respaldo anterior al cambio

Se creó un paquete Git completo y se restauró en un repositorio de prueba. Se compararon las referencias y se comprobó la integridad con git fsck. La copia independiente del árbol de trabajo está en `%LOCALAPPDATA%\BroteFirma\respaldo-fase0`. Incluye Brote.bundle, config.inicial y SHA256.txt. No contiene las bases de prueba ignoradas, las sesiones de WhatsApp ni la clave de firma creada después.

SHA-256 de Brote.bundle

`3550CEB38DD2E434C6C354764E6339125150B28867541FAC8E48ECA44B94930E`

Para recuperar la versión inicial en una carpeta nueva desde PowerShell, sin reemplazar el proyecto actual, usa estos comandos desde la raíz de Brote.

```powershell
$bundle = "$env:LOCALAPPDATA\BroteFirma\respaldo-fase0\Brote.bundle"
Get-FileHash -Algorithm SHA256 -LiteralPath $bundle
git bundle verify $bundle
git clone --branch main $bundle ..\Brote-restaurado
```

## Firma de los cambios siguientes

La configuración local utiliza la dirección noreply basada en el ID de wipuchi-coder y firma los nuevos commits y etiquetas con una clave SSH Ed25519 dedicada. La clave se generó sin contraseña adicional para la firma automática. El directorio local está restringido al usuario de Windows. Cualquier proceso que se ejecute con sus permisos podría firmar. No compartas la carpeta de firma.

Huella pública de la clave

`SHA256:tCy/Q/kUPvKbdyb5G6uM9IohcML187hFCQ9mpARwW5w`

Comprueba el commit actual con `git verify-commit HEAD`. Git usa la lista local de firmantes autorizados. La verificación en GitHub requiere registrar allí la parte pública como clave de firma. Esta fase no modifica la cuenta ni publica el historial.
