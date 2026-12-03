// Cartões (Lumina enxuto): baralhos, revisão com repetição espaçada, lacunas, estatísticas, importar/exportar .txt (Anki)
import { observarDecks, criarDeck, renomearDeck, excluirDeck, cartoesVencidos, cartoesNovos, cartoesDoDeck, criarCartoes,
  salvarCartao, excluirCartao, registrarRevisao, observarEstatFc, estatFc } from "../../dados.js";
import { iso, somarDias } from "../../datas.js";
import { prefs } from "../../prefs.js";
import { esc } from "../../lista.js";
import { novoCartao, proximo, rotulo, montarFila, NOVO } from "./srs.js";
import { facesLacuna, lerTxt, paraTxt } from "./cartoes-base.js";
import { carregarLibs, lerPacote, AnkiError } from "./anki.js";

const $ = (s, r = document) => r.querySelector(s);
let decks = [], vencidos = [], novos = [], hojeStat = { rev: 0, ok: 0, novos: 0 }, semana = [], offs = [], deckAtual = null, cartoesDeck = [];
const aviso = () => document.dispatchEvent(new CustomEvent("cartoes-mudou"));
const restante = () => Math.max(0, (prefs().novosPorDia ?? 10) - (hojeStat.novos || 0));

async function carregar() {
  const hoje = iso(new Date());
  [vencidos, hojeStat] = await Promise.all([cartoesVencidos(hoje), estatFc(hoje)]);
  novos = await cartoesNovos(restante()); render();
}
export function abrirCartoes() {
  if (offs.length) return carregar().catch(() => {});
  const h = new Date();
  offs = [observarDecks(d => { decks = d; render(); }), observarEstatFc(iso(somarDias(h, -6)), iso(h), s => { semana = s; render(); })];
  return carregar().catch(() => {});
}
export function pararCartoes() { offs.forEach(f => f()); offs = []; decks = vencidos = novos = semana = []; }

function render() {
  const n = vencidos.length + novos.length, rev = hojeStat.rev || 0;
  $("#fc-resumo").innerHTML = `<div class="kpi"><strong>${n}</strong><span>para revisar</span></div><div class="kpi"><strong>${rev}</strong><span>revisados hoje</span></div>
    <div class="kpi"><strong>${rev ? Math.round((hojeStat.ok || 0) / rev * 100) + "%" : "—"}</strong><span>de acerto hoje</span></div>`;
  $("#fc-revisar").disabled = !n; $("#fc-revisar").textContent = n ? "Revisar agora" : "Nada para revisar agora";
  $("#fc-decks").innerHTML = decks.length ? decks.sort((a, b) => a.nome.localeCompare(b.nome)).map(d => {
    const q = vencidos.filter(c => c.deck === d.id).length + novos.filter(c => c.deck === d.id).length;
    return `<div class="deckrow"><button class="cartao" data-deck="${d.id}"><strong>${esc(d.nome)}</strong>
      <span class="muted">${d.total} ${d.total === 1 ? "cartão" : "cartões"}${q ? ` · ${q} para revisar` : ""}</span></button>
      ${q ? `<button class="btn btn--primario" data-rev="${d.id}">Revisar</button>` : ""}</div>`;
  }).join("") : `<p class="muted">Crie um baralho para começar.</p>`;
  const L = ["D", "S", "T", "Q", "Q", "S", "S"], por = Object.fromEntries(semana.map(s => [s.data, s.rev || 0])), max = Math.max(10, ...Object.values(por));
  $("#fc-semana").innerHTML = `<div class="barras barras--sm">${Array.from({ length: 7 }, (_, i) => { const d = somarDias(new Date(), i - 6), v = por[iso(d)] || 0;
    return `<div class="col" role="img" aria-label="${v} revisões"><span class="col__e">${v || ""}</span><div class="col__b ${v ? "" : "col__b--vazio"}" style="height:${v ? Math.max(8, Math.round(v / max * 80)) : 6}px"></div><span class="muted">${L[d.getDay()]}</span></div>`; }).join("")}</div>`;
}
$("#fc-decks").addEventListener("click", e => {
  const r = e.target.closest("[data-rev]"), o = e.target.closest("[data-deck]");
  if (r) revisar(r.dataset.rev); else if (o) abrirDeck(o.dataset.deck);
});
$("#fc-revisar").addEventListener("click", () => revisar());
$("#fc-novo-deck").addEventListener("click", () => { const n = prompt("Nome do baralho:"); if (n?.trim()) criarDeck(n.trim().slice(0, 60)); });

