import { salvarMed, removerMed } from "./dados.js";
import { iso } from "./datas.js";
import { esc } from "./lista.js";

const $ = (s, r = document) => r.querySelector(s);
let meds = [], editando = null, daLista = false, catAtual = "remedio";
const lista = $("#meds-dlg"), wrap = $("#med-wrap"), form = $("#med-form");
const NOMES_DIA = ["D", "S", "T", "Q", "Q", "S", "S"];
const PADRAO = { agua: "Beber água", refeicao: "Fazer uma refeição", pausa: "Pausa para alongar", outro: "" };

$("#med-dias").innerHTML = [1, 2, 3, 4, 5, 6, 0].map(i =>
  `<label class="chip"><input type="checkbox" name="dia" value="${i}" checked><span>${NOMES_DIA[i]}</span></label>`).join("");

const remedios = () => meds.filter(m => !m.cat || m.cat === "remedio");
export function setMeds(a) { meds = a; if (lista.open) renderLista(); }

function renderLista() {
  const r = remedios();
  $("#meds-lista").innerHTML = r.length ? r.map(m => `
    <button class="cartao" data-id="${m.id}"><strong>${esc(m.nome)}</strong>
    <span class="muted">${esc(m.dose || "")}${m.dose ? " · " : ""}${(m.horarios || []).join(", ")}${m.ativo === false ? " · pausado" : ""}</span></button>`).join("")
    : `<p class="muted">Nenhum remédio cadastrado ainda.</p>`;
}
export function abrirLista() { renderLista(); lista.showModal(); }

/* Horários: um seletor de hora por linha (o teclado do celular não precisa do ":") */
const linhaH = (v = "") => `<div class="hlinha"><input type="time" name="h" value="${v}" aria-label="Horário">
  <button type="button" class="btn btn--fantasma" data-rm aria-label="Remover horário">✕</button></div>`;
const pintarH = arr => ($("#med-horarios").innerHTML = (arr.length ? arr : [""]).map(linhaH).join(""));
$("#med-horarios").addEventListener("click", e => {
  const b = e.target.closest("[data-rm]"); if (!b) return;
  b.closest(".hlinha").remove(); if (!$("#med-horarios").children.length) pintarH([]);
});
$("#med-add-h").addEventListener("click", () => {
  $("#med-horarios").insertAdjacentHTML("beforeend", linhaH()); $("#med-horarios").lastElementChild.querySelector("input").focus();
});
form.cat.addEventListener("change", () => {
  const velho = PADRAO[catAtual]; catAtual = form.cat.value;
  if (!form.nome.value.trim() || form.nome.value === velho) form.nome.value = PADRAO[catAtual];
});

export function abrirMed(id, cat = "remedio", deLista = false) {
  editando = meds.find(m => m.id === id) || null; daLista = deLista; form.reset();
  const m = editando; catAtual = m ? (m.cat || "remedio") : cat;
  const cuidado = catAtual !== "remedio";
  $("#med-h").textContent = (m ? "Editar " : "Novo ") + (cuidado ? "lembrete" : "remédio");
  $("#med-cat-l").hidden = !cuidado; $("#med-dose-l").hidden = cuidado;
  if (cuidado) form.cat.value = catAtual;
  form.nome.value = m?.nome ?? PADRAO[catAtual] ?? ""; form.dose.value = m?.dose || "";
  pintarH(m?.horarios || []);
  form.inicio.value = m?.inicio || iso(new Date()); form.fim.value = m?.fim || "";
  form.ativo.checked = m ? m.ativo !== false : true;
  form.querySelectorAll('[name="dia"]').forEach(c => (c.checked = m
    ? (!m.dias?.length || m.dias.includes(+c.value)) : (cuidado ? [1, 2, 3, 4, 5].includes(+c.value) : true)));
  $("#med-erro").hidden = true; $("#med-excluir").hidden = !m;
  if (lista.open) lista.close();
  wrap.showModal(); form.nome.focus();
}

const voltar = () => { wrap.close(); if (daLista) abrirLista(); };
form.addEventListener("submit", e => {
  e.preventDefault();
  const horarios = [...new Set([...form.querySelectorAll('[name="h"]')].map(i => i.value).filter(Boolean))].sort();
  if (!horarios.length) { const er = $("#med-erro"); er.textContent = "Escolha ao menos um horário."; er.hidden = false; return; }
  const dias = [...form.querySelectorAll('[name="dia"]:checked')].map(c => +c.value);
  salvarMed(editando?.id, { nome: form.nome.value.trim(), dose: catAtual === "remedio" ? form.dose.value.trim() : "", horarios,
    dias: dias.length === 7 ? [] : dias, inicio: form.inicio.value, fim: form.fim.value || null, ativo: form.ativo.checked, cat: catAtual });
  voltar();
});
$("#med-cancelar").addEventListener("click", voltar);
$("#med-excluir").addEventListener("click", () => {
  if (editando && confirm("Excluir? O histórico de “feito” continua guardado.")) { removerMed(editando.id); voltar(); }
});
$("#meds-lista").addEventListener("click", e => { const b = e.target.closest("[data-id]"); if (b) abrirMed(b.dataset.id, "remedio", true); });
$("#meds-novo").addEventListener("click", () => abrirMed(null, "remedio", true));
$("#meds-fechar").addEventListener("click", () => lista.close());
