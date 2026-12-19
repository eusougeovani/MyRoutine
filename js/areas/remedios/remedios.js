// Remédios — área própria: o que tomar hoje, adesão dos últimos 7 dias e cadastro
import { observarMeds, observarLogs, marcarTomado } from "../../dados.js";
import { ocorrencias } from "../../meds.js";
import { iso, somarDias } from "../../datas.js";
import { itemHTML, esc } from "../../lista.js";
import { abrirMed } from "../../meds-ui.js";
import { aviso } from "../../avisos.js";

const $ = (s, r = document) => r.querySelector(s);
const p2 = n => String(n).padStart(2, "0"), L = ["D", "S", "T", "Q", "Q", "S", "S"];
const ehRemedio = m => !m.cat || m.cat === "remedio";
let meds = [], logs = [], offs = [], hoje = [];
const kpi = (v, t) => `<div class="kpi"><strong>${v}</strong><span>${t}</span></div>`;

export function iniciarRemedios() {
  const h = new Date();
  offs = [observarMeds(m => { meds = m.filter(ehRemedio); render(); }), observarLogs(iso(somarDias(h, -6)), iso(h), l => { logs = l; render(); })];
}
export function pararRemedios() { offs.forEach(f => f()); offs = []; meds = logs = hoje = []; }

function render() {
  const a = new Date(), h = iso(a), hm = `${p2(a.getHours())}:${p2(a.getMinutes())}`;
  hoje = ocorrencias(meds, h, h, logs).sort((x, y) => x.hora.localeCompare(y.hora));
  const tom = hoje.filter(i => i.feito).length, pend = hoje.filter(i => !i.feito && i.hora <= hm).length, prox = hoje.find(i => !i.feito && i.hora > hm);
  $("#rm-kpis").innerHTML = kpi(`${tom}/${hoje.length}`, "tomados hoje") + kpi(prox ? prox.hora : hoje.length ? "—" : "—", prox ? "próximo horário" : "sem mais hoje") + kpi(String(pend), pend === 1 ? "para tomar agora" : "para tomar agora");
  $("#rm-hoje").innerHTML = hoje.length ? `<ul class="itens">${hoje.map(itemHTML).join("")}</ul>` : `<p class="muted">Nenhum remédio programado para hoje.</p>`;
  $("#rm-semana").innerHTML = meds.length ? `<div class="barras barras--sm">${Array.from({ length: 7 }, (_, i) => {
    const d = somarDias(a, i - 6), oc = ocorrencias(meds, iso(d), iso(d), logs), tot = oc.length, ok = oc.filter(x => x.feito).length;
    return `<div class="col" role="img" aria-label="${tot ? `${ok} de ${tot} tomados` : "sem remédios"}"><span class="col__e">${tot ? `${ok}/${tot}` : ""}</span>
      <div class="col__b ${tot ? "" : "col__b--vazio"}" style="height:${tot ? Math.max(8, Math.round(ok / tot * 80)) : 6}px"></div><span class="muted">${L[d.getDay()]}</span></div>`;
  }).join("")}</div>` : "";
  $("#rm-lista").innerHTML = meds.length ? meds.map(m => `<button class="cartao" data-med="${m.id}"><div class="catlin__t"><strong>${esc(m.nome)}</strong><span>${(m.horarios || []).join(", ")}</span></div>
    <span class="muted">${esc(m.dose || "")}${m.dose ? " · " : ""}${m.ativo === false ? "pausado" : m.dias?.length ? m.dias.map(d => L[d]).join(" ") : "todos os dias"}</span></button>`).join("")
    : `<p class="muted">Nenhum remédio cadastrado ainda.</p>`;
}
$("#rm-hoje").addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const it = hoje.find(x => x.id === b.closest(".item")?.dataset.id); if (!it) return;
  if (b.dataset.act === "toggle") { marcarTomado(it.medId, it.data, it.hora, !it.feito); aviso(it.feito ? "Desmarcado" : `${it.titulo}: tomado ✓`, () => marcarTomado(it.medId, it.data, it.hora, it.feito)); } else abrirMed(it.medId);
});
$("#rm-lista").addEventListener("click", e => { const b = e.target.closest("[data-med]"); if (b) abrirMed(b.dataset.med); });
$("#rm-novo").addEventListener("click", () => abrirMed(null));
