#!/usr/bin/env node
// AgentsLoop · ciclo A (agent evals): el coordinador crea el examen, N agentes lo hacen con la skill,
// el calificador puntúa, el evaluador corrige la skill y se repite hasta 100. Con examen oculto activado,
// el 100 solo vale si también se saca 100 en un examen B que el evaluador nunca ve.
//
//   node runner/loop.mjs --skill nombre --objetivo objetivo.md [--config archivo.json] [--perfil pro|max|team|enterprise|api] [--adaptador mock]
//
// Se ejecuta desde la carpeta de cualquier proyecto: la configuración y la salida son del proyecto, no de este repo.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cargarReglas, viola, incorporar } from './guardrails.mjs';
import { correrComprobaciones, comprobarUrl, jsonAFallos } from './fases-b.mjs';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => {
  if (v.startsWith('--')) a.push([v.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true]);
  return a;
}, []));
if (!args.skill || !args.objetivo) {
  console.error('Uso: node runner/loop.mjs --skill <nombre> --objetivo <archivo.md> [--config <json>] [--perfil pro|max|team|enterprise|api] [--adaptador mock]');
  process.exit(2);
}

// ---------- configuración ----------
const cwd = process.cwd();
const rutaConfig = resolve(cwd, typeof args.config === 'string' ? args.config : 'agentsloop.config.json');
const base = JSON.parse(readFileSync(join(RAIZ, 'agentsloop.config.example.json'), 'utf8'));
const usuario = existsSync(rutaConfig) ? JSON.parse(readFileSync(rutaConfig, 'utf8')) : {};
// Perfil de plan (perfiles/<nombre>.json): --perfil pro|max|team|enterprise|api, o "perfil" en la configuración.
// Orden: ejemplo < perfil < tu configuración. Lo que pongas en tu archivo siempre gana.
const nombrePerfil = typeof args.perfil === 'string' ? args.perfil : usuario.perfil;
let perfil = {};
if (nombrePerfil) {
  const rutaPerfil = join(RAIZ, 'perfiles', `${nombrePerfil}.json`);
  if (!/^[a-z0-9-]+$/.test(nombrePerfil) || !existsSync(rutaPerfil)) { console.error(`Perfil desconocido: "${nombrePerfil}". Mira la carpeta perfiles/.`); process.exit(2); }
  perfil = JSON.parse(readFileSync(rutaPerfil, 'utf8'));
}
const mezclar = (x, y) => ({ ...x, ...y, tope: { ...x.tope, ...y.tope }, roles: { ...x.roles, ...y.roles } });
const config = mezclar(mezclar(base, perfil), usuario);
if (typeof args.adaptador === 'string') for (const r of Object.keys(config.roles)) config.roles[r] = { ...config.roles[r], adaptador: args.adaptador };

const objetivo = readFileSync(resolve(cwd, args.objetivo), 'utf8');
const rutaReglas = resolve(cwd, config.guardrails?.archivo ?? 'guardrails/reglas.json');
const reglas = cargarReglas(rutaReglas);   // fase C: reglas ejecutables que se aplican a cada respuesta
const ahora = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const salida = resolve(cwd, config.salida.dir);
const carrera = join(salida, 'runs', `${ahora}-${args.skill}`);
const dirSkill = join(salida, 'skills', args.skill);
const archivoSkill = join(dirSkill, 'SKILL.md');
mkdirSync(carrera, { recursive: true });

// ---------- utilidades ----------
const escribir = (ruta, texto) => { mkdirSync(dirname(ruta), { recursive: true }); writeFileSync(ruta, typeof texto === 'string' ? texto : JSON.stringify(texto, null, 2)); };
const log = (m) => console.log(m);
const roles = (n) => readFileSync(join(RAIZ, 'roles', `${n}.md`), 'utf8');

