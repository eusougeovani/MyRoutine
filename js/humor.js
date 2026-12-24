import { observarMoods, salvarMood, removerMood } from "./dados.js";
import { iso, somarDias, inicioSemana, fmt } from "./datas.js";
import { NIVEIS, TAGS, media, nivelDe, emojiDe } from "./humor-base.js";
import { esc } from "./lista.js";
import { aviso } from "./avisos.js";

const $ = (s, r = document) => r.querySelector(s);
const form = $("#humor-form");
let offHoje, offPer, listaHoje = [], listaPer = [], estado = { modo: "semana", ref: new Date() };
const LETRAS = ["S", "T", "Q", "Q", "S", "S", "D"];

$("#humor-niveis").innerHTML = NIVEIS.map(n => `
  <label class="nivel"><input type="radio" name="nivel" value="${n.n}" required>
  <span><b aria-hidden="true">${n.e}</b><small>${n.r}</small></span></label>`).join("");
$("#humor-tags").innerHTML = TAGS.map(t =>
  `<label class="chip"><input type="checkbox" name="tag" value="${esc(t)}"><span>${esc(t)}</span></label>`).join("");

form.addEventListener("input", () => ($("#humor-ok").hidden = true));
form.addEventListener("submit", e => {
  e.preventDefault();
  const ag = new Date(), p = n => String(n).padStart(2, "0");
  salvarMood({ data: iso(ag), hora: `${p(ag.getHours())}:${p(ag.getMinutes())}`, nivel: +form.nivel.value,
    tags: [...form.querySelectorAll('[name="tag"]:checked')].map(c => c.value), nota: form.nota.value.trim(),
    ...(form.energia.value ? { energia: +form.energia.value } : {}), ...(form.estimulo.value ? { estimulo: form.estimulo.value } : {}) });
  form.reset(); $("#humor-ok").hidden = false; aviso("Humor registrado ✓");
});

function renderHoje() {
  const l = [...listaHoje].sort((a, b) => a.hora.localeCompare(b.hora));
  $("#humor-hoje").innerHTML = l.length ? `<ul class="itens">${l.map(m => {
    const n = nivelDe(m.nivel);
    return `<li class="reg"><span class="reg__e" aria-hidden="true">${n.e}</span>
      <div class="reg__c"><strong>${m.hora} · ${n.r}</strong>
      ${m.energia != null ? `<span class="muted">Energia ${m.energia}%</span>` : ""}${m.estimulo ? `<span class="muted">Estímulo: ${{ hipo: "pouco", medida: "na medida", hiper: "demais" }[m.estimulo]}</span>` : ""}
      ${m.tags?.length ? `<span class="muted">${m.tags.map(esc).join(", ")}</span>` : ""}
      ${m.nota ? `<p>${esc(m.nota)}</p>` : ""}</div>
      <button class="btn btn--fantasma" data-del="${m.id}" aria-label="Apagar registro das ${m.hora}">Apagar</button></li>`;
  }).join("")}</ul>` : `<p class="muted">Nenhum registro hoje ainda.</p>`;
}
$("#humor-hoje").addEventListener("click", e => {
  const b = e.target.closest("[data-del]");
  if (b && confirm("Apagar este registro?")) removerMood(b.dataset.del);
});

/* ---------- Visão geral (semana / mês) ---------- */
function faixa() {
  const r = estado.ref;
  if (estado.modo === "semana") { const i = inicioSemana(r); return [iso(i), iso(somarDias(i, 6))]; }
  return [iso(new Date(r.getFullYear(), r.getMonth(), 1)), iso(new Date(r.getFullYear(), r.getMonth() + 1, 0))];
}
function assinar() {
  offPer?.(); const [a, b] = faixa();
  offPer = observarMoods(a, b, l => { listaPer = l; renderPer(); });
  renderPer();
}
function renderPer() {
  const r = estado.ref, sem = estado.modo === "semana", i0 = inicioSemana(r);
  $("#humor-rotulo").textContent = sem
    ? `${fmt(i0, { day: "numeric", month: "short" })} a ${fmt(somarDias(i0, 6), { day: "numeric", month: "short" })}`
    : fmt(r, { month: "long", year: "numeric" });
  document.querySelectorAll("[data-hper]").forEach(b => b.setAttribute("aria-pressed", b.dataset.hper === estado.modo));

  const por = {}; listaPer.forEach(x => (por[x.data] ||= []).push(x));
  const m = media(listaPer);
  $("#humor-resumo").innerHTML = m == null ? "Nenhum registro neste período."
    : `Em média: ${emojiDe(m)} ${nivelDe(m).r} · ${listaPer.length} ${listaPer.length === 1 ? "registro" : "registros"}`;

  let g = "";
  if (sem) {
    g = `<div class="barras">${Array.from({ length: 7 }, (_, n) => {
      const d = somarDias(i0, n), v = media(por[iso(d)] || []);
      return `<div class="col" role="img" aria-label="${fmt(d, { weekday: "long" })}: ${v == null ? "sem registro" : nivelDe(v).r}">
        <span class="col__e">${emojiDe(v)}</span>
        <div class="col__b ${v == null ? "col__b--vazio" : ""}" style="height:${v == null ? 6 : Math.round(v / 5 * 90)}px"></div>
        <span class="muted">${LETRAS[n]}</span></div>`;
    }).join("")}</div>`;
  } else {
    const prim = new Date(r.getFullYear(), r.getMonth(), 1), tot = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
    g = `<div class="mes">${LETRAS.map(x => `<span class="mes__cab" aria-hidden="true">${x}</span>`).join("")}${"<span></span>".repeat((prim.getDay() + 6) % 7)}`;
    for (let d = 1; d <= tot; d++) {
      const v = media(por[iso(new Date(r.getFullYear(), r.getMonth(), d))] || []);
      g += `<div class="mes__dia mes__dia--est" aria-label="${d}: ${v == null ? "sem registro" : nivelDe(v).r}">${d}<span class="mes__meta">${emojiDe(v)}</span></div>`;
    }
    g += "</div>";
  }
  $("#humor-grafico").innerHTML = g;

  const cont = {}; listaPer.forEach(x => (x.tags || []).forEach(t => (cont[t] = (cont[t] || 0) + 1)));
  const top = Object.entries(cont).sort((a, b) => b[1] - a[1]).slice(0, 4);
  $("#humor-top").innerHTML = top.length
    ? `<p class="muted">Mais marcados no período</p><p>${top.map(([t, n]) => `${esc(t)} (${n})`).join(" · ")}</p>` : "";
}
const passo = n => { const r = estado.ref;
  estado.ref = estado.modo === "semana" ? somarDias(r, 7 * n) : new Date(r.getFullYear(), r.getMonth() + n, 1); assinar(); };
document.querySelectorAll("[data-hper]").forEach(b => b.addEventListener("click", () => { estado.modo = b.dataset.hper; assinar(); }));
$("#humor-ant").addEventListener("click", () => passo(-1));
$("#humor-prox").addEventListener("click", () => passo(1));
$("#humor-rotulo").addEventListener("click", () => { estado.ref = new Date(); assinar(); });

export function iniciarHumor() {
  const h = iso(new Date());
  offHoje = observarMoods(h, h, l => { listaHoje = l; renderHoje(); });
  estado = { modo: "semana", ref: new Date() }; assinar();
}
export function pararHumor() { offHoje?.(); offPer?.(); listaHoje = listaPer = []; }
