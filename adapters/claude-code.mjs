// Adaptador para Claude Code en modo no interactivo: `claude -p` con el prompt por stdin.
// Contrato de todo adaptador: default export async ({ rol, sistema, prompt, modelo, config, cwd }) => string
// NOTA: los flags (-p, --model, --append-system-prompt) siguen la CLI de Claude Code; no se han probado
// aún contra un modelo real desde este repo. Los argumentos extra se ponen en config.adaptadores["claude-code"].args.
import { spawn } from 'node:child_process';

export default async function run({ sistema, prompt, modelo, config, cwd }) {
  const cfg = config.adaptadores?.['claude-code'] ?? {};
  const args = ['-p', '--output-format', 'text'];
  if (modelo) args.push('--model', modelo);
  if (sistema) args.push('--append-system-prompt', sistema);
  args.push(...(cfg.args ?? []));
  return new Promise((resolve, reject) => {
    const p = spawn(cfg.comando ?? 'claude', args, { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = ''; let err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(`claude salió con ${code}: ${err.slice(0, 400)}`))));
    p.stdin.end(prompt);
  });
}