function extraerJson(texto) {
  const cerca = texto.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidato = cerca ? cerca[1] : texto.slice(texto.indexOf('{'), texto.lastIndexOf('}') + 1);
  try { return JSON.parse(candidato); } catch { throw new Error(`La respuesta no es JSON válido: ${texto.slice(0, 200)}`); }
}
const etiqueta = (texto, tag) => (texto.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`)) || [])[1]?.trim() ?? '';

let llamadas = 0;
const adaptadores = new Map();
async function llamar(rol, sistema, prompt) {
  if (++llamadas > config.tope.llamadas) throw new Error(`Tope de llamadas alcanzado (${config.tope.llamadas}). Se detiene para no gastar más.`);
  const r = config.roles[rol];
  if (!adaptadores.has(r.adaptador)) adaptadores.set(r.adaptador, (await import(pathToFileURL(join(RAIZ, 'adapters', `${r.adaptador}.mjs`)))).default);
  return adaptadores.get(r.adaptador)({ rol, sistema, prompt, modelo: r.modelo, config, cwd });
}

const textoTareas = (tareas) => tareas.map((t) => `### ${t.id}\n${t.enunciado}`).join('\n\n');
const nota = (criterios) => Math.round((100 * criterios.filter((c) => c.ok).length) / Math.max(1, criterios.length));

// ---------- piezas del ciclo ----------
async function hacerExamen(tareas, skill) {
  const sistema = `${roles('examinado')}\n\n# Skill que debes seguir\n\n${skill}`;
  const prompt = `Resuelve estas tareas:\n\n${textoTareas(tareas)}`;
  const respuestas = await Promise.all(Array.from({ length: config.copias }, () => llamar('examinado', sistema, prompt)));
  return respuestas;
}

async function calificar(examen, tareas, respuestas) {
  const prompt = `# Criterios\n${JSON.stringify(examen.criterios, null, 2)}\n\n# Tareas\n${textoTareas(tareas)}\n\n# Respuestas\n`
    + respuestas.map((r, i) => `=== COPIA ${i + 1} ===\n${r}`).join('\n');
  const res = extraerJson(await llamar('calificador', roles('calificador'), prompt));
  // La nota la calcula el programa a partir de los criterios, nunca la decide el modelo.
  const copias = respuestas.map((_, i) => {
    const c = res.copias?.find((x) => x.copia === i + 1)?.criterios ?? [];
    const criterios = examen.criterios.map((k) => c.find((x) => x.id === k.id) ?? { id: k.id, ok: false, motivo: 'sin calificar' });
    // Fase C: las reglas de guardrails las decide el programa, no un modelo.
    for (const r of reglas.filter((x) => x.aplicaA === 'respuesta')) {
      const falla = viola(r, respuestas[i]);
      criterios.push({ id: r.id, ok: !falla, motivo: falla ? `guardrail violado: ${r.descripcion}` : 'guardrail respetado' });
    }
    return { copia: i + 1, criterios, nota: nota(criterios) };
  });
  return { copias, nota: Math.min(...copias.map((c) => c.nota)) };
}

async function corregirSkill({ examen, skill, respuestas, calif, avisoOculto }) {
  const prompt = `# Objetivo de la skill\n${objetivo}\n\n<skill-actual>\n${skill}\n</skill-actual>\n\n# Criterios\n${JSON.stringify(examen.criterios, null, 2)}\n\n`
    + (examen.externos?.length ? `# Criterios de la fase B (fallos reales vistos al comprobar o usar la app)\n${JSON.stringify(examen.externos, null, 2)}\n\n` : '')
    + (reglas.length ? `# Guardrails activos (reglas ejecutables; violarlas baja la nota)\n${reglas.map((r) => `- ${r.id}: ${r.descripcion}`).join('\n')}\n\n` : '')
    + `# Tareas del examen que ves\n${textoTareas(examen.tareasA)}\n\n# Resultados\n`
    + respuestas.map((r, i) => `=== COPIA ${i + 1} (nota ${calif.copias[i].nota}) ===\n${r}\nCriterios: ${JSON.stringify(calif.copias[i].criterios)}`).join('\n\n')
    + (avisoOculto ? `\n\nFALLO_EXAMEN_OCULTO: con esta skill, ${avisoOculto}. No puedes ver ese examen. Generaliza la skill.` : '');
  const res = await llamar('evaluador', roles('evaluador'), prompt);
  const nueva = etiqueta(res, 'skill');
  if (!nueva) throw new Error('El evaluador no devolvió <skill>…</skill>');
  return { skill: nueva, analisis: etiqueta(res, 'analisis'), prohibido: etiqueta(res, 'prohibido').split('\n').map((l) => l.replace(/^-\s*/, '').trim()).filter(Boolean) };
}

// ---------- fase B: feedback loop (comprobaciones del proyecto + agente-usuario) ----------
async function faseB() {
  const fallos = [];
  const comandos = config.verificacion?.comandos ?? [];
  for (const r of correrComprobaciones(comandos, cwd)) {                      // B1
    log(`          B1 ${r.ok ? '✓' : '✗'} ${r.comando}`);
    if (!r.ok) fallos.push({ origen: 'B1', descripcion: `El comando "${r.comando}" falla`, comprobacion: `"${r.comando}" termina con código 0`, visto: r.salida });
  }
  if (config.qa?.habilitado) {                                                // B2
    const url = config.qa.url ?? config.entorno?.url;
    const problema = comprobarUrl(url, config.entorno);
    if (problema) throw new Error(`B2 rechazada: ${problema}`);
    const res = extraerJson(await llamar('usuarioQA', roles('usuario-qa'),
      `# Objetivo\n${objetivo}\n\n# URL (local o preview)\n${url}\n\n# Recorrido\n${config.qa.recorrido ?? 'El que pide el objetivo.'}\n\n# Datos de prueba\n${JSON.stringify(config.qa.datosPrueba ?? {})}`));
    for (const f of jsonAFallos(res)) fallos.push({ origen: 'B2', ...f });
    log(`          B2 usuario-QA: ${jsonAFallos(res).length} fallo(s)`);
  }
  return fallos;
}

// ---------- ciclo ----------
const estado = { skill: args.skill, inicio: ahora, vueltas: [], resultado: 'en curso', prohibido: [] };
const guardar = () => escribir(join(carrera, 'estado.json'), estado);

log(`AgentsLoop · ${nombrePerfil ? `perfil ${nombrePerfil} · ` : ''}skill "${args.skill}" · examen oculto ${config.examenOculto ? 'activado' : 'apagado'} · tope ${config.tope.vueltas} vueltas / ${config.tope.llamadas} llamadas`);
const examen = extraerJson(await llamar('coordinador', roles('coordinador'), `# Objetivo de la skill\n${objetivo}`));
escribir(join(carrera, 'examen.json'), examen);   // el coordinador no lo revisa: se guarda tal cual
let skill = existsSync(archivoSkill) ? readFileSync(archivoSkill, 'utf8') : `---\nname: ${args.skill}\ndescription: ${objetivo.split('\n').find((l) => l.trim() && !l.startsWith('#'))?.slice(0, 160) ?? args.skill}\n---\n\n`;
let avisoOculto = null;
let exito = false;

try {
  for (let v = 1; v <= config.tope.vueltas && !exito; v++) {
    const dir = join(carrera, `vuelta-${v}`);
    const respA = await hacerExamen(examen.tareasA, skill);
    respA.forEach((r, i) => escribir(join(dir, `A-copia-${i + 1}.md`), r));
    const califA = await calificar(examen, examen.tareasA, respA);
    escribir(join(dir, 'A-notas.json'), califA);
    const fila = { vuelta: v, notaA: califA.nota, notaB: null, accion: '' };
    log(`Vuelta ${v} · examen A: ${califA.nota} (${califA.copias.map((c) => c.nota).join('/')})`);

    if (califA.nota === 100) {
      if (!config.examenOculto) { exito = true; fila.accion = '100 en A'; }
      else {
        const respB = await hacerExamen(examen.tareasB, skill);   // el evaluador no ve ni tareas ni respuestas de B
        const califB = await calificar(examen, examen.tareasB, respB);
        escribir(join(dir, 'B-notas.json'), califB);
        fila.notaB = califB.nota;
        log(`          examen oculto B: ${califB.nota} (${califB.copias.map((c) => c.nota).join('/')})`);
        if (califB.nota === 100) { exito = true; fila.accion = '100 en A y en B'; }
        else {
          const falladas = [...new Set(califB.copias.flatMap((c) => c.criterios.filter((k) => !k.ok).map((k) => k.id)))];
          avisoOculto = `fallan los criterios ${falladas.join(', ')} en tareas nuevas del mismo tipo`;
          fila.accion = `B falla (${falladas.join(', ')}): se avisa al evaluador sin darle el examen`;
        }
      }
    } else fila.accion = 'corregir la skill';

    if (exito && ((config.verificacion?.comandos?.length) || config.qa?.habilitado)) {
      const fallosB = await faseB();
      if (fallosB.length) {
        exito = false;
        // El fallo de B vuelve a A como criterio nuevo: el evaluador lo ve y el cierre exige que B quede limpia.
        // Un mismo fallo no se vuelve a añadir como criterio: se actualiza lo que se vio la última vez.
        examen.externos ??= [];
        for (const f of fallosB) {
          const ya = examen.externos.find((x) => x.origen === f.origen && x.comprobacion === f.comprobacion);
          if (ya) ya.visto = f.visto;
          else examen.externos.push({ id: `${f.origen}-${examen.externos.length + 1}`, origen: f.origen, descripcion: f.descripcion, comprobacion: f.comprobacion, visto: f.visto });
        }
        escribir(join(carrera, 'examen.json'), examen);
        fila.accion = `fase B falla (${fallosB.length}): vuelve a A como criterio nuevo`;
      } else fila.accion += ' + fase B limpia';
    }

    if (!exito) {
      const c = await corregirSkill({ examen, skill, respuestas: respA, calif: califA, avisoOculto });
      skill = c.skill; estado.prohibido.push(...c.prohibido);
      escribir(join(dir, 'SKILL.md'), skill); escribir(join(dir, 'analisis.md'), c.analisis);
      if (avisoOculto) avisoOculto = null; // el aviso se usa una vez; la siguiente vuelta vuelve a medir A y B
    }
    estado.vueltas.push(fila); guardar();
  }
} catch (e) {
  estado.resultado = `detenido: ${e.message}`;
}

estado.llamadas = llamadas;
if (exito) {
  estado.resultado = 'LOGRADO: 100' + (config.examenOculto ? ' en A y en el examen oculto B' : '');
  escribir(archivoSkill, skill);
} else {
  if (estado.resultado === 'en curso') estado.resultado = `NO LLEGÓ A 100 en ${config.tope.vueltas} vueltas`;
  escribir(join(dirSkill, 'SKILL.borrador.md'), skill);
}
if (estado.prohibido.length) {
  // Fase C: lo prohibido pasa a regla ejecutable; solo se activa si el patrón pasa sus propios ejemplos.
  const nuevas = [];
  for (const linea of [...new Set(estado.prohibido)]) {
    try {
      const r = extraerJson(await llamar('guardrail', roles('guardrail'), `# Objetivo\n${objetivo}\n\n# Prohibido\n${linea}`));
      if (r.regla) nuevas.push(r.regla);
    } catch (e) { estado.guardrailsRechazados = [...(estado.guardrailsRechazados ?? []), { linea, motivo: e.message }]; }
  }
  const rechazadas = incorporar(rutaReglas, nuevas);
  estado.guardrailsRechazados = [...(estado.guardrailsRechazados ?? []), ...rechazadas.map((x) => ({ linea: x.regla.descripcion, motivo: x.motivo }))];
  estado.guardrailsActivados = nuevas.length - rechazadas.length;
  log(`Guardrails: ${estado.guardrailsActivados} nuevo(s) en ${rutaReglas}${rechazadas.length ? ` · ${rechazadas.length} rechazado(s) por no pasar sus ejemplos` : ''}`);
}
if (estado.prohibido.length) escribir(join(carrera, 'propuesta-guardrails.md'), `# Cosas que el evaluador propone prohibir\n\n${[...new Set(estado.prohibido)].map((p) => `- ${p}`).join('\n')}\n`);
guardar();
log(`\n${estado.resultado} · ${llamadas} llamadas · registro en ${carrera}`);
log(exito ? `Skill: ${archivoSkill}\nFases B y C aplicadas.` : `Borrador: ${join(dirSkill, 'SKILL.borrador.md')}`);
process.exit(exito ? 0 : 1);
