import { salvarMed, removerMed } from "./dados.js";
import { parseHorarios } from "./meds.js";
import { iso } from "./datas.js";
import { esc } from "./lista.js";

const $ = (s, r = document) => r.querySelector(s);
let meds = [], editando = null;
const lista = $("#meds-dlg"), wrap = $("#med-wrap"), form = $("#med-form");
const NOMES_DIA = ["D", "S", "T", "Q", "Q", "S", "S"];

$("#med-dias").innerHTML = NOMES_DIA.map((n, i) =>
  `<label class="chip"><input type="checkbox" name="dia" value="${i}" checked><span>${n}</span></label>`).join("");

export function setMeds(a) { meds = a; if (lista.open) renderLista(); }

function renderLista() {
  $("#meds-lista").innerHTML = meds.length ? meds.map(m => `
    <button class="cartao" data-id="${m.id}"><strong>${esc(m.nome)}</strong>
    <span class="muted">${esc(m.dose || "")}${m.dose ? " · " : ""}${(m.horarios || []).join(", ")}${m.ativo === false ? " · pausado" : ""}</span></button>`).join("")
    : `<p class="muted">Nenhum remédio cadastrado ainda.</p>`;
}
export function abrirLista() { renderLista(); lista.showModal(); }

export function abrirMed(id) {
  editando = meds.find(m => m.id === id) || null; form.reset();
  const m = editando;
  $("#med-h").textContent = m ? "Editar remédio" : "Novo remédio";
  form.nome.value = m?.nome || ""; form.dose.value = m?.dose || "";
  form.horarios.value = (m?.horarios || []).join(", ");
  form.inicio.value = m?.inicio || iso(new Date()); form.fim.value = m?.fim || "";
  form.ativo.checked = m ? m.ativo !== false : true;
  form.querySelectorAll('[name="dia"]').forEach(c => (c.checked = !m?.dias?.length || m.dias.includes(+c.value)));
  $("#med-erro").hidden = true; $("#med-excluir").hidden = !m;
  if (lista.open) lista.close();
  wrap.showModal(); form.nome.focus();
}

form.addEventListener("submit", e => {
  e.preventDefault();
  const horarios = parseHorarios(form.horarios.value);
  if (!horarios.length) { const er = $("#med-erro"); er.textContent = "Digite ao menos um horário, como 08:00 ou 08:00, 20:00."; er.hidden = false; form.horarios.focus(); return; }
  const dias = [...form.querySelectorAll('[name="dia"]:checked')].map(c => +c.value);
  salvarMed(editando?.id, { nome: form.nome.value.trim(), dose: form.dose.value.trim(), horarios,
    dias: dias.length === 7 ? [] : dias, inicio: form.inicio.value, fim: form.fim.value || null, ativo: form.ativo.checked });
  wrap.close(); abrirLista();
});
$("#med-cancelar").addEventListener("click", () => { wrap.close(); abrirLista(); });
$("#med-excluir").addEventListener("click", () => {
  if (editando && confirm("Excluir este remédio? O histórico de “tomei” continua guardado.")) { removerMed(editando.id); wrap.close(); abrirLista(); }
});
$("#meds-lista").addEventListener("click", e => { const b = e.target.closest("[data-id]"); if (b) abrirMed(b.dataset.id); });
$("#meds-novo").addEventListener("click", () => abrirMed(null));
$("#meds-fechar").addEventListener("click", () => lista.close());
