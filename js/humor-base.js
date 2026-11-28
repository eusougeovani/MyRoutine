// Rostos em traço (monocromáticos): herdam a cor do texto
const BOCAS = ["M8 16.2q4-4.4 8 0", "M8.6 15.6q3.4-2.8 6.8 0", "M8.6 15h6.8", "M8.6 14q3.4 3 6.8 0", "M7.8 13.4q4.2 5 8.4 0"];
export const rosto = n => `<svg class="rosto" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><circle cx="9" cy="10" r=".9" fill="currentColor" stroke="none"/><circle cx="15" cy="10" r=".9" fill="currentColor" stroke="none"/><path d="${BOCAS[n - 1]}"/></svg>`;

export const NIVEIS = [
  { n: 1, e: rosto(1), r: "Muito mal" }, { n: 2, e: rosto(2), r: "Mal" }, { n: 3, e: rosto(3), r: "Mais ou menos" },
  { n: 4, e: rosto(4), r: "Bem" }, { n: 5, e: rosto(5), r: "Muito bem" }
];
export const TAGS = ["Dormi mal", "Cansaço", "Ansiedade", "Irritação", "Sobrecarga sensorial",
  "Muita interação social", "Calma", "Com foco", "Com energia"];

export const media = l => (l.length ? l.reduce((s, x) => s + x.nivel, 0) / l.length : null);
export const nivelDe = m => NIVEIS[Math.min(5, Math.max(1, Math.round(m))) - 1];
export const emojiDe = m => (m == null ? "" : nivelDe(m).e);
export function humorPorDia(lista) {
  const g = {}; lista.forEach(x => (g[x.data] ||= []).push(x));
  return Object.fromEntries(Object.entries(g).map(([k, v]) => [k, emojiDe(media(v))]));
}
