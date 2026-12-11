---
name: mantener-skill-verificacion
description: "Pasada periódica que mantiene honesta la skill de verificación de un proyecto y su feature map: lectores de código en paralelo por función, una sesión viva que maneja cada función, y como mucho un PR de correcciones probadas. Úsala para '/mantener-skill-verificacion' o 'audita la skill de verificación'."
disable-model-invocation: true
---

# Mantener una skill de verificación

Adaptada de `maintain-verification-skill` de pstack (Lauren Tan, licencia MIT, https://github.com/cursor/plugins/tree/main/pstack), con rutas de Claude Code y en español.

Un feature map se pudre en cuanto la app cambia. Esta skill es el ciclo de mantenimiento de una skill generada con `/crear-skill-verificacion`. La unidad de rigor es la función, no cada frase: cubre cada archivo de función desde el código y ejercítala en vivo.

## Resultados posibles (elige uno y dilo)

- **limpio:** cada función tuvo cobertura de código y en vivo; nada que valga la pena publicar. Sin rama ni PR.
- **cambiado:** un PR con correcciones probadas de documentación, arnés o mapa.
- **bloqueado:** no se pudo terminar la cobertura o un arreglo probado no se pudo publicar con seguridad. Di exactamente qué lo bloqueó.

## Alcance de edición

Edita solo el directorio de la propia skill de verificación (su SKILL.md, `features/` y los scripts que posee). **Nunca edites código de producto durante la pasada.** Si el mapa describe algo que la app ya no hace, es deriva de la documentación (corrige el mapa) o una regresión del producto (repórtala, no la tapes en la documentación).

## Pasada

0. **Localiza el objetivo.** La skill local con secciones launch/drive y feature map (normalmente `.claude/skills/verify-*/`). Varias candidatas: pregunta cuál. Ninguna: detente y remite a `/crear-skill-verificacion`.
1. **Higiene del índice.** Lee el README del mapa y los archivos hermanos. Corrige entradas que falten, sobren, estén duplicadas o muertas.
2. **Oleada de código.** Un subagente de solo lectura por cada archivo de función, en paralelo. Cada uno explica "¿cómo funciona esta función de cara al usuario?" desde el código, señala la deriva probable con citas y devuelve una receta de verificación en vivo. Los subagentes **nunca manejan la app ni editan archivos**.
3. **Reconciliar.** Funde las recetas solapadas en el mínimo de estados de la app. Comprueba por muestreo la deriva citada. Busca en los cambios recientes superficies de usuario que falten en el mapa; exige una ruta de código concreta antes de decir que falta una.
4. **Pasada en vivo.** Obligatoria aunque el código parezca limpio. Quien coordina maneja todo, siguiendo el modelo de lanzamiento de la propia skill. Ejercita cada función al menos una vez y mantén tres invariantes: (1) no manejes una instancia sin comprobar su salud desde la última rareza (doctor antes de la primera prueba, tras cada fallo, y reinicia si el doctor no puede ver el fallo); (2) la evidencia capturada sobrevive a toda limpieza, comprobada en su ubicación; (3) nada que arrancó una prueba sobrevive a su utilidad. Si el doctor falla por deriva de la skill, corrígelo y reintenta una vez antes de declarar `bloqueado`. Una función inalcanzable es `verified-unreachable` solo con el requisito concreto (autenticación, permisos, SO, estado externo) y la ruta intentada.
5. **Triaje.** Descripción de usuario errónea o ausente: deriva, corrígela. Comportamiento que funciona pero el arnés no puede manejar: hueco del arnés, corrígelo. Comportamiento realmente roto: hueco del producto, anótalo para el usuario y déjalo fuera del PR.
6. **Publicar o parar.** Para `cambiado`: un PR de correcciones probadas, releyendo cada archivo cambiado. Para `limpio` o `bloqueado`: sin PR, informa del resultado y de la cobertura con honestidad.

Guarda notas breves (funciones cubiertas, requisitos inalcanzables, deriva confirmada, resultado) en una carpeta temporal; no las subas a git.
