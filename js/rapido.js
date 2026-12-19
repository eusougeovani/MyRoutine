// "+" → anotação rápida: escreva do jeito que fala; o app entende dia e hora e mostra, ao vivo, para onde vai.
import { criarRapido, remover } from "./dados.js";
import { aviso } from "./avisos.js";
import { parseRapido, descreverRapido, SEM_DATA } from "./rapido-base.js";

const $ = (s, r = document) => r.querySelector(s);
export function iniciarRapido() {
  const form = $("#rapido-form"), inp = $("#rapido-in"), prev = $("#rapido-previa"), padrao = "Digite e toque em Anotar. Sem data, vai para “Para depois”.";
  prev.textContent = padrao;
  inp.addEventListener("input", () => { prev.textContent = inp.value.trim() ? descreverRapido(parseRapido(inp.value)) : padrao; });
  form.addEventListener("submit", e => {
    e.preventDefault(); const p = parseRapido(inp.value); if (!inp.value.trim() || !p.titulo) return;
    const id = criarRapido({ tipo: "tarefa", titulo: p.titulo.slice(0, 120), data: p.data || SEM_DATA, hora: p.hora, horaFim: null, passos: [], feito: false });
    inp.value = ""; prev.textContent = padrao; $("#folha").close(); aviso(`Anotado: ${p.titulo}`, () => remover(id));
  });
}
