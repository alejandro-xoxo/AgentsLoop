# Criterios del sistema (solo lo que Lauren Tan dice en el video)

Fuente: "Lauren Tan Reveals How to Build a 21+ Agent GrokBot Team".
Todo criterio de este archivo sale del video. No hay umbrales numéricos ni mecanismos que ella no mencione.
Costos: ella no da cifras ni topes, así que el sistema no los exige.

## 1. Verificación
- 1.1 El agente puede **ejecutar la app de verdad** (web, CLI, escritorio, iOS) sin ayuda humana.
- 1.2 El agente puede **observar** el resultado: trazas de CPU, heap, consola, capturas.
- 1.3 Existe un **feature map**: qué hace cada función, cómo llegar a ella, atajos y selectores estables.
- 1.4 Un reporte de bug se **reproduce automáticamente** y se concluye con evidencia ("reproducido" / "ya arreglado en main").
- 1.5 Nadie copia y pega errores a mano para que el agente avance (si lo haces, tú eres el verificador y el cuello de botella).

## 2. Skills y evals
- 2.1 Cada **fallo repetido** del agente se convierte en un skill.
- 2.2 Cada skill se prueba con un **eval** (como un test unitario de agente) con rúbrica y puntaje.
- 2.3 Los subagentes del eval **no saben que los evalúan** (carpetas con nombres neutros).
- 2.4 Un **juez de otro modelo** valida, para evitar sesgo.
- 2.5 El eval se **itera solo** (/loop) hasta llegar a la meta (10/10).
- 2.6 El skill se prueba en **varios modelos**.

## 3. Arquitectura y CI
- 3.1 Una **forma convencional y rígida** de crear cada cosa; el camino más corto es el mejor camino.
- 3.2 Todo el código de una función vive en **un solo directorio**.
- 3.3 Las reglas importantes son **lint / compilador / CI que falla** (duro), no solo prompt.
- 3.4 **Límites de importación** entre capas, comprobados por CI.
- 3.5 Si corriges lo mismo a mano en una review, se convierte en **regla automática**.
- 3.6 Reglas blandas (AGENTS.md, skills, revisor automático) **además** de las duras, nunca solas.
- 3.7 Personas no expertas (diseño, producto) pueden aportar código que el sistema sostiene.

## 4. Nube
- 4.1 Agentes en la nube reciben **disparadores** (reporte de bug) y trabajan solos.
- 4.2 Cada agente tiene su **entorno aislado** y usa los mismos skills de control.
- 4.3 El trabajo llega en **PRs pequeñas y atómicas**, para poder revertir una sin arrastrar otras.

## 5. Confianza
- 5.1 La escala sube **por etapas** (1, 5, 10, 20, cientos): no se salta de pocos agentes a miles.
- 5.2 El **merge automático** va al final, y se revisa en main después.
