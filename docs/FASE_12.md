# Fase 1.2 · Simulación temática del 14 de diciembre de 2026

El objetivo es comparar señales de 14 temas sin modificar la biblioteca. Ejecuta `npm.cmd run simular` desde la raíz del proyecto. El comando abre una transacción SQLite de solo lectura, sin iniciar la aplicación, programar tareas ni consultar servicios externos. Muestra únicamente recuentos. El motor de importación y las preferencias del panel siguen intactos.

## Cómo interpretar los puntos

El diccionario experimental parte de las ocho categorías iniciales y añade IA y automatización, ciberseguridad, sistemas y redes, empleo, negocios y educación. Usa las reglas base del código, independientes de las personalizaciones del panel. La expresión inteligencia artificial pasa al tema especializado dentro de la simulación.

Una decisión manual se conserva. Cada término aporta una vez por categoría. Se priorizan expresiones largas frente a sus fragmentos. Una expresión vale 40 puntos, un hashtag 30, una palabra específica 20 y una genérica 5. El motor admite una etiqueta propia identificada (100) o una regla de creador aportada expresamente (80). El simulador no presupone ninguna de las dos, porque el historial no acredita el origen de las etiquetas ni las preferencias por creador.

El motor devuelve el desglose por tema en ranking. Una sugerencia requiere al menos 20 puntos y una ventaja mínima de 15 sobre el segundo tema cuando existe. Con menos de 20 se indica señal débil. Una ventaja insuficiente genera ambigüedad. Los valores son heurísticos y no representan probabilidades.

## Primera ejecución

De 83 entradas, 50 estaban pendientes. La tabla auxiliar de metadatos aún no existía y se aprovecharon los títulos disponibles. Hubo 26 sugerencias, 3 casos ambiguos, 4 débiles y 17 sin señal. De los 15 casos con varios temas, no todos fueron empates.

| Tema | Sugerencias |
|---|---:|
| Empleo y desarrollo profesional | 7 |
| IA y automatización | 6 |
| Programación | 5 |
| Ciberseguridad | 4 |
| Sistemas operativos y redes | 2 |
| Finanzas | 1 |
| Negocios y emprendimiento | 1 |

La cobertura potencial sería 59 de 83 si se aceptaran todas. Falta revisión humana para medir precisión. Ninguna sugerencia se aplicó. Se verificó la misma huella SHA-256 de la biblioteca antes y después. Las 20 pruebas pasaron con npm.cmd test. La fase 1.3 podrá presentar las razones por enlace para revisión individual.
