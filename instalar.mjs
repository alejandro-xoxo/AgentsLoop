#!/usr/bin/env node
// Instala las skills de AgentsLoop en cualquier proyecto con un solo comando.
//
//   node /ruta/AgentsLoop/instalar.mjs                 → en el proyecto actual (./.claude/skills)
//   node /ruta/AgentsLoop/instalar.mjs /ruta/proyecto  → en otro proyecto
//   node /ruta/AgentsLoop/instalar.mjs --global        → para todos tus proyectos (~/.claude/skills)
//   añade --forzar para sobrescribir una skill ya instalada
//
// Después, en Claude Code dentro del proyecto: /crear-skill-verificacion
import { cpSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const global = args.includes('--global');
const forzar = args.includes('--forzar');
const proyecto = args.find((a) => !a.startsWith('--'));

const destino = global ? join(homedir(), '.claude', 'skills') : join(resolve(proyecto ?? '.'), '.claude', 'skills');

if (!global && proyecto && !existsSync(resolve(proyecto))) { console.error(`No existe la carpeta ${resolve(proyecto)}`); process.exit(1); }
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
console.log(`Siguiente: abre Claude Code en el proyecto y escribe /crear-skill-verificacion`);
