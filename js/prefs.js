// Preferências deste aparelho (localStorage). Módulos opcionais começam desligados: primeiro uso suave.
const K = "mr.prefs";
const PADRAO = { texto: "m", suave: false, calmo: false, vibrar: true, metaSemana: 150, novosPorDia: 10, guarda: true, tela: true,
  v: 2, clima: 0, tema: "auto", atalho: "humor", ocultos: [], simples: false, onb: false, mods: { remedios: true, trabalho: true, estudos: true, financas: true } };
export function prefs() {
  let s = {}; try { s = JSON.parse(localStorage.getItem(K) || "{}"); } catch {}
  if (s.mods) { s.mods.estudos ??= s.mods.foco; s.mods.financas ??= s.mods.fin; }   // nomes antigos
  if (s.v !== 2) s.mods = {};                                                       // v2: todas as áreas começam ligadas
  return { ...PADRAO, ...s, mods: { ...PADRAO.mods, ...(s.mods || {}) } };
}
export function aplicar(p = prefs()) {
  const h = document.documentElement;
  h.dataset.texto = p.texto; h.dataset.suave = p.suave ? "1" : "0"; h.dataset.calmo = p.calmo ? "1" : "0"; h.dataset.tema = p.tema; h.dataset.simples = p.simples ? "1" : "0";
  // cor da barra do navegador: segue o tema escolhido (no automático, volta ao que o HTML define)
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.dataset.orig ??= m.content; m.content = p.tema === "auto" ? m.dataset.orig : p.tema === "claro" ? "#f9f7fc" : "#17112b"; });
}
export function salvar(p) { try { localStorage.setItem(K, JSON.stringify(p)); } catch {} aplicar(p); document.dispatchEvent(new CustomEvent("prefs-mudou")); }
