// Fase C · guardrails: lo que nunca debe pasar es una regla ejecutable (regex), no un consejo en un prompt.
// Una regla solo se activa si pasa sus propios ejemplos: el patrón debe detectar lo que viola y dejar pasar lo que no.
//
// Formato de guardrails/reglas.json:
//   [{ "id": "G1", "descripcion": "…", "patron": "regex", "banderas": "i",
//      "aplicaA": "respuesta" | "archivos", "extensiones": [".js"],
//      "ejemplos": { "viola": ["…"], "noViola": ["…"] } }]
//
// Uso como comprobación de CI (sale con 1 si algo viola una regla de tipo "archivos"):
//   node runner/guardrails.mjs --check [carpeta] [--reglas guardrails/reglas.json]
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

export function cargarReglas(archivo) {
  if (!existsSync(archivo)) return [];
  return JSON.parse(readFileSync(archivo, 'utf8'));
}

export function validarRegla(r) {
  let re;
  try { re = new RegExp(r.patron, r.banderas ?? ''); } catch (e) { return `patrón inválido: ${e.message}`; }
  const viola = r.ejemplos?.viola ?? [];
  const noViola = r.ejemplos?.noViola ?? [];
  if (!viola.length || !noViola.length) return 'faltan ejemplos (hacen falta de lo que viola y de lo que no)';
  for (const t of viola) if (!re.test(t)) return `no detecta un caso que viola: ${t.slice(0, 60)}`;
  for (const t of noViola) if (re.test(t)) return `detecta un caso legítimo: ${t.slice(0, 60)}`;
  return null;
}

export const viola = (regla, texto) => new RegExp(regla.patron, regla.banderas ?? '').test(texto);

// Añade reglas nuevas y válidas al archivo; devuelve las que no pasaron la validación.
export function incorporar(archivo, nuevas) {
  const actuales = cargarReglas(archivo);
  const rechazadas = [];
  for (const r of nuevas) {
    const motivo = validarRegla(r);
    if (motivo) { rechazadas.push({ regla: r, motivo }); continue; }
    if (actuales.some((a) => a.patron === r.patron && a.aplicaA === r.aplicaA)) continue;
    actuales.push({ ...r, id: `G${actuales.length + 1}` });
  }
  mkdirSync(dirname(archivo), { recursive: true });
  writeFileSync(archivo, JSON.stringify(actuales, null, 2));
  return rechazadas;
}

const IGNORAR = new Set(['node_modules', '.git', 'agentsloop-out', 'dist', 'build']);
function* archivos(dir) {
  for (const n of readdirSync(dir)) {
    if (IGNORAR.has(n)) continue;
    const p = join(dir, n);
    if (statSync(p).isDirectory()) yield* archivos(p); else yield p;
  }
}

export function revisarArchivos(reglas, carpeta) {
  const hallazgos = [];
  const delProyecto = reglas.filter((r) => r.aplicaA === 'archivos');
  if (!delProyecto.length) return hallazgos;
  for (const f of archivos(carpeta)) {
    const aplicables = delProyecto.filter((r) => !r.extensiones?.length || r.extensiones.includes(extname(f)));
    if (!aplicables.length) continue;
    let texto; try { texto = readFileSync(f, 'utf8'); } catch { continue; }
    for (const r of aplicables) if (viola(r, texto)) hallazgos.push({ regla: r.id, descripcion: r.descripcion, archivo: f });
  }
  return hallazgos;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  if (a[0] !== '--check') { console.error('Uso: node runner/guardrails.mjs --check [carpeta] [--reglas archivo]'); process.exit(2); }
  const i = a.indexOf('--reglas');
  const reglas = cargarReglas(resolve(i > -1 ? a[i + 1] : 'guardrails/reglas.json'));
  const carpeta = resolve(a[1] && !a[1].startsWith('--') ? a[1] : '.');
  const h = revisarArchivos(reglas, carpeta);
  for (const x of h) console.log(`✗ ${x.regla} · ${x.archivo}\n  ${x.descripcion}`);
  console.log(h.length ? `\n${h.length} violación(es)` : `Sin violaciones (${reglas.filter((r) => r.aplicaA === 'archivos').length} reglas de archivos)`);
  process.exit(h.length ? 1 : 0);
}
