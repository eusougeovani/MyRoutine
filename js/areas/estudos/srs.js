// Repetição espaçada (simples, no estilo Anki). nota: 0 errei · 1 difícil · 2 bom · 3 fácil
import { iso, deIso, somarDias } from "../../datas.js";
export const NOVO = "novo";
export const novoCartao = () => ({ ease: 2.5, int: 0, due: NOVO, reps: 0, lapses: 0, primeira: null });
const em = (hoje, d) => iso(somarDias(deIso(hoje), d));

export function proximo(c, nota, hoje) {
  const ease = c.ease || 2.5, int = c.int || 0, reps = c.reps || 0;
  if (nota === 0) return { ease: Math.max(1.3, +(ease - .2).toFixed(2)), int: 0, reps: 0, lapses: (c.lapses || 0) + 1, due: hoje };
  let d = reps === 0 ? [0, 1, 2, 4][nota]
    : nota === 1 ? Math.max(2, Math.round(int * 1.2)) : nota === 2 ? Math.max(3, Math.round(int * ease)) : Math.max(5, Math.round(int * ease * 1.3));
  d = Math.min(365, d);
  const e = nota === 1 ? ease - .15 : nota === 3 ? ease + .15 : ease;
  return { ease: Math.min(3.5, Math.max(1.3, +e.toFixed(2))), int: d, reps: reps + 1, lapses: c.lapses || 0, due: em(hoje, d) };
}
export const rotulo = (c, nota, hoje) => (nota === 0 ? "hoje" : proximo(c, nota, hoje).int === 1 ? "1 dia" : `${proximo(c, nota, hoje).int} dias`);
// Vencidos primeiro (mais antigos antes), depois os novos do dia
export function montarFila(vencidos, novos, deck) {
  const f = c => !deck || c.deck === deck;
  return [...vencidos.filter(f).sort((a, b) => a.due.localeCompare(b.due)), ...novos.filter(f)];
}
