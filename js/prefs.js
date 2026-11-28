// Preferências deste aparelho (localStorage). Módulos opcionais começam desligados: primeiro uso suave.
const K = "mr.prefs";
const PADRAO = { texto: "m", suave: false, calmo: false, vibrar: true, metaSemana: 150, guarda: true, tela: true,
  mods: { remedios: false, trabalho: false, foco: false } };
export function prefs() {
  let s = {}; try { s = JSON.parse(localStorage.getItem(K) || "{}"); } catch {}
  return { ...PADRAO, ...s, mods: { ...PADRAO.mods, ...(s.mods || {}) } };
}
export function aplicar(p = prefs()) {
  const h = document.documentElement;
  h.dataset.texto = p.texto; h.dataset.suave = p.suave ? "1" : "0"; h.dataset.calmo = p.calmo ? "1" : "0";
}
export function salvar(p) { try { localStorage.setItem(K, JSON.stringify(p)); } catch {} aplicar(p); }
