#!/usr/bin/env node
// Instala las skills de AgentsLoop en cualquier proyecto con un solo comando.
//
//   node /ruta/AgentsLoop/instalar.mjs                 → en el proyecto actual (./.claude/skills)
//   node /ruta/AgentsLoop/instalar.mjs /ruta/proyecto  → en otro proyecto
//   node /ruta/AgentsLoop/instalar.mjs --global        → para todos tus proyectos (~/.claude/skills)
//   añade --forzar para sobrescribir una skill ya instalada
//
// También instala pstack, el plugin de Lauren Tan (MIT) en su versión oficial para Claude Code
// (marketplace cursor/plugins): poteto-mode, los principios, swarm, interrogate, unslop, tdd...
// Con --global se instala para todos tus proyectos; si no, solo para el proyecto.
//   --sin-pstack   → no instala pstack
//   --solo-pstack  → instala solo pstack, sin las skills de AgentsLoop
//
// Después, en Claude Code dentro del proyecto: /crear-skill-verificacion
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const global = args.includes('--global');
const forzar = args.includes('--forzar');
const sinPstack = args.includes('--sin-pstack');
const soloPstack = args.includes('--solo-pstack');
if (sinPstack && soloPstack) { console.error('Usa --sin-pstack o --solo-pstack, no los dos.'); process.exit(1); }
const proyecto = args.find((a) => !a.startsWith('--'));

const destino = global ? join(homedir(), '.claude', 'skills') : join(resolve(proyecto ?? '.'), '.claude', 'skills');

if (!global && proyecto && !existsSync(resolve(proyecto))) { console.error(`No existe la carpeta ${resolve(proyecto)}`); process.exit(1); }

if (!soloPstack) {
  const origen = join(RAIZ, 'skills');
  const skills = readdirSync(origen).filter((n) => statSync(join(origen, n)).isDirectory());
  mkdirSync(destino, { recursive: true });

  let instaladas = 0;
  for (const n of skills) {
    const a = join(destino, n);
    if (existsSync(a) && !forzar) { console.log(`= ${n} ya existe (usa --forzar para sobrescribir)`); continue; }
    cpSync(join(origen, n), a, { recursive: true });
    console.log(`✓ ${n}`);
    instaladas++;
  }
  console.log(`\n${instaladas} skill(s) en ${destino}`);
}

if (!sinPstack) instalarPstack();

if (!soloPstack) console.log(`Siguiente: abre Claude Code en el proyecto y escribe /crear-skill-verificacion`);

// pstack se instala como plugin con el CLI de Claude Code, no se copia: así siempre es la versión de Lauren.
function instalarPstack() {
  const MARKETPLACE = 'cursor/plugins';
  const PLUGIN = 'pstack@cursor-plugins';
  const scope = global ? 'user' : 'project';
  const cwd = global ? homedir() : resolve(proyecto ?? '.');
  const claude = (...a) => spawnSync('claude', a, { cwd, encoding: 'utf8' });
  const manual = () => {
    console.log(`  Instálalo a mano:\n    claude plugin marketplace add ${MARKETPLACE} --scope ${scope}\n    claude plugin install ${PLUGIN} --scope ${scope}`);
  };

  console.log(`\npstack (Lauren Tan, MIT), alcance ${scope}:`);
  if (claude('--version').error) { console.log('✗ No encuentro el comando claude (Claude Code).'); manual(); return; }

  const lista = claude('plugin', 'list', '--json');
  try {
    const ya = JSON.parse(lista.stdout).some((p) => (p.id ?? p.name) === PLUGIN && (p.scope === scope || p.scope === 'user'));
    if (ya && !forzar) { console.log(`= ${PLUGIN} ya está instalado (usa --forzar para reinstalar)`); return; }
  } catch { /* si no se puede leer la lista, se intenta instalar igual */ }

  const mk = claude('plugin', 'marketplace', 'add', MARKETPLACE, '--scope', scope);
  if (mk.status !== 0 && !/already/i.test(mk.stdout + mk.stderr)) {
    console.log(`✗ No se pudo añadir el marketplace ${MARKETPLACE}:\n${(mk.stderr || mk.stdout).trim()}`); manual(); return;
  }
  const ins = claude('plugin', 'install', PLUGIN, '--scope', scope);
  if (ins.status !== 0) { console.log(`✗ No se pudo instalar ${PLUGIN}:\n${(ins.stderr || ins.stdout).trim()}`); manual(); return; }
  console.log(`✓ ${PLUGIN} instalado. Reinicia Claude Code para ver sus skills (poteto-mode, principios, swarm...).`);
}
