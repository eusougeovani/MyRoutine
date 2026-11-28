export const NIVEIS = [
  { n: 1, e: "😞", r: "Muito mal" }, { n: 2, e: "😕", r: "Mal" }, { n: 3, e: "😐", r: "Mais ou menos" },
  { n: 4, e: "🙂", r: "Bem" }, { n: 5, e: "😊", r: "Muito bem" }
];
// Etiquetas do check-in — edite à vontade
export const TAGS = ["Dormi mal", "Cansaço", "Ansiedade", "Irritação", "Sobrecarga sensorial",
  "Muita interação social", "Calma", "Com foco", "Com energia"];

export const media = l => (l.length ? l.reduce((s, x) => s + x.nivel, 0) / l.length : null);
export const nivelDe = m => NIVEIS[Math.min(5, Math.max(1, Math.round(m))) - 1];
export const emojiDe = m => (m == null ? "" : nivelDe(m).e);
export function humorPorDia(lista) {
  const g = {}; lista.forEach(x => (g[x.data] ||= []).push(x));
  return Object.fromEntries(Object.entries(g).map(([k, v]) => [k, emojiDe(media(v))]));
}
