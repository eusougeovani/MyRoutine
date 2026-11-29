// Player de música (Estudos): faixas locais listadas em config.json → "musica". Toca junto com o foco, se ela quiser.
const $ = (s, r = document) => r.querySelector(s);
const K = "mr.musica";
const I = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICO = {
  play: I('<path d="M8 5.5v13l10-6.5z" fill="currentColor"/>'),
  pause: I('<rect x="7" y="5.5" width="3.6" height="13" rx="1" fill="currentColor"/><rect x="13.4" y="5.5" width="3.6" height="13" rx="1" fill="currentColor"/>'),
  ant: I('<path d="M7 6v12M18 6l-9 6 9 6z" fill="currentColor"/>'),
  prox: I('<path d="M17 6v12M6 6l9 6-9 6z" fill="currentColor"/>')
};
const lerEst = () => { try { return { vol: 60, auto: true, idx: 0, ...JSON.parse(localStorage.getItem(K) || "{}") }; } catch { return { vol: 60, auto: true, idx: 0 }; } };
const gravar = p => { try { localStorage.setItem(K, JSON.stringify({ ...lerEst(), ...p })); } catch {} };
let lista = [], idx = 0; const audio = new Audio(); audio.preload = "none";
const faixa = () => lista[idx];

function pintar(erro) {
  $("#musica-titulo").textContent = erro ? "Faixa indisponível" : faixa()?.titulo || "—";
  $("#musica-tocar").innerHTML = audio.paused ? ICO.play : ICO.pause;
  $("#musica-tocar").setAttribute("aria-label", audio.paused ? "Tocar" : "Pausar");
  if ("mediaSession" in navigator) navigator.mediaSession.playbackState = audio.paused ? "paused" : "playing";
}
function carregar(i) {
  idx = (i + lista.length) % lista.length; audio.src = faixa().arquivo; gravar({ idx });
  try { if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: faixa().titulo, artist: "My Routine" }); } catch {}
  pintar();
}
export function tocar() { if (!lista.length) return; if (!audio.src) carregar(idx); audio.play().catch(() => {}); }
export function pausar() { audio.pause(); }
export const musica = { tocar, pausar, auto: () => lista.length > 0 && lerEst().auto };

audio.addEventListener("play", () => pintar()); audio.addEventListener("pause", () => pintar());
audio.addEventListener("ended", () => { carregar(idx + 1); audio.play().catch(() => {}); });
audio.addEventListener("error", () => pintar(true));
const vai = d => { const t = !audio.paused; carregar(idx + d); if (t) audio.play().catch(() => {}); };
$("#musica-tocar").addEventListener("click", () => (audio.paused ? tocar() : pausar()));
$("#musica-ant").addEventListener("click", () => vai(-1)); $("#musica-prox").addEventListener("click", () => vai(1));
$("#musica-vol").addEventListener("input", e => { audio.volume = e.target.value / 100; gravar({ vol: +e.target.value }); });
$("#musica-auto").addEventListener("change", e => gravar({ auto: e.target.checked }));
try {
  const A = (n, f) => { try { navigator.mediaSession.setActionHandler(n, f); } catch {} };
  A("play", tocar); A("pause", pausar); A("previoustrack", () => vai(-1)); A("nexttrack", () => vai(1));
} catch {}

(async () => {
  try { lista = ((await (await fetch("config.json")).json()).musica || []).filter(f => f && f.arquivo); } catch {}
  $("#musica").hidden = !lista.length; if (!lista.length) return;
  const e = lerEst(); idx = Math.min(e.idx, lista.length - 1); audio.volume = e.vol / 100;
  $("#musica-vol").value = e.vol; $("#musica-auto").checked = e.auto;
  $("#musica-ant").innerHTML = ICO.ant; $("#musica-prox").innerHTML = ICO.prox; pintar();
})();
