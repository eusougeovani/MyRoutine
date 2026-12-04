// Clima ao lado da data (Open-Meteo, sem chave de acesso). Só pede a localização quando ela tocar em "Ativar clima".
// A posição fica guardada só neste aparelho, arredondada (~1 km), e o resultado é reaproveitado por 30 minutos.
const K = "mr.clima", TRINTA_MIN = 30 * 60000;
const lerC = () => { try { return JSON.parse(localStorage.getItem(K) || "null"); } catch { return null; } };
const gravarC = c => { try { localStorage.setItem(K, JSON.stringify(c)); } catch {} };
const ICONES = [[[0], "☀️"], [[1, 2], "⛅"], [[3], "☁️"], [[45, 48], "🌫️"], [[51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82], "🌧️"],
  [[71, 73, 75, 77, 85, 86], "❄️"], [[95, 96, 99], "⛈️"]];
export const iconeClima = cod => (ICONES.find(([l]) => l.includes(cod)) || [0, "🌡️"])[1];
export const textoClima = c => (c && Number.isFinite(c.temp) ? `${iconeClima(c.cod)} ${Math.round(c.temp)}°C` : "");

const posicao = () => new Promise((ok, erro) => navigator.geolocation
  ? navigator.geolocation.getCurrentPosition(p => ok({ lat: +p.coords.latitude.toFixed(2), lon: +p.coords.longitude.toFixed(2) }), erro, { timeout: 10000, maximumAge: 3600000 })
  : erro(new Error("sem localização")));
async function consultar({ lat, lon }) {
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=auto`);
  if (!r.ok) throw new Error("clima indisponível"); const j = await r.json();
  return { lat, lon, temp: j.current.temperature_2m, cod: j.current.weather_code, t: Date.now() };
}
const botao = txt => `<button class="clima__btn" type="button">${txt}</button>`;

// modo: 1 = ligado · 0 = mostra o botão "Ativar clima" · -1 = escondido. Devolve true se mostrou a temperatura.
export async function atualizarClima(el, modo, { pedir = false } = {}) {
  if (modo < 0) { el.hidden = true; return false; }
  el.hidden = false; const c = lerC();
  if (modo === 0 && !pedir) { el.innerHTML = botao("Ativar clima"); return false; }
  if (c) el.textContent = textoClima(c);                       // mostra o último valor na hora
  if (c && Date.now() - c.t < TRINTA_MIN && !pedir) return true;
  try {
    const novo = await consultar(c && !pedir ? c : await posicao()); gravarC(novo); el.textContent = textoClima(novo); return true;
  } catch { if (!c) el.innerHTML = botao("Tentar clima de novo"); return !!c; }   // sem internet: fica o último valor
}
