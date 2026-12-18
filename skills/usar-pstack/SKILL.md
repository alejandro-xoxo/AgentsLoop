---
name: usar-pstack
description: "Puerta de entrada a pstack (Lauren Tan) desde AgentsLoop. Dice qué skill de pstack usar según la tarea y cómo escribirla en Claude Code. Úsala cuando pidan 'usa pstack', 'poteto mode', 'qué skill uso', o cuando una tarea pida rigor: bug, feature, refactor, review o trabajo largo."
---

# Usar pstack

pstack es un plugin de Lauren Tan (MIT). Esta skill no lo copia. Solo elige cuál usar.

## Antes de empezar

1. Comprueba que está: `claude plugin list | grep pstack`. Si no, `node <ruta>/AgentsLoop/instalar.mjs --solo-pstack` (con `--global` para todos los proyectos).
2. Una sola vez, `/pstack:setup-pstack` para elegir modelos y presupuesto.
3. En Claude Code todo lleva el prefijo `/pstack:`.

## Regla de oro

Da un objetivo y cómo se comprueba. No listes skills, `/pstack:poteto-mode` elige el playbook y llama a las demás.

```text
/pstack:poteto-mode el export duplica filas cuando un reintento cae a mitad. reproduce primero, arregla y verifica.
```

## Qué usar según la tarea

| Quieres | Escribe |
|---|---|
| Cualquier tarea que pida rigor | `/pstack:poteto-mode <objetivo y cómo se comprueba>` |
| Saber qué skill usar | `/pstack:poteto-help <pregunta>` |
| Afinar un prompt antes de enviarlo | `/pstack:sharpen`, `/pstack:reframe`, `/pstack:in-your-own-words` |
| Entender código | `/pstack:how`, `/pstack:why`, `/pstack:teach`, `/pstack:recall` |
| Diseñar antes de escribir | `/pstack:architect` |
| N intentos del mismo diseño | `/pstack:arena` |
| N workers en partes distintas | `/pstack:swarm` |
| Que otros modelos intenten romper un diff | `/pstack:interrogate` |
| Arreglar un bug con test barato | `/pstack:tdd` |
| Saber qué rompe un cambio pequeño | `/pstack:blast-radius` |
| Limpiar texto y comentarios | `/pstack:unslop`, `/pstack:no-comments`, `/pstack:technical-writing` |
| Probar la app como un usuario | `/crear-skill-verificacion` y `/mantener-skill-verificacion` (versión de AgentsLoop) |
| Probar una propiedad que los tests no alcanzan | `/pstack:create-formal-verification-skill` |
| Validar un número medido | `/pstack:benchmark-checklist` |
| Trabajo largo o de noche | `/pstack:poteto-mode me voy a dormir, <objetivo>, hecho significa <condición>` y `/pstack:show-me-your-work` |
| Dejar de corregir lo mismo | `/pstack:correct` |
| Guardar lo aprendido en una skill | `/pstack:reflect` |
| Resumen en palabras simples | `/pstack:bro`, `/pstack:ketchup` |
| Tu propio modo de trabajo | `/pstack:automate-me` |
| Una tarea sin playbook | `/pstack:figure-it-out` |

## Corregir a un agente a mitad de tarea

Nombra el principio y no repitas la regla. Por ejemplo "aplica prove it works", "attack the premise" o "laziness protocol". Hay 24, uno por skill `principle-*` del plugin.

## Si eres un agente y la herramienta Skill rechaza una skill de pstack

Lee `~/.claude/plugins/cache/cursor-plugins/pstack/*/skills/<nombre>/SKILL.md` y sigue sus pasos. Es lo que indica el adaptador de Claude Code del propio plugin.

## Guía completa

`docs/guia-pstack.md` de AgentsLoop.
