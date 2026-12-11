// Adaptador genérico: sirve para cualquier agente que se pueda lanzar por terminal.
// En la configuración: "shell": { "comando": "mi-agente --prompt-file {{prompt_file}}" }
// El prompt completo (sistema + tarea) se escribe en un archivo temporal y la respuesta es la salida estándar.
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export default async function run({ sistema, prompt, config, cwd }) {
  const comando = config.adaptadores?.shell?.comando;
  if (!comando) throw new Error('Falta adaptadores.shell.comando en la configuración');
  const dir = mkdtempSync(join(tmpdir(), 'agentsloop-'));
  const archivo = join(dir, 'prompt.md');
  writeFileSync(archivo, `${sistema ? `${sistema}\n\n---\n\n` : ''}${prompt}`);
  try {
    return await new Promise((resolve, reject) => {
      const p = spawn('sh', ['-c', comando.replaceAll('{{prompt_file}}', archivo)], { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
      let out = ''; let err = '';
      p.stdout.on('data', (d) => (out += d));
      p.stderr.on('data', (d) => (err += d));
      p.on('error', reject);
      p.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(`El comando salió con ${code}: ${err.slice(0, 400)}`))));
    });
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
