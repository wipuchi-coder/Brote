# Fase 0 · conservación de Brote

Alcance acordado el 14 de diciembre de 2026 — conservar el prototipo y documentar su procedencia en Git local. Quedan fuera la publicación, la firma con claves personales, el registro oficial y los cambios funcionales.

## Trabajo realizado

1. Se registraron los 15 archivos previos en el primer commit de main. Se excluyeron dependencias y bases de prueba.
2. Se calcularon las huellas SHA-256 de esa captura. El README y .gitignore posteriores cambian para incorporar la documentación y reforzar las exclusiones.
3. Se documentaron la autoría declarada, las decisiones, la asistencia de IA y los límites de las pruebas. Se prepararon plantillas para una futura beta.
4. La etiqueta local v0.1.0 identifica el conjunto documentado. No se configuró ningún remoto.

## Cómo comprobar el estado

Desde la raíz del proyecto en PowerShell, ejecuta:

```powershell
git status --short --branch
git log --oneline --decorate
git fsck --full
git remote
npm.cmd test
```

Para verificar los bytes originales sin cambiar la copia de trabajo, ejecuta este comando desde la raíz con Node.js instalado:

```powershell
node --input-type=module -e "import {execFileSync as git} from 'node:child_process';import {createHash} from 'node:crypto';const rows=git('git',['show','v0.1.0:docs/BASE-SHA256.txt']).toString().trim().split(/\r?\n/);for(const row of rows){const [hash,path]=row.split('  ');const data=git('git',['show','2b9342f7ae4525fcaf2522d00d3de6b8dfa36a47:'+path]);if(createHash('sha256').update(data).digest('hex')!==hash)throw Error(path)}console.log(rows.length,'archivos verificados')"
```

Se esperan 15 coincidencias y 13 pruebas correctas. El repositorio está en una ruta de OneDrive. La sincronización que pueda tener configurada el equipo es independiente de Git. No se modificó esa configuración. Una copia local no constituye una prueba independiente de fecha ni sustituye un respaldo externo.
