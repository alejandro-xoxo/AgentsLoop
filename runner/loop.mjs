#!/usr/bin/env node
// AgentsLoop · ciclo A (agent evals): el coordinador crea el examen, N agentes lo hacen con la skill,
// el calificador puntúa, el evaluador corrige la skill y se repite hasta 100. Con examen oculto activado,
// el 100 solo vale si también se saca 100 en un examen B que el evaluador nunca ve.
//
//   node runner/loop.mjs --skill nombre --objetivo objetivo.md [--config archivo.json] [--adaptador mock]
//
// Se ejecuta desde la carpeta de cualquier proyecto: la configuración y la salida son del proyecto, no de este repo.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => {
  if (v.startsWith('--')) a.push([v.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true]);
  return a;
}, []));
if (!args.skill || !args.objetivo) {
  console.error('Uso: node runner/loop.mjs --skill <nombre> --objetivo <archivo.md> [--config <json>] [--adaptador mock]');
  process.exit(2);
}

// ---------- configuración ----------
const cwd = process.cwd();
const rutaConfig = resolve(cwd, typeof args.config === 'string' ? args.config : 'agentsloop.config.json');
const base = JSON.parse(readFileSync(join(RAIZ, 'agentsloop.config.example.json'), 'utf8'));
const usuario = existsSync(rutaConfig) ? JSON.parse(readFileSync(rutaConfig, 'utf8')) : {};
const config = { ...base, ...usuario, tope: { ...base.tope, ...usuario.tope }, roles: { ...base.roles, ...usuario.roles } };
if (typeof args.adaptador === 'string') for (const r of Object.keys(config.roles)) config.roles[r] = { ...config.roles[r], adaptador: args.adaptador };

const objetivo = readFileSync(resolve(cwd, args.objetivo), 'utf8');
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
    return { copia: i + 1, criterios, nota: nota(criterios) };
  });
  return { copias, nota: Math.min(...copias.map((c) => c.nota)) };
}

async function corregirSkill({ examen, skill, respuestas, calif, avisoOculto }) {
  const prompt = `# Objetivo de la skill\n${objetivo}\n\n<skill-actual>\n${skill}\n</skill-actual>\n\n# Criterios\n${JSON.stringify(examen.criterios, null, 2)}\n\n`
    + `# Tareas del examen que ves\n${textoTareas(examen.tareasA)}\n\n# Resultados\n`
    + respuestas.map((r, i) => `=== COPIA ${i + 1} (nota ${calif.copias[i].nota}) ===\n${r}\nCriterios: ${JSON.stringify(calif.copias[i].criterios)}`).join('\n\n')
    + (avisoOculto ? `\n\nFALLO_EXAMEN_OCULTO: con esta skill, ${avisoOculto}. No puedes ver ese examen. Generaliza la skill.` : '');
  const res = await llamar('evaluador', roles('evaluador'), prompt);
  const nueva = etiqueta(res, 'skill');
  if (!nueva) throw new Error('El evaluador no devolvió <skill>…</skill>');
  return { skill: nueva, analisis: etiqueta(res, 'analisis'), prohibido: etiqueta(res, 'prohibido').split('\n').map((l) => l.replace(/^-\s*/, '').trim()).filter(Boolean) };
}

// ---------- ciclo ----------
const estado = { skill: args.skill, inicio: ahora, vueltas: [], resultado: 'en curso', prohibido: [] };
const guardar = () => escribir(join(carrera, 'estado.json'), estado);

log(`AgentsLoop · skill "${args.skill}" · examen oculto ${config.examenOculto ? 'activado' : 'apagado'} · tope ${config.tope.vueltas} vueltas / ${config.tope.llamadas} llamadas`);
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
if (estado.prohibido.length) escribir(join(carrera, 'propuesta-guardrails.md'), `# Cosas que el evaluador propone prohibir\n\n${[...new Set(estado.prohibido)].map((p) => `- ${p}`).join('\n')}\n`);
guardar();
log(`\n${estado.resultado} · ${llamadas} llamadas · registro en ${carrera}`);
log(exito ? `Skill: ${archivoSkill}\nSiguiente: fase B (tests y usuario-QA) y fase C (guardrails) — aún no conectadas.` : `Borrador: ${join(dirSkill, 'SKILL.borrador.md')}`);
process.exit(exito ? 0 : 1);
