// Agente simulado para probar el ciclo sin gastar tokens. Se comporta así (objetivo: commits):
//  - la skill vacía no enseña nada;
//  - al evaluador le basta ver el examen A para "memorizar" la respuesta de A1 (el fallo típico);
//  - eso saca 100 en A pero falla el examen oculto B, y solo al avisarle del fallo generaliza.
export default async function run({ rol, sistema = '', prompt }) {
  if (rol === 'coordinador') {
    return JSON.stringify({
      criterios: [{ id: 'C1', descripcion: 'El mensaje sigue tipo(JEN-n): descripción', comprobacion: 'regex ^\\w+\\(JEN-\\d+\\): \\S' }],
      tareasA: [{ id: 'A1', enunciado: 'Commit de un cambio en el login (JEN-10)' }],
      tareasB: [{ id: 'B1', enunciado: 'Commit de un cambio en la facturación (JEN-22)' }],
    });
  }
  if (rol === 'examinado') {
    const ids = [...prompt.matchAll(/^### (\w+)/gm)].map((m) => m[1]);
    return ids.map((id) => {
      const respuesta = sistema.includes('REGLA-GENERAL') ? 'fix(JEN-1): arreglar algo'
        : sistema.includes('RESPUESTA-A1') && id === 'A1' ? 'fix(JEN-10): arreglar login'
        : 'arreglo cosas';
      return `## ${id}\n${respuesta}\nFALTA: nada`;
    }).join('\n\n');
  }
  if (rol === 'calificador') {
    const bloques = prompt.split(/^=== COPIA (\d+) ===$/m).slice(1);
    const copias = [];
    for (let i = 0; i < bloques.length; i += 2) {
      const ok = [...bloques[i + 1].matchAll(/^## \w+\n(.*)$/gm)].every((m) => /^\w+\(JEN-\d+\): \S/.test(m[1]));
      copias.push({ copia: +bloques[i], criterios: [{ id: 'C1', ok, motivo: ok ? 'formato correcto' : 'sin formato tipo(JEN-n)' }] });
    }
    return JSON.stringify({ copias });
  }
  if (rol === 'evaluador') {
    const actual = (prompt.match(/<skill-actual>([\s\S]*?)<\/skill-actual>/) || [])[1] || '';
    const generalizar = prompt.includes('FALLO_EXAMEN_OCULTO');
    const nueva = generalizar ? `${actual}\nREGLA-GENERAL: usa tipo(JEN-n): descripción` : `${actual}\nRESPUESTA-A1`;
    return `<analisis>${generalizar ? 'Generalizo la regla.' : 'Añado la respuesta vista.'}</analisis>\n<skill>\n${nueva}\n</skill>\n<prohibido>\n${generalizar ? '- Terminar el mensaje de commit con punto final' : ''}\n</prohibido>`;
  }
  if (rol === 'guardrail') {
    return JSON.stringify({ regla: { descripcion: 'El mensaje de commit no termina en punto', patron: '\\S\\.$', banderas: 'm', aplicaA: 'respuesta', extensiones: [], ejemplos: { viola: ['fix(JEN-1): algo.'], noViola: ['fix(JEN-1): algo'] } } });
  }
  if (rol === 'usuarioQA') return JSON.stringify({ pasos: [{ paso: 'abrir la página', visto: 'carga', ok: true }], fallos: [] });
  throw new Error(`rol sin simular: ${rol}`);
}
