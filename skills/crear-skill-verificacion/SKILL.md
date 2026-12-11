---
name: crear-skill-verificacion
description: "Genera una skill de verificación local al proyecto (.claude/skills/verify-<app>/) que maneja la app como un usuario, captura evidencia y limpia, con su feature map. Úsala cuando pidan 'crea la skill de verificación', 'skill de control para este repo', o cuando el proyecto no tenga forma automática de probar que la UI/CLI/servicio funciona."
disable-model-invocation: true
---

# Crear una skill de verificación

Adaptada de `create-verification-skill` de pstack (Lauren Tan, licencia MIT, https://github.com/cursor/plugins/tree/main/pstack). Cambios respecto al original: rutas de Claude Code, español, y los pasos marcados con **[video]**, que salen de lo que ella cuenta en el taller.

Todo proyecto serio necesita una forma automática de manejar la app real y probar su comportamiento: arrancarla, usar una función como la usaría una persona y capturar evidencia. Esta skill genera eso como skill local (`.claude/skills/verify-<app>/`) hecha a la medida del repo. Escribes para el **siguiente agente**, que la leerá en frío, a mitad de una tarea, sin haber visto nunca la app.

Sin esta skill tú eres el verificador y el cuello de botella: copias errores y capturas a mano y no se puede paralelizar. **[video]**

## 1. Investiga el repo, no al usuario

Responde desde el código; pregunta solo lo que no puedas observar:

- **Superficie:** ¿qué toca el usuario? Web, CLI/TUI, escritorio, API, móvil, librería. Si hay varias, elige la principal y anota las demás.
- **Arranque:** cómo arranca en local. Usa el comando documentado del repo (scripts, Makefile, README). Anota puertos, variables, datos de prueba, autenticación.
- **Manejo:** cómo puede un agente interactuar. Primero lo que ya existe (Playwright/Cypress, scripts, endpoints con curl, puerto de depuración). Si no, receta genérica: navegador/CDP para web y Electron, tmux/PTY para CLI/TUI, HTTP para servicios, y las utilidades de simulador de Apple en iOS **[video]**.
- **Observación:** qué evidencia se puede capturar (capturas, transcripciones, respuestas, logs, códigos de salida, estado de la base de datos, trazas de CPU o heap **[video]**).
- **Aislamiento:** si pueden correr dos instancias a la vez (puertos, directorios de datos, perfiles). Si no, dilo en la skill: negarse a manejar una instancia compartida es mejor que corromper la sesión del usuario.

Si el proyecto no compila ni arranca tal cual, arréglalo primero (o repórtalo con precisión). Una skill escrita sobre una base rota enseña pasos falsos. Si un recurso irrelevante bloquea el arranque, la skill puede crearlo marcado como andamiaje de verificación y quitarlo en la limpieza.

## 2. Genera la skill

Escribe `.claude/skills/verify-<app>/SKILL.md` con frontmatter YAML (`name: verify-<app>` y una `description` que nombre la app, la superficie y cuándo usarla; sin frontmatter la skill no se registra) y estas secciones, cada una basada en lo que encontraste (sin dejar marcadores):

- **Launch:** el comando exacto y cómo saber que está listo (línea de log, prompt). "Listo" es *usable*, no que un proceso responda. Debe llegar a un estado usable desde un directorio de datos vacío. Incluye cómo apagarlo. Para un CLI de vida corta no hay servidor: lanzar es compilar/instalar una vez y arrancar cada prueba en su propia sesión aislada.
- **Doctor:** una comprobación de solo lectura que responde "¿vale la pena manejar esta instancia?" (proceso vivo, versión correcta, puerto nuestro, autenticación válida). Se ejecuta primero siempre que algo parezca raro.
- **Drive:** la receta con selectores y comandos **reales de este repo**. Prefiere asideros estables (ARIA, `data-*`, textos de prompt, rutas) a coordenadas.
- **Evidence:** qué capturar y dónde. Estándares de prueba: camino real del usuario, no setters internos ni endpoints solo de test; captura la acción y el estado resultante, no solo la pantalla final; verifica efectos secundarios (archivos, filas, mensajes). Los mocks solo donde ya haya una frontera de producción que aísle el sistema externo. Un dry-run se comprueba observando (archivos, red, git), no fiándose del nombre.
- **Cleanup:** apaga lo que creó la prueba. **Nunca mates por nombre de proceso; mata lo que tú arrancaste.** La limpieza borra instancias y estado temporal, jamás la evidencia.
- **Helpers:** todo script de la skill es ejecutable y su uso está escrito en el cuerpo de la skill.

## 3. Siembra el feature map

Crea `.claude/skills/verify-<app>/features/README.md` y un archivo por cada función visible para el usuario (empieza por las 3 a 5 principales: rutas, comandos, menús, documentación). Cada archivo responde **desde el punto de vista del usuario**: qué es, cómo llegar, cómo manejarla con el arnés y qué estado observable prueba que funciona.

Forma de cada archivo (idéntica al original): título H1, un párrafo, y exactamente cuatro H2 en este orden: `Sub-features`, `How to get to it (user POV)`, `Driving it with <arnés>` (empieza con `Preconditions:` y empareja cada acción del usuario con un comando exacto y un resultado observable), `Gotchas`.

El `features/README.md` lleva: precondiciones base, convenciones de manejo, estándares de prueba y reporte de lo inalcanzable, el contrato de entradas y el índice de funciones.

**[video]** Añade en ese README una sección **`Cómo llega en un reporte`**: por cada función, las frases o capturas típicas con las que la gente la describe mal ("la barra de la izquierda va lenta", "no funciona la pestaña de PRs"). Con eso el agente puede mapear un reporte vago o una captura con "???" a la función correcta.

Si falta una precondición en los datos de prueba, el recorrido **falla** y el motivo va a `Gotchas` de esa función. Nunca se debilita el recorrido para que pase. El mapa es la fuente mantenida de verificación del repo.

## 4. Pruébala antes de entregarla

Ejecuta sus propias instrucciones de punta a punta una vez: lanzar, doctor, manejar UNA función del mapa, capturar evidencia, limpiar. Tras limpiar, confirma que la evidencia sigue existiendo en el lugar nombrado. Corrige lo que falle y ejecuta la limpieza también tras cada intento fallido. **Una skill generada que nunca se ejecutó es un borrador, no un entregable.** Si la probaste en un sustituto del destino real, lista cada paso de preparación que el sustituto hizo y el destino no.

## 5. Ofrece el mantenimiento

Remite al usuario a `/mantener-skill-verificacion` para mantener el mapa honesto cuando la app cambie.

## 6. Mide la skill con evals **[video]**

Ella verifica la propia skill de verificación con el mismo ciclo de evals y la itera hasta que da 10/10. Si el proyecto usa AgentsLoop, genera un `objetivo.md` que describa qué debe saber hacer un agente con esta skill (arrancar, hacer doctor, manejar una función, limpiar sin perder evidencia) y pásalo por `node <AgentsLoop>/runner/loop.mjs --skill verify-<app> --objetivo objetivo.md`. Importante: ese examen mide si el agente **entiende** la skill, no si la app funciona; lo segundo lo demuestra el paso 4.
