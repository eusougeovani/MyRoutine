// Anotação rápida: entende "Ligar para o médico amanhã às 9h", "Reunião sexta 14:30", "Pagar conta dia 10"…
import { iso, deIso, somarDias } from "./datas.js";

export const SEM_DATA = "0000-00-00";
const DIAS = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
const semAcento = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const FIM = "(?=\\s|[.,;!?]|$)", p2 = n => String(n).padStart(2, "0");

export function parseRapido(texto, agora = new Date()) {
  let t = ` ${String(texto).replace(/\s+/g, " ").trim()} `, data = null, hora = null;
  const hoje0 = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  const cortar = (re, fn) => { const m = t.match(re); if (!m || fn(m) === false) return false; t = t.replace(re, " "); return true; };
  const setHora = (h, mi = 0) => { if (h < 0 || h > 23 || mi < 0 || mi > 59) return false; hora = `${p2(h)}:${p2(mi)}`; };
  // hora: "9h", "9h30", "14:30" · "às 9"
  cortar(new RegExp(`\\s(\\d{1,2})(?:h|:)(\\d{2})?${FIM}`, "i"), m => setHora(+m[1], m[2] ? +m[2] : 0));
  if (!hora) cortar(new RegExp(`\\s[àÀ]s\\s+(\\d{1,2})${FIM}`), m => setHora(+m[1]));
  // data
  cortar(new RegExp(`\\sdepois de amanh[ãa]${FIM}`, "i"), () => (data = iso(somarDias(hoje0, 2))));
  if (!data) cortar(new RegExp(`\\samanh[ãa]${FIM}`, "i"), () => (data = iso(somarDias(hoje0, 1))));
  if (!data) cortar(new RegExp(`\\shoje${FIM}`, "i"), () => (data = iso(hoje0)));
  if (!data) cortar(new RegExp(`\\s(?:(?:na|no|pr[óo]xima|pr[óo]ximo)\\s+)?(domingo|segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado)(?:-feira)?${FIM}`, "i"), m => {
    let d = (DIAS[semAcento(m[1].toLowerCase())] - hoje0.getDay() + 7) % 7; if (d === 0) d = 7; data = iso(somarDias(hoje0, d)); });
  if (!data) cortar(new RegExp(`\\sdia\\s+(\\d{1,2})${FIM}`, "i"), m => {
    const n = +m[1]; if (n < 1 || n > 31) return false;
    let y = hoje0.getFullYear(), mo = hoje0.getMonth(), alvo = new Date(y, mo, Math.min(n, new Date(y, mo + 1, 0).getDate()));
    if (alvo < hoje0) { mo++; alvo = new Date(y, mo, Math.min(n, new Date(y, mo + 1, 0).getDate())); } data = iso(alvo); });
  if (!data) cortar(new RegExp(`\\s(\\d{1,2})/(\\d{1,2})(?:/(\\d{2,4}))?${FIM}`), m => {
    const d = +m[1], mo = +m[2]; if (d < 1 || d > 31 || mo < 1 || mo > 12) return false;
    let y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : hoje0.getFullYear(), alvo = new Date(y, mo - 1, d);
    if (!m[3] && alvo < hoje0) alvo = new Date(y + 1, mo - 1, d); data = iso(alvo); });
  if (hora && !data) data = iso(hoje0);
  let titulo = t.replace(/\s+/g, " ").trim().replace(/^(?:e|de|do|da|para|pra|pro|no|na|em|às|as|a)\s+/i, "").replace(/\s+(?:e|de|do|da|para|pra|pro|no|na|em|às|as|a|dia)$/i, "").replace(/[,;:.\-–]+$/, "").trim();
  if (!titulo) titulo = String(texto).trim();
  return { titulo: titulo.charAt(0).toUpperCase() + titulo.slice(1), data, hora };
}
export function descreverRapido({ data, hora }, agora = new Date()) {
  if (!data) return "Vai para “Para depois” (sem data).";
  const h = iso(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate())), n = Math.round((deIso(data) - deIso(h)) / 86400000);
  const d = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][deIso(data).getDay()];
  const quando = n === 0 ? "hoje" : n === 1 ? "amanhã" : n === 2 ? "depois de amanhã" : `${d}, ${data.slice(8, 10)}/${data.slice(5, 7)}`;
  return `Vai para: ${quando}${hora ? " · " + hora : ""}.`;
}
