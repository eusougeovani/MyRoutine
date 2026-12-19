// Aviso flutuante acima da barra inferior: confirma o que aconteceu e oferece "Desfazer".
const $ = s => document.querySelector(s);
let tempo = 0, desfazerAtual = null;
function esconder() { clearTimeout(tempo); const el = $("#toast"); el.classList.remove("toast--on"); el.hidden = true; desfazerAtual = null; }
function mostrar(msg, desfazer) {
  clearTimeout(tempo); desfazerAtual = desfazer || null;
  $("#toast-msg").textContent = msg + (navigator.onLine === false ? " · salvo no aparelho, sincroniza quando voltar a internet" : "");
  $("#toast-desfazer").hidden = !desfazer; const el = $("#toast"); el.hidden = false; void el.offsetWidth; el.classList.add("toast--on");
  tempo = setTimeout(esconder, desfazer ? 7000 : 4000);
}
export function iniciarToast() {
  document.addEventListener("aviso", e => mostrar(e.detail.msg, e.detail.desfazer));
  $("#toast-desfazer").addEventListener("click", () => { const f = desfazerAtual; esconder(); f?.(); });
  $("#toast-fechar").addEventListener("click", esconder);
}
