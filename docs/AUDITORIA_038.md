# Auditoría de distribución 0.3.8

Alcance local de Windows x64. Conservar 0.3.7, no cambiar cuentas ni publicar. Los cambios de versión separan los binarios de la biblioteca existente.

- [x] Comparar ZIP y dependencias de 0.3.7 con instalación limpia. Revisar permisos, scripts y licencias.
- [x] Fijar Node por versión, firma y hash. Actualizar Baileys y validar el árbol.
- [x] Empaquetar con inventario, pruebas de integridad y sumas externas.
- [x] Probar en aislamiento y documentar límites, firma y requisitos antes de publicar.

Riesgos principales. Las comprobaciones en línea pueden detener la compilación. Una firma del registro no garantiza la seguridad del código. No usar datos personales ni asociar WhatsApp.

## Dictamen del 15 de diciembre de 2026

Candidato local. Mantener en revisión antes de publicar. El ejecutable local 0.3.7 con SHA-256 03C5E85584F494F7A442A8C926666AF4D4AE06887535693CA691232CBE9F33DA corresponde a la captura con cinco alertas. Su ZIP embebido coincide con el archivo vecino. Los 1.661 archivos bajo node_modules coincidieron con npm ci --ignore-scripts en otra carpeta, incluidos los lanzadores de npm. No se verificó la copia remota ni se reconstruyó el código nativo original. Las detecciones siguen sin explicación confirmada.

## Componentes y cadena de construcción

- Se actualizó Baileys 7.2.2 a 7.2.3 conservando qrcode 1.5.4 y los demás paquetes bloqueados. Se mantuvo el identificador interno privado brote-local 0.1.0, independiente de la versión del instalador. npm audit indicó cero vulnerabilidades conocidas antes y después. npm audit signatures verificó las 76 firmas del registro y 12 acreditaciones adicionales. No equivale a una revisión manual de cada línea.
- Node x64 24.19.0 se sustituyó dentro del producto por [24.24.0 LTS de seguridad](https://nodejs.org/en/blog/release/v24.24.0). Origen y [sumas oficiales](https://nodejs.org/dist/v24.24.0/SHASUMS256.txt), certificado OpenJS válido y licencia con hash fijado. Se conserva la instalación global. El proceso de construcción necesita un npm y un compilador de confianza en Windows. La prueba local utilizó npm 11.17.0 y la caché de Node previamente verificada.
- El control previo exige el registro oficial y SHA-512. Se omiten scripts de instalación de Baileys y protobufjs, y los accesos de consola generados por npm. Se comprueban el árbol, avisos, archivos sensibles por nombre y ejecutables inesperados. La inspección por nombre no detecta todos los posibles secretos. El lanzador limpia variables de Node que afectan a carga de módulos, TLS y proxy.
- El inventario registra paquetes, identificadores de licencia, avisos y archivos. Se observaron MIT, BSD-3-Clause, ISC, Apache-2.0, BlueOak-1.0.0 y 0BSD. baileys-core 0.6.1 contiene dos módulos WebAssembly y THIRD_PARTY_LICENSES.md para las bibliotecas Rust. Su paquete declara MIT sin un LICENSE independiente. Revisar la atribución propia y las obligaciones de terceros antes de redistribuir. Conservar los avisos y LICENSE-node. En esta auditoría LICENSE aún declaraba uso privado. Posteriormente se eligió [Apache 2.0](../LICENSE). Falta revisar los avisos de terceros para la distribución final.
- El instalador compara los archivos con el ZIP al instalar y al volver a abrir desde el instalador. Ejecutar Brote.exe directamente omite este control. No protege contra la sustitución simultánea de instalador y sumas. La carpeta 0.3.8 es independiente pero la biblioteca opcional continúa en BroteDemo036, sin cifrado propio.
- GitHub Actions mantiene permisos de lectura y acciones fijadas a commits. El flujo ejecuta las nuevas verificaciones en Windows. No se ejecutó en remoto. El árbol local tiene cambios sin confirmar y archivos nuevos necesarios para el producto. Antes de publicar, incluirlos en una revisión y compilar desde un checkout limpio. No distribuir el directorio de pruebas ni la carpeta .verificacion completa.

## Repetición en PowerShell desde la raíz

Usar una copia limpia, sin datos personales, con Node 24.24.0, npm, .NET Framework y acceso a los orígenes oficiales. Detenerse ante cualquier salida distinta de cero.

~~~powershell
npm.cmd ci --ignore-scripts --no-audit --no-fund
npm.cmd test
$folder = powershell.exe -NoProfile -File desktop/build.ps1 | Select-Object -Last 1
if ($LASTEXITCODE -or !$folder) { throw 'Compilación incompleta' }
powershell.exe -NoProfile -File desktop/check.ps1 -Folder $folder
if ($LASTEXITCODE) { throw 'Pruebas incompletas' }
Get-Content "$folder/SHA256SUMS.txt"
& "$env:ProgramFiles\Windows Defender\MpCmdRun.exe" -Scan -ScanType 3 -File "$folder\Instalar-Brote.exe" -DisableRemediation
~~~

En la ejecución local pasaron node --test test/*.test.js (91), después node --test test/distribution.test.js (1), build.ps1, check.ps1 y Defender, con código 0. El inventario coincidió en 1.678 archivos. Se rechazaron reemplazo, cambio de un byte, cambio de nombre y archivo adicional. El panel en memoria sirvió la página con 200, denegó el acceso sin autorización con 401 y cerró. El constructor del lanzador se probó sin mostrarlo. Se mantuvo WhatsApp desconectado. Las pruebas de integridad dejan copias locales aisladas.

## Candidato y próximos controles

Carpeta local .verificacion/Brote-0.3.8-candidato. Usar SHA256SUMS.txt para contrastar los tres archivos. El SHA-256 de Instalar-Brote.exe es 5DDB895F3B8D14C3CF2D9B12EAEDF3E06DF5EC8F9248B51ABBF66DEDD11463B1. Cada compilación puede cambiar el hash. Las sumas deben verificarse por un canal de confianza.

1. Resolver licencia y avisos. Probar la experiencia gráfica completa, rutas largas, coexistencia y cierre en Windows limpio con datos ficticios. Validar WhatsApp por separado con autorización.
2. Elegir distribución. Para Store preparar MSIX y probar persistencia. Para Authenticode firmar primero el lanzador, después generar el paquete y firmar el instalador con sello de tiempo. Verificar ambas firmas, regenerar las sumas finales y repetir las pruebas sobre el archivo definitivo. No se instalaron certificados.
3. Solicitar revisión a Arctic Wolf, Elastic, SecureAge, SentinelOne y Trapmine según la [guía de VirusTotal](https://docs.virustotal.com/docs/false-positive). Indicar el hash original y describir la función local. No presentar el resultado como falso positivo confirmado. No compartir datos ni muestras sin autorización.
4. Con aprobación expresa, publicar solo artefactos finales revisados, avisos e instrucciones. Comprobar el hash de la descarga pública. No recomendar exclusiones de antivirus ni desactivar protecciones.
