# AgentsLoop

Sistema para que agentes de IA trabajen con garantías, sirve para cualquier proyecto y cualquier agente.
Tres mecanismos encadenados:

```
A. AGENT EVALS      coordinador crea el examen → 3 agentes lo hacen con la skill → calificador puntúa
                    → evaluador corrige el SKILL.md → se repite hasta 100.
                    Examen oculto B (mismos criterios, otras tareas) para confirmar que el 100 es real.   [HECHO]
B. FEEDBACK LOOP    B1 comandos del proyecto (typecheck, lint, tests) · B2 agente-usuario que usa la app   [HECHO]
                    Si falla, el fallo pasa a criterio nuevo y se vuelve a A.
C. GUARDRAILS       Lo que el evaluador marca como prohibido pasa a regla ejecutable (regex con ejemplos). [HECHO]
                    Se aplican a cada respuesta y, con --check, a los archivos del proyecto (CI).
```

## Uso (desde la carpeta de cualquier proyecto)
```bash
cp /ruta/AgentsLoop/agentsloop.config.example.json agentsloop.config.json   # y ajústalo
node /ruta/AgentsLoop/runner/loop.mjs --skill commits --objetivo objetivo.md
node /ruta/AgentsLoop/runner/loop.mjs --skill commits --objetivo objetivo.md --adaptador mock   # prueba sin tokens
```
Salida en `agentsloop-out/`: `skills/<nombre>/SKILL.md` (solo si llega a 100) y `runs/<fecha>/` con el registro de cada vuelta.

## Perfiles por plan (consumo)
`--perfil` ajusta topes, copias, examen oculto y modelos al plan de Claude que tengas. Va entre el ejemplo y tu configuración: lo que escribas en `agentsloop.config.json` siempre gana.

| Perfil | Vueltas / llamadas | Copias | Examen oculto | Modelos |
|---|---|---|---|---|
| `pro` | 3 / 20 | 2 | sí | Sonnet y Haiku, sin Opus |
| `max` | 4 / 40 | 3 | sí | Opus en coordinador y evaluador |
| `team` | 3 / 30 | 3 | sí | Opus solo en el evaluador |
| `enterprise` | 5 / 60 | 3 | sí | Opus en coordinador y evaluador |
| `api` | 3 / 25 | 3 | sí | Sonnet y Haiku (se paga por token) |

```bash
node /ruta/AgentsLoop/runner/loop.mjs --skill commits --objetivo objetivo.md --perfil pro
node /ruta/AgentsLoop/runner/loop.mjs --skill commits --objetivo objetivo.md --perfil pro --adaptador mock   # sin gastar
```
Los valores son orientativos, no medidos: los límites de cada plan cambian y dependen de tu contrato. Empieza con una vuelta, mira cuánto bajó tu cuota y sube los topes después.

## Reglas del sistema
- El coordinador crea el examen y nadie lo revisa; el evaluador solo corrige la skill, nunca el examen.
- La nota la calcula el programa a partir de criterios cumplidos/no cumplidos, no el modelo.
- 100 = los 3 agentes cumplen todos los criterios. Con el examen oculto, también en el B.
- Topes configurables (`tope.vueltas`, `tope.llamadas`): si no llega a 100, se detiene y deja un borrador.
- Agentes intercambiables: `adapters/` (claude-code, shell, mock). Entorno y modelos, en la configuración.
- El adaptador `claude-code` aún no se ha probado contra un modelo real; el ciclo sí se probó con `mock`.

## Fases B y C
- **B1**: `verificacion.comandos` en la configuración. Tras llegar a 100, el ciclo los ejecuta; si uno falla, el fallo vuelve a A como criterio nuevo y no se da por logrado hasta que pasen.
- **B2**: `qa.habilitado: true` y `qa.url`. El agente-usuario usa la app con un navegador. Se niega si la URL coincide con `entorno.urlsProhibidas`, o si no es local ni está en `entorno.urlsPreviewPermitidas`.
- **C**: el rol `guardrail` convierte cada línea de `<prohibido>` en una regla de `guardrails/reglas.json`. Solo se activa si el patrón pasa sus propios ejemplos (detecta lo que viola, deja pasar lo que no). Comprobación para CI: `node runner/guardrails.mjs --check`.
- Los criterios que sigue el sistema están en `criterios-sistema-agentes.md` (solo lo que dice el video).
- Probado con el adaptador `mock`; `claude-code` y B2 con un navegador real siguen sin probarse contra un modelo.

## Instalación rápida en cualquier proyecto
```bash
node /ruta/AgentsLoop/instalar.mjs                 # en el proyecto actual (./.claude/skills)
node /ruta/AgentsLoop/instalar.mjs /ruta/proyecto  # en otro proyecto
node /ruta/AgentsLoop/instalar.mjs --global        # para todos tus proyectos (~/.claude/skills)
```
Añade `--forzar` para sobrescribir. Además instala **pstack**, el plugin de Lauren Tan (MIT), en su versión oficial para Claude Code (marketplace `cursor/plugins`): poteto-mode, los principios de ingeniería, swarm, interrogate, unslop, tdd y el resto. Con `--global` queda para todos tus proyectos; si no, solo para el proyecto (en `.claude/settings.json`). Se instala como plugin, no se copia, así que siempre es la versión de Lauren.
```bash
node /ruta/AgentsLoop/instalar.mjs --global --solo-pstack   # solo pstack
node /ruta/AgentsLoop/instalar.mjs --sin-pstack             # solo las skills de AgentsLoop
```
Necesita el comando `claude` (Claude Code). Si no está, el instalador te muestra los dos comandos para hacerlo a mano.

Las skills propias son tres. Las dos primeras son adaptaciones de pstack (Lauren Tan, MIT):
- `/crear-skill-verificacion`: genera la skill que maneja tu app como un usuario, con su feature map, y la prueba antes de entregarla.
- `/mantener-skill-verificacion`: mantiene ese mapa al día cuando la app cambia.
- `/usar-pstack`: dice qué skill de pstack usar según la tarea. La guía completa está en [`docs/guia-pstack.md`](docs/guia-pstack.md).
