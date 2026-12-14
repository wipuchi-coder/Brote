# Hoja de ruta

**Estado actual** · [Preparación local para GitHub](docs/FASE_02.md). La fase 2.2.2 está en pausa. La creación de un remoto privado y la apertura pública son decisiones separadas pendientes de autorización.

| Fase | Entrega | Criterio de cierre |
|---|---|---|
| 0 · Trazabilidad | Historial local y documentación | Verificar las 15 huellas, la etiqueta y las pruebas |
| 1 · Clasificación | Reglas por creador y edición por lotes | Comparar aciertos y elementos sin tema con un conjunto etiquetado |
| 2 · Privacidad | Revisar sesión, acceso local y almacenamiento | Documentar riesgos y probar las correcciones con datos ficticios |
| 3 · Instalación | Prototipo instalable en Windows | Probar instalación, actualización y desinstalación en un equipo limpio |
| 4 · Beta privada | Prueba voluntaria de una semana | Recoger resultados de importación, clasificación y tareas completadas |
| 5 · Presentación pública | Repositorio y demostración | Aprobar licencia, atribuciones, privacidad y publicación |

Las fases posteriores son propuestas. No hay fechas de lanzamiento comprometidas.

## Fase 2 · desarrollo privado

- 2.0 · Auditoría cerrada.
- 2.1 · SEC-01 implementado con pruebas aisladas. Brote local arranca sin credenciales de WhatsApp. Brote conectado es opcional y filtra recepción en directo. Queda pendiente verificar la entrega en un entorno autorizado.
- 2.2 · [Laboratorio DPAPI](docs/FASE_22.md) implementado y probado con sesiones ficticias. Integración y migración reales pendientes de autorización.
- 2.2.1 · [Ensayo de 30.000 registros](docs/FASE_221.md) entre procesos supervisados. Antes de integrar, comparar almacenamiento incremental y validar un reinicio sin supervisor.
