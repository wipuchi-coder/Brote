# Code signing policy

**Estado de Brote**. La distribución del instalador está en pausa. No hay solicitud aprobada ni certificado de SignPath Foundation. La firma CMS separada del manifiesto 0.3.8 es local. No acredita la identidad del editor ante Windows.

| Responsabilidad | Asignación aprobada |
|---|---|
| Propiedad | Holger Andrés Meneses Jaramillo |
| Mantenimiento y revisión | wipuchi-coder |
| Aprobación de firmas | Exclusivamente Holger Andrés Meneses Jaramillo, manualmente y con 2FA |
| Asistencia técnica | Codex bajo supervisión humana, sin facultad para aprobar firmas |

El titular confirma 2FA. Verificar su aplicación en ambas plataformas al habilitar el servicio. Toda contribución externa requiere revisión humana. Cada solicitud de firma requiere aprobación manual de una persona autorizada. Los cambios en scripts de compilación, dependencias y flujos de CI se revisan como código de producción.

Consulta [privacidad y servicios externos](PRIVACIDAD.md), [seguridad](../SECURITY.md), [licencia](../LICENSE) y [atribuciones](../NOTICE). No compartas sesiones, bases de datos, chats ni datos personales en incidencias, pruebas o paquetes.

## Evaluación antes de solicitar la firma

La [política de SignPath Foundation](https://signpath.org/terms) es la referencia. La [solicitud](https://signpath.org/apply) queda pendiente. Esta evaluación se basa en el árbol local, sin revisar permisos ni visibilidad de cuentas.

| Área | Evidencia y acción pendiente |
|---|---|
| Licencia | [Apache 2.0 está aprobada por OSI](https://opensource.org/license/apache-2.0). El proyecto elige esta licencia sin doble licencia comercial. Revisar derechos sobre cada aporte, la asistencia de IA y las licencias de los componentes incluidos, especialmente baileys-core y su WebAssembly. Resolver el aviso MIT propio que no figura como archivo separado. No incluir componentes privativos ajenos a las excepciones de la política. |
| Proyecto y publicación previa | El equipo debe controlar el repositorio, mantenerlo y documentar la funcionalidad en la página de descarga. Identificar el repositorio público y aportar evidencia verificable de la distribución previa de Brote para Windows en formato EXE. Confirmar que SignPath acepta esa evidencia si la descarga se retiró. No reactivar una descarga en revisión para cumplir este punto. |
| Seguridad | La fundación excluye malware y programas potencialmente no deseados. Las seis alertas del candidato requieren investigación. No hay una regla constatada que convierta un contador de VirusTotal en certificación. Revisar el comportamiento en Windows limpio y documentar resultados. Habilitar un canal privado de seguridad y concretar versiones soportadas como mejoras del proyecto. |
| Privacidad y desinstalación | La guía de escritorio incluye instrucciones de retirada. Revisar todos los destinos de red, avisos de instalación y opciones. Para transferencias de datos a sistemas no elegidos por el usuario, la fundación exige explicar el envío, mostrar la política durante la instalación y permitir desactivarlo. Advertir cualquier cambio de configuración. |
| Equipo | Confirmar MFA de todos los miembros en GitHub y SignPath. Verificar que los permisos efectivos coinciden con la matriz aprobada. Asegurar revisión de cambios externos y aprobación manual de cada firma. El equipo debe colaborar en la investigación de incidentes. |
| Página principal y descargas | Mantener el enlace “Code signing policy” del README y añadirlo a cada página de publicación y descarga. Al obtener el servicio, incluir el crédito exigido con enlaces a SignPath.io y SignPath Foundation, los roles confirmados y la política de privacidad. Evitar atribuir un patrocinio inexistente. |

## Preparación técnica de la compilación

1. Incluir en la revisión todas las fuentes y scripts necesarios, también los nuevos archivos sin seguimiento. Verificar el historial y el contenido del árbol antes de abrirlo. Excluir datos de usuario, bases SQLite y auxiliares, QR, sesiones y material privado de firma. La lista de exclusión de Git no protege archivos ya registrados. Utilizar una copia limpia del commit elegido y datos sintéticos.
2. El flujo [pruebas.yml](../.github/workflows/pruebas.yml) usa Windows alojado por GitHub, acciones fijadas, permisos de lectura y pruebas. No envía binarios a SignPath. Comprobar primero el flujo remoto desde el commit revisado. Reservar la firma para referencias protegidas, sin firmar propuestas externas ni exponer credenciales a sus tareas.
3. La [integración con GitHub](https://docs.signpath.io/trusted-build-systems/github) requiere que todos los trabajos previos a la solicitud OSS usen ejecutores alojados por GitHub. Guardar el artefacto sin firmar en Actions y remitir su identificador mediante la integración autorizada. Conservar el vínculo entre commit, ejecución, artefacto y aprobación. Usar únicamente los archivos previstos, nunca todo el directorio de pruebas.
4. La exigencia es una compilación verificable desde las fuentes. La identidad byte por byte no está demostrada. Para evaluarla, fijar compilador y herramientas, normalizar orden y fechas del ZIP y comparar dos compilaciones limpias sin firma. Registrar diferencias sin confundirlas con la verificación de origen.
5. Antes de firmar, definir AssemblyProduct como Brote y una única versión de producto en desktop/Launcher.cs y desktop/Setup.cs. Los metadatos están declarados y check.ps1 los valida. Comprobar ProductName y ProductVersion de ambos EXE y exigirlos en la configuración de SignPath. Firmar únicamente binarios propios. Mantener intacta la firma original de Node.js. Concretar con SignPath la secuencia de firma del lanzador, empaquetado y firma del instalador con ZIP embebido.
6. Validar licencias, inventario, firmas y hashes tras el empaquetado definitivo. Conservar separados el candidato histórico y la versión final. Revisar entonces la apelación con el hash de los bytes definitivos y el enlace público. Las muestras y las comunicaciones externas requieren aprobación previa.
