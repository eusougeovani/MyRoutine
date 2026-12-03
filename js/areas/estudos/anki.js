// Importar pacotes do Anki (.apkg / .colpkg) — adaptado do LuminaBoard.
// Só texto: imagens, áudio e formatação HTML são descartados. Sem DOM e sem Firebase (as bibliotecas entram por parâmetro).
//   libs = { JSZip, SQL (resultado de initSqlJs), zstdDecompress(bytes) → Promise<Uint8Array> }
import { iso, somarDias } from "../../datas.js";

const SEP = "\x1f", MAX_TEXTO = 2000;
export class AnkiError extends Error { constructor(codigo, msg) { super(msg); this.codigo = codigo; } }

/* ---------- Bibliotecas (hospedadas em js/vendor, baixadas só ao importar) ---------- */
let cache = null;
const carregarScript = url => new Promise((ok, erro) => {
  const s = document.createElement("script"); s.src = url; s.onload = () => ok();
  s.onerror = () => erro(new Error("Não foi possível carregar o componente de importação (sem internet?).")); document.head.appendChild(s);
});
export async function carregarLibs() {
  if (cache) return cache;
  const v = f => new URL(`../../vendor/${f}`, import.meta.url).href;
  await Promise.all([carregarScript(v("jszip.min.js")), carregarScript(v("sql-wasm.js"))]);
  const SQL = await window.initSqlJs({ locateFile: v });
  return (cache = { JSZip: window.JSZip, SQL, zstdDecompress: async b => (await import(v("fzstd.js"))).decompress(b) });
}

/* ---------- Texto ---------- */
const ENT = { nbsp: " ", lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" };
const decodificar = t => t.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&(nbsp|lt|gt|quot|apos|amp);/g, (_, n) => ENT[n]);
export function htmlParaTexto(html, cont = { midia: 0 }) {
  let t = String(html ?? "");
  t = t.replace(/\[sound:[^\]]*\]/g, () => { cont.midia++; return ""; }).replace(/<img\b[^>]*>/gi, () => { cont.midia++; return ""; });
  t = t.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|li|tr|h[1-6])>/gi, "\n").replace(/<(div|p)\b[^>]*>/gi, "\n").replace(/<li\b[^>]*>/gi, "• ").replace(/<[^>]+>/g, "");
  return decodificar(t).replace(/\u00a0/g, " ").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
