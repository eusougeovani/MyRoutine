// Relatório semanal (em Mais): estudos e humor de cada semana, mais o histórico das últimas 8 semanas
import { observar, observarMoods } from "../../dados.js";
import { iso, somarDias, inicioSemana } from "../../datas.js";
import { prefs } from "../../prefs.js";
import { emojiDe, nivelDe } from "../../humor-base.js";
import { esc } from "../../lista.js";
import { dadosSemana, historico, textoSemana, fraseSemana } from "./relatorio-base.js";

const $ = (s, r = document) => r.querySelector(s);
const L = ["S", "T", "Q", "Q", "S", "S", "D"], dm = d => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
let itens = [], moods = [], offs = [], off = 0, ultimo = null;
const kpi = (v, t) => `<div class="kpi"><strong>${v}</strong><span>${t}</span></div>`;

export function iniciarRelatorio() {
  const base = inicioSemana(new Date()), ini = iso(somarDias(base, -49)), fim = iso(somarDias(base, 6)); off = 0;
  offs = [observar(ini, fim, x => { itens = x; render(); }), observarMoods(ini, fim, x => { moods = x; render(); })];
}
export function pararRelatorio() { offs.forEach(f => f()); offs = []; itens = moods = []; }

function render() {
  const mods = prefs().mods, meta = prefs().metaSemana || 150, ini = somarDias(inicioSemana(new Date()), off * 7);
  const d = dadosSemana(itens, moods, ini, meta); ultimo = textoSemana(d, mods.estudos);
  $("#rel-rotulo").textContent = `${dm(d.ini)} a ${dm(d.fim)}${off === 0 ? " · esta semana" : ""}`;
  $("#rel-ant").disabled = off <= -7; $("#rel-prox").disabled = off >= 0;
  const hum = d.humor.n ? `<span class="kpi-rosto">${emojiDe(d.humor.media)}</span>` : "—";
  $("#rel-resumo").innerHTML = mods.estudos ? kpi(`${d.estudo.min} min`, "de foco") + kpi(`${d.estudo.ativos}/7`, "dias estudados") + kpi(hum, "humor médio")
    : kpi(hum, "humor médio") + kpi(String(d.humor.n), "registros") + kpi(`${d.humor.diasComRegistro}/7`, "dias com registro");
  $("#rel-frase").textContent = fraseSemana(d);
  $("#rel-estudo-sec").hidden = !mods.estudos;
  if (mods.estudos) {
    const max = Math.max(30, ...d.dias.map(x => x.min));
    $("#rel-estudo").innerHTML = `<div class="barras barras--sm">${d.dias.map((x, i) => `<div class="col" role="img" aria-label="${x.min} minutos"><span class="col__e">${x.min || ""}</span>
      <div class="col__b ${x.min ? "" : "col__b--vazio"}" style="height:${x.min ? Math.max(8, Math.round(x.min / max * 80)) : 6}px"></div><span class="muted">${L[i]}</span></div>`).join("")}</div>
      <div class="prog"><i style="width:${d.estudo.meta}%"></i></div><p class="muted">${d.estudo.min} de ${meta} min da meta (${d.estudo.meta}%)${d.estudo.melhor ? ` · melhor dia: ${d.estudo.melhor.nome} (${d.estudo.melhor.min} min)` : ""}</p>
      ${d.estudo.assuntos.slice(0, 4).map(m => `<div class="catlin"><div class="catlin__t"><strong>${esc(m.nome)}</strong><span>${m.min} min</span></div><div class="prog"><i style="width:${Math.round(m.min / d.estudo.assuntos[0].min * 100)}%"></i></div></div>`).join("")}`;
  }
  $("#rel-humor").innerHTML = d.humor.n ? `<div class="barras barras--sm">${d.dias.map((x, i) => `<div class="col" role="img" aria-label="${x.humor === null ? "sem registro" : nivelDe(x.humor).r}"><span class="col__e">${emojiDe(x.humor)}</span>
      <div class="col__b ${x.humor === null ? "col__b--vazio" : ""}" style="height:${x.humor === null ? 6 : Math.round(x.humor / 5 * 80)}px"></div><span class="muted">${L[i]}</span></div>`).join("")}</div>
    <p class="muted">Em média: ${emojiDe(d.humor.media)} ${nivelDe(d.humor.media).r} · ${d.humor.n} ${d.humor.n === 1 ? "registro" : "registros"}</p>
    ${d.humor.tags.length ? `<p class="muted">Mais marcados: ${d.humor.tags.map(([t, n]) => `${esc(t)} (${n})`).join(" · ")}</p>` : ""}` : `<p class="muted">Nenhum registro de humor nesta semana.</p>`;
  const h = historico(itens, moods), mx = Math.max(60, ...h.map(w => w.min));
  $("#rel-hist").innerHTML = `${mods.estudos ? `<p class="muted">Minutos de foco por semana</p><div class="barras barras--sm barras--8">${h.map((w, i) => `<div class="col ${i === 7 + off ? "col--sel" : ""}" role="img" aria-label="semana de ${dm(w.ini)}: ${w.min} minutos"><span class="col__e">${w.min || ""}</span>
      <div class="col__b ${w.min ? "" : "col__b--vazio"}" style="height:${w.min ? Math.max(8, Math.round(w.min / mx * 80)) : 6}px"></div><span class="muted">${dm(w.ini)}</span></div>`).join("")}</div>` : ""}
    <p class="muted">Humor médio por semana</p><div class="barras barras--sm barras--8">${h.map((w, i) => `<div class="col ${i === 7 + off ? "col--sel" : ""}" role="img" aria-label="semana de ${dm(w.ini)}: ${w.humor === null ? "sem registro" : nivelDe(w.humor).r}"><span class="col__e">${emojiDe(w.humor)}</span>
      <div class="col__b ${w.humor === null ? "col__b--vazio" : ""}" style="height:${w.humor === null ? 6 : Math.round(w.humor / 5 * 80)}px"></div><span class="muted">${dm(w.ini)}</span></div>`).join("")}</div>`;
}
$("#rel-ant").addEventListener("click", () => { if (off > -7) { off--; render(); } });
$("#rel-prox").addEventListener("click", () => { if (off < 0) { off++; render(); } });
$("#rel-rotulo").addEventListener("click", () => { off = 0; render(); });
$("#rel-copiar").addEventListener("click", async e => { try { await navigator.clipboard.writeText(ultimo || ""); e.target.textContent = "Copiado"; } catch { e.target.textContent = "Não foi possível copiar"; } setTimeout(() => (e.target.textContent = "Copiar resumo da semana"), 2500); });
