// Indicador offline e aviso de "nova versão" (a atualização só acontece quando ela tocar em Atualizar)
const $ = s => document.querySelector(s);
export function iniciarPWA() {
  const badge = $("#offline-badge"), f = () => (badge.hidden = navigator.onLine);
  addEventListener("online", f); addEventListener("offline", f); f();
}
export function observarSW(reg) {
  if (!reg) return;
  const tinha = !!navigator.serviceWorker.controller; let recarregou = false;
  const aviso = w => { $("#nova-versao").hidden = false; $("#btn-atualizar").onclick = () => w.postMessage("SKIP_WAITING"); };
  if (reg.waiting && tinha) aviso(reg.waiting);
  reg.addEventListener("updatefound", () => {
    const n = reg.installing;
    n?.addEventListener("statechange", () => { if (n.state === "installed" && navigator.serviceWorker.controller) aviso(n); });
  });
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (tinha && !recarregou) { recarregou = true; location.reload(); } });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update().catch(() => {}); });
}