export const numerosLacuna = t => [...new Set([...String(t).matchAll(/\{\{c(\d+)::/g)].map(m => +m[1]))];
// Lacuna n do Anki → cartão nosso: esconde só a lacuna n e deixa as outras visíveis
export const lacunaN = (t, n) => t.replace(/\{\{c(\d+)::([\s\S]*?)(?:::[\s\S]*?)?\}\}/g, (_, k, r) => (+k === n ? `{{${r}}}` : r));

/* ---------- Agendamento: o que já foi estudado no Anki vira revisão com data ---------- */
function agendar(c, { crt, agora, hoje, progresso }) {
  if (!progresso || c.type === 0) return {};            // novo (ou sem progresso): entra como cartão novo
  const ankiHoje = Math.floor((agora / 1000 - crt) / 86400), venc = c.odid ? c.odue : c.due;
  const base = { ease: Math.min(3.5, Math.max(1.3, (c.factor || 2500) / 1000)), lapses: Math.max(0, c.lapses || 0), primeira: hoje };
  if (c.type === 2) {
    const int = Math.min(3650, Math.max(1, c.ivl || 1)), d = Math.max(-3650, Math.min(3650, venc - ankiHoje));
    return { ...base, int, reps: Math.max(1, c.reps || 1), due: iso(somarDias(new Date(agora), d)) };
  }
  return { ...base, int: 0, reps: 0, due: hoje };       // aprendendo/reaprendendo: volta hoje, do começo
}
const linhas = (db, sql) => { const r = db.exec(sql); return r.length ? r[0].values.map(v => Object.fromEntries(r[0].columns.map((c, i) => [c, v[i]]))) : []; };
const limitar = (t, rel) => (t.length <= MAX_TEXTO ? t : (rel.truncados++, t.slice(0, MAX_TEXTO)));

/* ---------- Leitura ---------- */
export async function lerPacote(buffer, libs, { progresso = true, agora = Date.now() } = {}) {
  let zip; try { zip = await libs.JSZip.loadAsync(buffer); } catch { throw new AnkiError("NAO_ZIP", "Este arquivo não é um pacote do Anki válido (.apkg ou .colpkg)."); }
  const entrada = ["collection.anki21b", "collection.anki21", "collection.anki2"].find(n => zip.file(n));
  if (!entrada) throw new AnkiError("SEM_COLECAO", "Não encontrei a coleção dentro do pacote.");
  let bytes = await zip.file(entrada).async("uint8array"); if (entrada.endsWith("anki21b")) bytes = await libs.zstdDecompress(bytes);
  let db; try { db = new libs.SQL.Database(bytes); } catch { throw new AnkiError("BANCO", "Não consegui abrir o banco de dados do pacote."); }
  try {
    const tabelas = linhas(db, "SELECT name FROM sqlite_master WHERE type='table'").map(r => r.name);
    const notas = linhas(db, "SELECT id, mid, flds, tags FROM notes");
    if (entrada === "collection.anki2" && notas.length <= 1 && notas.some(n => /update to the latest Anki/i.test(n.flds)))
      throw new AnkiError("PACOTE_VAZIO", "Este pacote foi exportado sem compatibilidade com versões antigas e traz só um aviso. No Anki, exporte de novo marcando “Support older Anki versions”.");
    const col = linhas(db, "SELECT crt, models, decks FROM col LIMIT 1")[0] || { crt: agora / 1000, models: "", decks: "" };
    const nomes = {};
    if (tabelas.includes("decks")) linhas(db, "SELECT id, name FROM decks").forEach(d => (nomes[d.id] = String(d.name).replace(/\x1f/g, "::")));
    else { try { Object.values(JSON.parse(col.decks || "{}")).forEach(d => (nomes[d.id] = d.name)); } catch { /* sem nomes */ } }
    let modelos = {}; try { modelos = JSON.parse(col.models || "{}"); } catch { /* esquema novo: detecta lacuna pelo texto */ }
    const porNota = new Map();
    linhas(db, "SELECT id, nid, did, ord, type, queue, due, ivl, factor, reps, lapses, odid, odue FROM cards").forEach(c => { (porNota.get(c.nid) || porNota.set(c.nid, []).get(c.nid)).push(c); });
    const rel = { midia: 0, truncados: 0, ignorados: 0, vazias: 0 }, cont = { midia: 0 }, hoje = iso(new Date(agora)), ctx = { crt: col.crt, agora, hoje, progresso };
    const porBaralho = new Map();
    for (const n of notas) {
      const cards = (porNota.get(n.id) || []).sort((a, b) => a.ord - b.ord); if (!cards.length) { rel.vazias++; continue; }
      const campos = String(n.flds).split(SEP).map(f => htmlParaTexto(f, cont)), modelo = modelos[n.mid];
      const ehLacuna = (modelo && modelo.type === 1) || /\{\{c\d+::/.test(campos[0] || ""), nome = nomes[cards[0].odid || cards[0].did] || "Importado", saida = [];
      if (ehLacuna) {
        const texto = limitar(campos[0] || "", rel), extra = limitar(campos.slice(1).filter(Boolean).join("\n"), rel), validos = new Set(numerosLacuna(texto));
        for (const c of cards) { if (!validos.has(c.ord + 1)) { rel.ignorados++; continue; } saida.push({ tipo: "lacuna", frente: lacunaN(texto, c.ord + 1), verso: extra, ...agendar(c, ctx) }); }
        if (!texto || !saida.length) rel.vazias++;
      } else {
        const f = limitar(campos[0] || "", rel), v = limitar(campos.slice(1).filter(Boolean).join("\n"), rel);
        for (const c of cards) {
          if (c.ord === 0 && f && v) saida.push({ tipo: "basico", frente: f, verso: v, ...agendar(c, ctx) });
          else if (c.ord === 1 && f && v) saida.push({ tipo: "basico", frente: v, verso: f, ...agendar(c, ctx) });   // cartão invertido
          else rel.ignorados++;
        }
        if (!saida.length) rel.vazias++;
      }
      if (saida.length) { if (!porBaralho.has(nome)) porBaralho.set(nome, []); porBaralho.get(nome).push(...saida); }
    }
    rel.midia = cont.midia;
    return { baralhos: [...porBaralho.entries()].map(([nome, cartoes]) => ({ nome: nome.slice(0, 60), cartoes })), relatorio: rel };
  } finally { db.close(); }
}
