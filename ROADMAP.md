# Hoja de ruta

**Estado actual** · Desarrollo privado. Se autoriza distribuir únicamente la [demo de evaluación de Windows](docs/FASE_30.md) mediante un repositorio público separado. Pendientes validación en equipo limpio, instalación y actualización.

| Fase | Entrega | Criterio de cierre |
|---|---|---|
| 0 · Trazabilidad | Historial local y documentación | Verificar las 15 huellas, la etiqueta y las pruebas |
| 1 · Clasificación | Reglas por creador y edición por lotes | Comparar aciertos y elementos sin tema con un conjunto etiquetado |
| 2 · Privacidad | Revisar sesión, acceso local y almacenamiento | Documentar riesgos y probar las correcciones con datos ficticios |
| 3 · Instalación | Prototipo instalable en Windows | Probar instalación, actualización y desinstalación en un equipo limpio |
| 3.1 · [Vista previa privada](docs/FASE_31.md) | Instalador, vídeos y meta configurable | Validar equipo limpio y vinculación autorizada antes de ampliar el piloto |
| 4 · Beta privada | Prueba voluntaria de una semana | Recoger resultados de importación, clasificación y tareas completadas |
| 5 · Presentación pública | Repositorio y demostración | Aprobar licencia, atribuciones, privacidad y publicación |

Las fases posteriores son propuestas. No hay fechas de lanzamiento comprometidas.

## Fase 2 · desarrollo privado

- 2.0 · Auditoría cerrada.
- 2.1 · SEC-01 implementado con pruebas aisladas. Brote local arranca sin credenciales de WhatsApp. Brote conectado es opcional y filtra recepción en directo. Queda pendiente verificar la entrega en un entorno autorizado.
- 2.2 · [Laboratorio DPAPI](docs/FASE_22.md) implementado y probado con sesiones ficticias. Integración y migración reales pendientes de autorización.
- 2.2.1 · [Ensayo de 30.000 registros](docs/FASE_221.md) entre procesos supervisados. Antes de integrar, comparar almacenamiento incremental y validar un reinicio sin supervisor.
- 2.2.2 · [Almacenamiento incremental](docs/FASE_222.md) con 30.000 y 100.000 entradas ficticias. El conector real permanece sin cambios.
- 2.2.3 · [Compatibilidad y resistencia](docs/FASE_223.md) con Baileys sin conexión.
- 2.2.4 · [Diagnóstico de memoria](docs/FASE_224.md) con y sin Baileys. Pendientes aislar el consumo nativo a saturación y probar la custodia independiente de la huella de recuperación.
- 2.3 · [Acceso al panel](docs/FASE_23.md) con código temporal, bloqueo y pausa del conector.
- 2.4 · [Biblioteca y privacidad](docs/FASE_24.md) en laboratorio.
- 2.4.1 · [Recuperación entre procesos](docs/FASE_241.md) con recibos cifrados y hasta 30.000 enlaces ficticios.
- 2.4.2 · [Recuperación autónoma y ruta al piloto](docs/FASE_242.md) con selección tras reinicio, cuarentena y pruebas de espacio insuficiente. Próximo paso propuesto para Windows, demostración autónoma con ejemplos. Android se evaluará con enlaces compartidos voluntariamente.
