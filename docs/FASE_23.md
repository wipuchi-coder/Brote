# Fase 2.3 · Acceso al panel local

## Uso

Inicia Brote en una consola interactiva. Comprueba que la dirección del navegador coincide con la que muestra la consola. Pulsa Enter en esa consola e introduce los ocho dígitos en el panel. Cada código sustituye al anterior, dura dos minutos y se consume al entrar. Tras cinco intentos fallidos espera 30 segundos y genera otro. Evita compartir pantalla o guardar transcripciones de la consola.

Usa **Bloquear** antes de alejarte. Recargar exige otro código. Al cerrar la pestaña el navegador intenta avisar al servidor, pero el aviso puede perderse. Si necesitas asegurar la detención, usa Ctrl+C en la consola. El bloqueo pausa WhatsApp sin desvincularlo. Para reanudar la lectura, vuelve a entrar y activa la conexión.

## Decisiones y límites

- El servidor escucha en 127.0.0.1 y valida Host. Sirve recursos estáticos sin datos privados. Las operaciones requieren POST, origen exacto y JSON. Solo el inicio de sesión admite solicitudes sin sesión.
- Una sesión por proceso. Se genera un secreto aleatorio de 32 bytes que la pestaña conserva en memoria y envía en Authorization. Brote no lo incluye en la dirección, cookies ni almacenamiento persistente. Las respuestas indican no-store.
- Entrar de nuevo revoca la sesión previa. El servidor comprueba la vigencia antes y después de leer el cuerpo y antes de entregar la vinculación. La pestaña anterior puede mostrar información ya recibida hasta su siguiente comprobación, normalmente en diez segundos o al reactivarse.
- La actividad del usuario renueva el plazo de 20 minutos hasta un máximo de ocho horas. Las consultas automáticas no lo renuevan. El servidor también comprueba la caducidad cada segundo mientras está en ejecución. La planificación local continúa mientras el proceso esté abierto.
- Se confía en la consola, el navegador y la cuenta de Windows. Quien pueda usar esa consola puede generar códigos. El bloqueo no cifra archivos, revierte operaciones completadas ni protege frente a programas con acceso directo a la biblioteca. DPAPI sigue en laboratorio.

## Validación reproducible

Ejecuta `node --test test/panel-access.test.js` para simular los límites temporales, los intentos fallidos, la sustitución de sesión y el bloqueo durante una solicitud de QR. Las pruebas usan SQLite en memoria, un puerto local efímero y un doble del conector.

Para repetir el recorrido visual, usa `node server.js --prueba` y el puerto 3782. Verifica que al entrar puedes abrir y cerrar la demostración, que bloquear oculta la biblioteca y que recargar exige un código nuevo. Comprueba también la vista estrecha. No se necesita una cuenta de WhatsApp.
