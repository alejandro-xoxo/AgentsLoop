# Guía de pstack para Claude Code

pstack es el plugin de Lauren Tan (MIT) para trabajar con agentes con rigor. Su idea es escribir menos código y de más calidad, y confiar en los agentes lo bastante como para correrlos en paralelo. Esta guía resume cómo sacarle todo desde AgentsLoop. La guía original, en inglés y con más ejemplos, está en https://github.com/cursor/plugins/tree/main/pstack/docs/guide.

## 1. Instalar y actualizar

```bash
node /ruta/AgentsLoop/instalar.mjs --global --solo-pstack     # lo instala para todos tus proyectos
claude plugin update pstack@cursor-plugins                    # actualizar a mano
```

Claude Code no actualiza solo los marketplaces de terceros. Para activarlo, abre `/plugin`, entra en **marketplaces**, elige `cursor-plugins` y activa **auto-update**. Si después de instalar no ves las skills, reinicia Claude Code.

Todos los comandos llevan el prefijo `/pstack:`. Por ejemplo, `/pstack:poteto-mode`.

## 2. Configurar los modelos y el gasto

```text
/pstack:setup-pstack
```

Detecta tus modelos, te pide un presupuesto de razonamiento y escribe `~/.claude/rules/pstack-models.md`. Aplica a las sesiones nuevas.

pstack gasta más tokens que un chat normal, porque lanza subagentes y paneles de revisión. Por defecto el código, la prosa y el juicio corren en Opus 5.5 con razonamiento `xhigh`. Para gastar menos:

- Elige el presupuesto `medium` (baja cada rol un nivel) o `small` (dos niveles).
- Pon un rol en `inherit-parent` para que use el modelo de tu chat.
- Acorta la lista de un panel. Cada entrada lanza un subagente.
- Usa poteto-mode solo cuando la tarea pida rigor. Un cambio pequeño y obvio no lo necesita.

## 3. Usar pstack

Lo único que tienes que recordar es esto. Da un objetivo y cómo se comprueba, con tus palabras.

```text
/pstack:poteto-mode añade un flag --json a este comando. la salida de texto no cambia ni un byte. verifica las dos.
```

No nombres playbooks ni listes skills. poteto-mode elige el playbook, copia sus pasos a una lista de tareas y llama a las otras skills cuando el paso las pide. Si no sabes qué skill usar, pregunta con `/pstack:poteto-help`.

El mapa de "para esta tarea, esta skill" está en [`skills/usar-pstack/SKILL.md`](../skills/usar-pstack/SKILL.md). Se instala con el resto de skills de AgentsLoop, así que `/usar-pstack` lo muestra dentro de Claude Code.

### Los 22 playbooks de poteto-mode

| Playbook | Para |
|---|---|
| investigation | una pregunta de solo lectura: cómo funciona X, por qué se hizo así |
| bug-fix | reproducir un defecto, hallar la causa raíz y arreglarlo con evidencia |
| perf-issue | una lentitud medida, contra una línea base |
| hillclimb | mejorar una métrica hacia una meta, con un commit por mejora aceptada |
| runtime-forensics | un síntoma en vivo (fuga, CPU en reposo) con instrumentación |
| trace-forensics | un archivo de perfil ya capturado (cpuprofile, heap) |
| feature | comportamiento nuevo, a partir de una forma de datos nombrada |
| refactoring | cambiar la estructura sin cambiar el comportamiento |
| prototype | un borrador desechable para decidir con algo que corre |
| visual-parity | que dos implementaciones se vean idénticas al píxel |
| authoring-a-skill | escribir o editar un SKILL.md |
| eval | medir cómo cambia el comportamiento de un agente al cambiar una skill o un prompt |
| babysit | llevar un PR o una pila a listo para merge: conflictos, reviews, CI |
| shipping | verificar una pila en verde y aterrizarla |
| autonomous-run | llevar una tarea larga hasta el final sin parar |
| autopilot-full | una cola de PRs independientes hasta merged, con un dueño por PR |
| autopilot-stack | lo mismo sin el merge, para que revises y aterrices tú |
| session-pickup | retomar el trabajo a medias de otro agente |
| pause-safely | suspender el trabajo y dejar una nota para retomarlo |
| multi-phase-plan | trabajo en fases o PRs apilados |
| worktree-cleanup | liberar disco quitando worktrees ya fusionados o abandonados |
| opening-a-pr | abrir un PR listo desde commits pequeños (se usa al final de los demás) |