/* ---------- Revisão ---------- */
const est = $("#fc-estudo"); let fila = [], atual = null, feitas = 0, sessao = { rev: 0, ok: 0 };
async function revisar(deck) {
  await carregar(); const nv = deck ? await cartoesNovos(restante(), deck) : novos;
  fila = montarFila(vencidos, nv, deck); feitas = 0; sessao = { rev: 0, ok: 0 };
  if (!fila.length) return; $("#fc-fim").hidden = true; $("#fc-corpo").hidden = false; est.showModal(); proxima();
}
function faces(c) { return c.tipo === "lacuna" ? facesLacuna(c.frente, esc) : { frente: esc(c.frente), verso: esc(c.verso || "") }; }
function proxima() {
  atual = fila[0];
  if (!atual) { $("#fc-corpo").hidden = true; $("#fc-fim").hidden = false;
    $("#fc-fim-t").textContent = sessao.rev ? `${sessao.rev} ${sessao.rev === 1 ? "revisão" : "revisões"} · ${Math.round(sessao.ok / sessao.rev * 100)}% de acerto` : "";
    return; }
  const f = faces(atual); $("#fc-prog").textContent = `${feitas} feitos · ${fila.length} restantes`;
  $("#fc-frente").innerHTML = f.frente; $("#fc-verso").innerHTML = f.verso; $("#fc-verso").hidden = true;
  $("#fc-mostrar").hidden = false; $("#fc-notas").hidden = true;
}
$("#fc-mostrar").addEventListener("click", () => {
  const hoje = iso(new Date()), f = faces(atual);
  if (atual.tipo === "lacuna") { $("#fc-frente").innerHTML = f.verso; if (atual.verso) { $("#fc-verso").textContent = atual.verso; $("#fc-verso").hidden = false; } } else $("#fc-verso").hidden = false;
  $("#fc-notas").innerHTML = ["Errei", "Difícil", "Bom", "Fácil"].map((t, i) => `<button class="btn" data-n="${i}"><strong>${t}</strong><small>${rotulo(atual, i, hoje)}</small></button>`).join("");
  $("#fc-mostrar").hidden = true; $("#fc-notas").hidden = false;
});
$("#fc-notas").addEventListener("click", e => {
  const b = e.target.closest("[data-n]"); if (!b) return;
  const n = +b.dataset.n, c = atual, hoje = iso(new Date()), eraNovo = c.due === NOVO, p = { ...proximo(c, n, hoje), primeira: c.primeira || hoje };
  fila.shift(); Object.assign(c, p); salvarCartao(c.id, p); registrarRevisao(hoje, n > 0, eraNovo);
  sessao.rev++; if (n > 0) sessao.ok++;
  if (n === 0) fila.splice(Math.min(3, fila.length), 0, c); else feitas++;
  proxima();
});
$("#fc-sair").addEventListener("click", () => est.close()); $("#fc-fim-ok").addEventListener("click", () => est.close());
est.addEventListener("close", () => { carregar().catch(() => {}); aviso(); });

