# Verificación de Brote 0.3.8 y revisión de alertas

Mantener en revisión. La captura del usuario registra 6/65 detecciones para el SHA-256 5DDB895F3B8D14C3CF2D9B12EAEDF3E06DF5EC8F9248B51ABBF66DEDD11463B1. El análisis anterior de 0.3.7 corresponde a otro archivo.

## Comprobar sin ejecutar Brote

Usar una copia confiable del verificador y confirmar la huella pública por un canal independiente del sitio de descarga. Si falta esa referencia, una sustitución coordinada del paquete y del certificado podría pasar inadvertida. No importar el certificado ni cambiar la confianza del sistema.

Desde la raíz del proyecto en Windows PowerShell, con los cinco archivos juntos en la carpeta del candidato, ejecutar

~~~powershell
powershell.exe -NoProfile -File desktop/verify-038.ps1 -Folder .verificacion/Brote-0.3.8-candidato -Fingerprint 32AD4A50630F11F1209409EBFC1F82A54232ACDD98B6FE301DA428219471E0FA
~~~

El código 0 confirma que la firma separada SHA256SUMS.p7s corresponde a SHA256SUMS.txt y que coinciden el instalador, ZIP e inventario. Ante un error, detenerse. La firma CMS RSA-3072/SHA-256 no tiene sello de tiempo ni validación externa de identidad. El verificador comprueba la firma y la huella, sin evaluar cadena, revocación ni vigencia. No certifica ausencia de malware. El ejecutable permanece sin Authenticode.

El certificado autofirmado Brote - Manifiestos locales está en el almacén personal del usuario actual, con clave no exportable y vencimiento el 15 de diciembre de 2028. Brote-publico.cer solo contiene el certificado público. Si se pierde el perfil o se compromete el equipo, comunicar el cambio de clave por un canal independiente antes de distribuir nuevas firmas.

## Borrador para revisión de proveedores

Enviar por separado a Arctic Wolf, CrowdStrike Falcon, Sangfor Engine Zero, SecureAge, SentinelOne y Trapmine, únicamente con autorización. Usar el canal oficial de cada fabricante. No incluir sesiones, registros personales ni credenciales.

> Please review the detection of Instalar-Brote.exe, version 0.3.8, SHA-256 5DDB895F3B8D14C3CF2D9B12EAEDF3E06DF5EC8F9248B51ABBF66DEDD11463B1. This Windows installer contains a .NET launcher, a bundled Node.js runtime and a local web application for organizing study links. It installs per user and offers optional WhatsApp linking via Baileys. The executable is unsigned. A local Microsoft Defender scan reported no threats. We have not independently established the cause of your detection. Could you review the sample and advise whether any specific component or behavior requires remediation?

Referencia del informe en https://www.virustotal.com/gui/file/5ddb895f3b8d14c3cf2d9b12eaedf3e06df5ec8f9248b51abbf66dedd11463b1