## 4. Trabajo largo o de noche

Un agente que comprueba su propio trabajo se puede dejar solo. Antes de soltar un bucle, comprueba que has hecho la tarea una vez a mano o la has visto hacer, que el agente tiene tus mismas señales (skill de verificación, logs) y que cada etapa puede parar la línea si el resultado no llega.

Un buen encargo tiene objetivo, condición de fin, permisos y salida de emergencia.

```text
/pstack:poteto-mode me voy a dormir. migra todos los llamadores al parser nuevo en un worktree nuevo desde <base>.
hecho significa cero llamadores viejos, todos los fixtures del parser pasan y la API vieja borrada.
lleva un registro de decisiones. no me preguntes antes de commitear.
si tras unas horas estás atascado de verdad, para y escribe por qué.
```

Por la mañana, `/pstack:show-me-your-work` te da el registro de decisiones y una sección "Attention" con lo que merece tu revisión. Para un estado rápido, `/pstack:ketchup`. Para dejar el trabajo en pausa de forma limpia, dile al agente que vas a desconectarte.

Una duración no es una condición de fin. "Trabaja 4 horas" no da nada que comprobar. Con `/loop` de Claude Code, dale una condición que pueda pasar o fallar. Esta combinación no la he probado aquí.

## 5. Lo que no funciona en Claude Code

El plugin trae un adaptador que salta lo que es solo de Cursor, con una línea de aviso y sin parar.

- Cursor Automations, Bugbot y los agentes en la nube. Los agentes en la nube se sustituyen por un worktree.
- El paquete benny de automatizaciones (triage de reportes en Slack). Solo corre en Cursor.
- `/deslop`, `control-ui` y `control-cli`, que vienen en el plugin `cursor-team-kit`. Ese plugin no está en el marketplace de Cursor para Claude Code, que solo lista `pstack` y `origin-apps`.

## 6. Errores frecuentes

- **Listar skills en el prompt.** Reordena pasos que el playbook ya ordena. Da el objetivo y nombra una skill solo para cambiar un comportamiento por defecto.
- **Dar tu teoría de la causa primero.** El agente busca donde le señalas. Pídele que reformule el problema y luego dale tu intuición.
- **Quedarte con el primer diseño.** Pide prototipos o `/pstack:architect` y elige con evidencia.
- **Varios agentes en el mismo worktree.** Se pisan. Di "un worktree por intento".
- **Soltar un bucle sin confianza.** Un bucle que no puede verificar su trabajo solo produce trabajo sin revisar más rápido.
- **Creer un número sin revisarlo.** Una caché caliente puede fingir una mejora. Pasa antes `/pstack:benchmark-checklist`.
- **Dar por bueno un build en verde.** Compilar no prueba que funcione. Pide el comando o el flujo real.
- **Corregir lo mismo a mano.** Una corrección en el chat sirve a una sola ejecución. `/pstack:correct` la deja en el repo para que ninguna otra la repita.

## 7. pstack con AgentsLoop

Hacen cosas distintas y se combinan.

- **pstack** es para trabajar. Cada tarea del día a día va con `/pstack:poteto-mode`.
- **AgentsLoop** es para crear y comprobar skills. Una skill solo se acepta si los agentes sacan 100 en un examen que ellos no escribieron.
- Las dos skills de verificación de AgentsLoop (`/crear-skill-verificacion`, `/mantener-skill-verificacion`) son adaptaciones en español de las de pstack. Para el resto de tareas usa las de pstack directamente.
- Para hacerlo tuyo, `/pstack:automate-me` redacta un `<tu-nombre>-mode` a partir de cómo has trabajado de verdad, y `/pstack:correct` convierte tus correcciones repetidas en reglas del repo.
