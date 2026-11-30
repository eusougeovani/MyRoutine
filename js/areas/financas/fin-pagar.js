// Janelinha "Registrar pagamento": valor real, data real e de qual conta saiu
import { parseValor, paraCampo } from "./fin-base.js";
import { iso } from "../../datas.js";
import { esc } from "../../lista.js";

const $ = (s, r = document) => r.querySelector(s);
const dlg = $("#pg-dlg"), f = $("#pg-form"); let ok = null;
export function abrirPagamento({ titulo, sub = "", valor, contas, confirmar }) {
  const cs = contas.filter(c => c.ativa !== false);
  if (!cs.length) { alert("Crie uma conta primeiro, em Finanças → Contas."); return; }
  ok = confirmar; f.reset(); $("#pg-h").textContent = titulo; $("#pg-sub").textContent = sub;
  f.valor.value = paraCampo(valor); f.data.value = iso(new Date());
  f.conta.innerHTML = cs.map(c => `<option value="${c.id}">${esc(c.nome)}</option>`).join(""); $("#pg-erro").hidden = true; dlg.showModal();
}
f.addEventListener("submit", e => {
  e.preventDefault(); const v = parseValor(f.valor.value);
  if (v <= 0) { $("#pg-erro").hidden = false; return; }
  dlg.close(); ok?.(v, f.data.value, f.conta.value);
});
$("#pg-cancelar").addEventListener("click", () => dlg.close());