/* ---------- Baralho: cartões, importar, exportar ---------- */
const dd = $("#fc-deck-dlg");
async function abrirDeck(id) {
  deckAtual = decks.find(d => d.id === id); if (!deckAtual) return;
  $("#fc-deck-nome").textContent = deckAtual.nome; dd.showModal(); await listarCartoes();
}
async function listarCartoes() {
  cartoesDeck = await cartoesDoDeck(deckAtual.id);
  $("#fc-deck-lista").innerHTML = cartoesDeck.length ? cartoesDeck.map(c => `<button class="lin" data-c="${c.id}"><span class="lin__d">${esc(c.frente.replace(/\s+/g, " "))}</span><span class="muted">${c.tipo === "lacuna" ? "lacuna" : ""}</span></button>`).join("")
    : `<p class="muted">Nenhum cartão ainda.</p>`;
}
$("#fc-deck-lista").addEventListener("click", e => { const b = e.target.closest("[data-c]"); if (b) abrirCartao(cartoesDeck.find(c => c.id === b.dataset.c)); });
$("#fc-deck-fechar").addEventListener("click", () => dd.close());
$("#fc-deck-add").addEventListener("click", () => abrirCartao(null));
$("#fc-deck-renomear").addEventListener("click", () => { const n = prompt("Novo nome:", deckAtual.nome); if (n?.trim()) { renomearDeck(deckAtual.id, n.trim().slice(0, 60)); $("#fc-deck-nome").textContent = n.trim(); } });
$("#fc-deck-excluir").addEventListener("click", async () => { if (confirm(`Excluir "${deckAtual.nome}" e todos os cartões dele?`)) { await excluirDeck(deckAtual.id); dd.close(); carregar().catch(() => {}); aviso(); } });
$("#fc-deck-exportar").addEventListener("click", () => {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([paraTxt(cartoesDeck)], { type: "text/plain" }));
  a.download = `${deckAtual.nome.replace(/[^\w-]+/g, "_")}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});
$("#fc-deck-importar").addEventListener("change", async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  let l = lerTxt(await f.text()); if (!l.length) return alert("Não encontrei cartões nesse arquivo (use o .txt do Anki, com frente e verso separados por tabulação).");
  if (l.length > 500 && !confirm(`O arquivo tem ${l.length} cartões. Importar os primeiros 500?`)) return; l = l.slice(0, 500);
  await criarCartoes(deckAtual.id, l.map(c => ({ ...c, ...novoCartao() }))); await listarCartoes(); carregar().catch(() => {}); aviso();
});

/* ---------- Formulário do cartão ---------- */
const cd = $("#fc-card-dlg"), cf = $("#fc-card-form"); let cedit = null, tipo = "basico";
const setTipo = t => { tipo = t; document.querySelectorAll("[data-ftipo]").forEach(b => b.setAttribute("aria-pressed", b.dataset.ftipo === t));
  $("#fc-verso-l").firstChild.textContent = t === "lacuna" ? "Extra (opcional, aparece na resposta)" : "Verso"; $("#fc-dica").hidden = t !== "lacuna"; };
document.querySelectorAll("[data-ftipo]").forEach(b => b.addEventListener("click", () => setTipo(b.dataset.ftipo)));
function abrirCartao(c) {
  cedit = c; cf.reset(); setTipo(c?.tipo || "basico"); cf.frente.value = c?.frente || ""; cf.verso.value = c?.verso || "";
  $("#fc-card-excluir").hidden = !c; $("#fc-card-novo").hidden = !!c; $("#fc-card-erro").hidden = true; cd.showModal(); cf.frente.focus();
}
async function salvarCartaoForm(outro) {
  const frente = cf.frente.value.trim(), verso = cf.verso.value.trim();
  if (!frente || (tipo === "basico" && !verso) || (tipo === "lacuna" && !/\{\{[\s\S]+?\}\}/.test(frente))) { $("#fc-card-erro").hidden = false; return; }
  const d = { tipo, frente, verso };
  if (cedit) await salvarCartao(cedit.id, d); else await criarCartoes(deckAtual.id, [{ ...d, ...novoCartao() }]);
  if (outro) { cf.reset(); setTipo(tipo); cf.frente.focus(); } else cd.close();
  await listarCartoes(); aviso();
}
cf.addEventListener("submit", e => { e.preventDefault(); salvarCartaoForm(false); });
$("#fc-card-novo").addEventListener("click", () => salvarCartaoForm(true));
$("#fc-card-cancelar").addEventListener("click", () => cd.close());
$("#fc-card-excluir").addEventListener("click", async () => { if (cedit && confirm("Excluir este cartão?")) { await excluirCartao(cedit); cd.close(); await listarCartoes(); aviso(); } });

/* ---------- Importar do Anki (.apkg / .colpkg) ---------- */
const ad = $("#apkg-dlg"); let apk = null;   // { buffer, libs, lido }
const MAX_IMPORTAR = 5000;
const textoRel = r => [r.midia && `${r.midia} imagem(ns)/áudio(s) não são importados (só o texto)`, r.ignorados && `${r.ignorados} cartão(ões) de tipo não suportado foram ignorados`, r.truncados && `${r.truncados} texto(s) muito longos foram cortados`].filter(Boolean).join(" · ");
function mostrarResumoApkg() {
  const total = apk.lido.baralhos.reduce((s, b) => s + b.cartoes.length, 0);
  $("#apkg-resumo").textContent = total ? `Encontrei ${apk.lido.baralhos.length} ${apk.lido.baralhos.length === 1 ? "baralho" : "baralhos"} e ${total} cartões.${total > MAX_IMPORTAR ? ` Serão importados os primeiros ${MAX_IMPORTAR}.` : ""}` : "Nenhum cartão utilizável neste pacote.";
  $("#apkg-lista").innerHTML = apk.lido.baralhos.map(b => `<div class="lin"><span class="lin__d">${esc(b.nome)}</span><strong>${b.cartoes.length}</strong></div>`).join("");
  $("#apkg-aviso").textContent = textoRel(apk.lido.relatorio); $("#apkg-importar").disabled = !total; $("#apkg-prog").textContent = "";
}
$("#fc-apkg").addEventListener("change", async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try {
    const libs = await carregarLibs(), buffer = await f.arrayBuffer(); $("#apkg-progresso").checked = true;
    apk = { libs, buffer, lido: await lerPacote(buffer, libs, { progresso: true }) }; mostrarResumoApkg(); ad.showModal();
  } catch (err) { alert(err instanceof AnkiError ? err.message : `Não consegui ler este arquivo. ${err.message || ""}`); }
});
$("#apkg-progresso").addEventListener("change", async e => { if (apk) { apk.lido = await lerPacote(apk.buffer, apk.libs, { progresso: e.target.checked }); mostrarResumoApkg(); } });
$("#apkg-cancelar").addEventListener("click", () => ad.close());
$("#apkg-importar").addEventListener("click", async () => {
  if (!apk) return; const btn = $("#apkg-importar"); btn.disabled = true; let feitos = 0, falta = MAX_IMPORTAR;
  const total = Math.min(MAX_IMPORTAR, apk.lido.baralhos.reduce((s, b) => s + b.cartoes.length, 0));
  try {
    for (const b of apk.lido.baralhos) {
      if (falta <= 0) break;
      const lista = b.cartoes.slice(0, falta), existente = decks.find(d => d.nome === b.nome), id = existente?.id || (await criarDeck(b.nome)).id;
      for (let i = 0; i < lista.length; i += 400) {
        const parte = lista.slice(i, i + 400); await criarCartoes(id, parte.map(c => ({ ...novoCartao(), ...c })));
        feitos += parte.length; $("#apkg-prog").textContent = `Importando… ${feitos} de ${total}`;
      }
      falta -= lista.length;
    }
    ad.close(); apk = null; await carregar().catch(() => {}); aviso();
  } catch (err) { $("#apkg-prog").textContent = `Parou em ${feitos} de ${total}: ${err.message || "erro"}. Confira a internet e tente de novo (o que já entrou não duplica ao reimportar só se você apagar o baralho antes).`; btn.disabled = false; }
});
