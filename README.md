# AgentsLoop

Sistema para que agentes de IA trabajen con garantías, sirve para cualquier proyecto y cualquier agente.
Tres mecanismos encadenados:

```
A. AGENT EVALS      coordinador crea el examen → 3 agentes lo hacen con la skill → calificador puntúa
                    → evaluador corrige el SKILL.md → se repite hasta 100.
                    Examen oculto B (mismos criterios, otras tareas) para confirmar que el 100 es real.   [HECHO]
B. FEEDBACK LOOP    B1 tests automáticos · B2 agente-usuario que usa la app (local o preview)             [PENDIENTE]
                    Si falla, el fallo pasa a criterio nuevo y se vuelve a A.
C. GUARDRAILS       Lo que nunca debe pasar se convierte en regla ejecutable.                              [PENDIENTE]
                    Hoy el evaluador ya deja sus propuestas en propuesta-guardrails.md.
```

## Uso (desde la carpeta de cualquier proyecto)
```bash
cp /ruta/AgentsLoop/agentsloop.config.example.json agentsloop.config.json   # y ajústalo
node /ruta/AgentsLoop/runner/loop.mjs --skill commits --objetivo objetivo.md
node /ruta/AgentsLoop/runner/loop.mjs --skill commits --objetivo objetivo.md --adaptador mock   # prueba sin tokens
```
Salida en `agentsloop-out/`: `skills/<nombre>/SKILL.md` (solo si llega a 100) y `runs/<fecha>/` con el registro de cada vuelta.

## Reglas del sistema
- El coordinador crea el examen y nadie lo revisa; el evaluador solo corrige la skill, nunca el examen.
- La nota la calcula el programa a partir de criterios cumplidos/no cumplidos, no el modelo.
- 100 = los 3 agentes cumplen todos los criterios. Con el examen oculto, también en el B.
- Topes configurables (`tope.vueltas`, `tope.llamadas`): si no llega a 100, se detiene y deja un borrador.
- Agentes intercambiables: `adapters/` (claude-code, shell, mock). Entorno y modelos, en la configuración.
- El adaptador `claude-code` aún no se ha probado contra un modelo real; el ciclo sí se probó con `mock`.
