import { prefs, salvar } from "./prefs.js";
import { exportarTudo, apagarTudo } from "./dados.js";

const $ = (s, r = document) => r.querySelector(s);
const dlg = $("#config-dlg"), msg = t => ($("#cfg-msg").textContent = t);

function pintar() {
  const p = prefs();
  document.querySelectorAll("[data-mod]").forEach(c => (c.checked = !!p.mods[c.dataset.mod]));
  document.querySelectorAll("button[data-texto]").forEach(b => b.setAttribute("aria-pressed", b.dataset.texto === p.texto));
  $("#cfg-meta").value = p.metaSemana; $("#cfg-novos").value = p.novosPorDia; $("#cfg-guarda").checked = p.guarda; $("#cfg-tela").checked = p.tela;
  $("#cfg-suave").checked = p.suave; $("#cfg-calmo").checked = p.calmo; $("#cfg-vibrar").checked = p.vibrar; $("#cfg-clima").checked = p.clima === 1;
  document.querySelectorAll("button[data-tm]").forEach(b => b.setAttribute("aria-pressed", b.dataset.tm === p.tema));
  $("#cfg-atalho").value = p.atalho; $("#cfg-simples").checked = p.simples;
  const CARTOES = [["tarefas", "Tarefas"], ["remedios", "Remédios"], ["humor", "Humor"], ["estudos", "Estudos"], ["cartoes", "Cartões de estudo"], ["trabalho", "Trabalho"], ["financas", "Finanças"]];
  $("#cfg-cartoes").innerHTML = CARTOES.map(([id, n]) => `<label class="chip"><input type="checkbox" data-card="${id}" ${p.ocultos.includes(id) ? "" : "checked"}><span>${n}</span></label>`).join("");
}
export function abrirConfig() { pintar(); msg(""); dlg.showModal(); }

dlg.addEventListener("change", e => {
  const t = e.target, p = prefs();
  if (t.dataset.mod) { p.mods[t.dataset.mod] = t.checked; salvar(p); msg("Aplicando…"); setTimeout(() => location.reload(), 250); return; }
  if (t.id === "cfg-meta") p.metaSemana = Math.min(3000, Math.max(30, +t.value || 150));
  if (t.id === "cfg-novos") p.novosPorDia = Math.min(100, Math.max(0, +t.value || 0));
  if (t.id === "cfg-guarda") p.guarda = t.checked;
  if (t.id === "cfg-tela") p.tela = t.checked;
  if (t.id === "cfg-suave") p.suave = t.checked;
  if (t.id === "cfg-calmo") p.calmo = t.checked;
  if (t.id === "cfg-vibrar") p.vibrar = t.checked;
  if (t.id === "cfg-atalho") p.atalho = t.value;
  if (t.id === "cfg-simples") p.simples = t.checked;
  if (t.dataset.card) { const s = new Set(p.ocultos); t.checked ? s.delete(t.dataset.card) : s.add(t.dataset.card); p.ocultos = [...s]; }
  if (t.id === "cfg-clima") { p.clima = t.checked ? 1 : -1; salvar(p); document.dispatchEvent(new CustomEvent("clima-mudou", { detail: { pedir: t.checked } })); return; }
  salvar(p);
});
dlg.addEventListener("click", e => {
  const b = e.target.closest("button[data-texto]"); if (!b) return;   // (o <html> também tem data-texto)
  const p = prefs(); p.texto = b.dataset.texto; salvar(p); pintar();
});
$("#cfg-fechar").addEventListener("click", () => dlg.close());

$("#cfg-exportar").addEventListener("click", async () => {
  try {
    const d = await exportarTudo(), a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: "application/json" }));
    a.download = `my-routine-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000); msg("Arquivo gerado.");
  } catch { msg("Não foi possível gerar agora. Verifique a internet."); }
});
$("#cfg-apagar").addEventListener("click", async () => {
  if (!navigator.onLine) return msg("Conecte-se à internet para excluir.");
  if (!confirm("Excluir TODOS os seus dados do My Routine? Isso não pode ser desfeito.")) return;
  if (!confirm("Tem certeza? Recomendamos baixar uma cópia antes.")) return;
  try { await apagarTudo(); msg("Dados excluídos."); setTimeout(() => location.reload(), 900); }
  catch { msg("Não foi possível excluir agora. Tente de novo."); }
});

dlg.addEventListener("click", e => { const b = e.target.closest("button[data-tm]"); if (!b) return; const p = prefs(); p.tema = b.dataset.tm; salvar(p); pintar(); });
