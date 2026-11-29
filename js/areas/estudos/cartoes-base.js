// Texto dos cartões: lacunas {{assim}} e importar/exportar o .txt do Anki ("Notes in Plain Text", separado por tabulação)
export const temLacuna = t => /\{\{[\s\S]+?\}\}/.test(t);
export const limpar = t => String(t).replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").trim();
// esc: função que escapa HTML (o texto sempre é escapado antes de virar marcação)
export function facesLacuna(texto, esc) {
  const e = esc(texto);
  return { frente: e.replace(/\{\{([\s\S]+?)\}\}/g, '<mark class="oculto">[…]</mark>'), verso: e.replace(/\{\{([\s\S]+?)\}\}/g, "<mark>$1</mark>") };
}
export function lerTxt(txt) {
  const out = [];
  for (const linha of txt.split(/\r?\n/)) {
    if (!linha.trim() || linha.startsWith("#")) continue;
    const col = linha.includes("\t") ? linha.split("\t") : linha.split(";");
    const f = limpar(col[0] || "").replace(/\{\{c\d+::([\s\S]+?)(?:::[\s\S]*?)?\}\}/g, "{{$1}}"), v = limpar(col[1] || "");
    if (!f) continue;
    if (temLacuna(f)) out.push({ tipo: "lacuna", frente: f, verso: "" });
    else if (v) out.push({ tipo: "basico", frente: f, verso: v });
  }
  return out;
}
export const paraTxt = cards => "#separator:tab\n#html:true\n" + cards.map(c => c.tipo === "lacuna"
  ? c.frente.replace(/\{\{([\s\S]+?)\}\}/g, "{{c1::$1}}").replace(/\n/g, "<br>") + "\t"
  : `${c.frente.replace(/\n/g, "<br>")}\t${(c.verso || "").replace(/\n/g, "<br>")}`).join("\n");
