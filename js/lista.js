export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const CATS = { bloco: "Bloco de foco", reuniao: "Reunião", pausa: "Pausa", pendencia: "Pendência" };
const rotuloItem = i => {
  if (i.data === "0000-00-00") return "Para decidir quando";
  const h = i.hora ? (i.horaFim ? `${i.hora} – ${i.horaFim}` : i.hora) : "Durante o dia";
  if (i.tipo === "prova") return `Prova${i.hora ? " · " + i.hora : ""}`;
  if (i.tipo === "conta") return `Vence ${i.data.slice(8, 10)}/${i.data.slice(5, 7)}`;
  if (i.tipo === "estudo") return `${i.hora ? i.hora + " · " : ""}Foco · ${i.min || 0} min`;
  return i.tipo === "trabalho" && CATS[i.cat] ? `${h} · ${CATS[i.cat]}` : h;
};
export const ordenar = a => [...a].sort((x, y) => (x.hora || "").localeCompare(y.hora || "") || (x.titulo || "").localeCompare(y.titulo || ""));

export function itemHTML(i) {
  const ps = i.passos || [], feitos = ps.filter(p => p.f).length;
  const passos = ps.length ? `<ul class="passos">${ps.map((p, n) => `
    <li><button class="check check--p" data-act="passo" data-i="${n}" aria-pressed="${!!p.f}" aria-label="${esc(p.t)}"></button>
    <span class="${p.f ? "riscado" : ""}">${esc(p.t)}</span></li>`).join("")}</ul>` : "";
  return `<li class="item item--${i.tipo || "tarefa"} ${i.feito ? "item--feito" : ""}" data-id="${i.id}">
    ${i.tipo === "prova" ? '<span class="check check--ic" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="M8 9h8M8 13h8M8 17h4"/></svg></span>' : `<button class="check" data-act="toggle"${i.tipo === "estudo" ? " disabled" : ""} aria-pressed="${!!i.feito}" aria-label="${i.feito ? "Desmarcar" : i.tipo === "remedio" ? (i.cat && i.cat !== "remedio" ? "Marcar como feito" : "Marcar como tomado") : i.tipo === "conta" ? "Marcar como paga" : "Concluir"}: ${esc(i.titulo)}"></button>`}
    <div class="item__corpo"><button class="item__texto" data-act="editar">
      <span class="muted">${rotuloItem(i)}</span><strong>${esc(i.titulo)}</strong>${i.sub ? `<span class="muted">${esc(i.sub)}</span>` : ""}
      ${ps.length ? `<span class="muted">${feitos} de ${ps.length} passos</span>` : ""}</button>${passos}${ps.some(p => !p.f) ? `<button class="guiar" data-act="guiar">Um passo por vez</button>` : ""}</div></li>`;
}
export const listaHTML = a => a.length ? `<ul class="itens">${ordenar(a).map(itemHTML).join("")}</ul>` : "";
