// Provas: cadastro (nome, banca/cargo, dia e hora). Aparecem no Calendário e a próxima vira contagem regressiva no Hoje.
import { salvarProva, removerProva } from "./dados.js";
import { iso } from "./datas.js";
import { aviso } from "./avisos.js";

const $ = (s, r = document) => r.querySelector(s);
const dlg = $("#prova-dlg"), f = $("#prova-form"); let editando = null;
export function abrirProva(p, data) {
  editando = p || null; f.reset(); f.titulo.value = p?.titulo || ""; f.info.value = p?.info || ""; f.data.value = p?.data || data || iso(new Date()); f.hora.value = p?.hora || "";
  $("#prova-excluir").hidden = !p; $("#prova-h").textContent = p ? "Editar prova" : "Cadastrar prova"; dlg.showModal(); f.titulo.focus();
}
f.addEventListener("submit", e => { e.preventDefault(); salvarProva(editando?.id, { titulo: f.titulo.value.trim(), info: f.info.value.trim(), data: f.data.value, hora: f.hora.value || null }); dlg.close(); aviso(editando ? "Prova atualizada ✓" : "Prova cadastrada ✓"); });
$("#prova-cancelar").addEventListener("click", () => dlg.close());
$("#prova-excluir").addEventListener("click", () => { if (editando && confirm("Excluir esta prova?")) { removerProva(editando.id); dlg.close(); } });
