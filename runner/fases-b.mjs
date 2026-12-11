// Fase B · feedback loop. Los fallos de aquí vuelven a la fase A como criterios nuevos.
//   B1: comandos de comprobación del proyecto (typecheck, lint, tests).
//   B2: un agente-usuario usa la app real, solo contra una URL local o de preview.
import { spawnSync } from 'node:child_process';

// ---------- B1 ----------
export function correrComprobaciones(comandos = [], cwd) {
  return comandos.map((comando) => {
    const r = spawnSync(comando, { cwd, shell: true, encoding: 'utf8', timeout: 5 * 60_000 });
    return { comando, ok: r.status === 0, salida: `${r.stdout ?? ''}${r.stderr ?? ''}`.slice(-1500) };
  });
}

// ---------- B2 ----------
const LOCALES = /^(localhost|127\.0\.0\.1|\[::1\]|.*\.localhost)$/;

// Se niega si detecta producción: coincide con urlsProhibidas, o no es local ni está en la lista de previews permitidas.
export function comprobarUrl(url, entorno = {}) {
  let u;
  try { u = new URL(url); } catch { return `URL inválida: ${url}`; }
  for (const p of entorno.urlsProhibidas ?? []) if (new RegExp(p).test(url)) return `La URL coincide con una prohibida (${p}): parece producción.`;
  if (LOCALES.test(u.hostname)) return null;
  for (const p of entorno.urlsPreviewPermitidas ?? []) if (new RegExp(p).test(url)) return null;
  return `La URL ${u.hostname} no es local ni está en urlsPreviewPermitidas: se niega por si es producción.`;
}

export function jsonAFallos(res) {
  return (res.fallos ?? []).filter((f) => f?.descripcion && f?.comprobacion);
}
