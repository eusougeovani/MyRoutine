// Um passo por vez: tela calma para executar os passos de um item.
// "Tomar banho 10 min" ganha contagem de tempo.
let d, timer;
const el = (tag, txt, cls) => Object.assign(document.createElement(tag), { textContent: txt || "", className: cls || "" });
const botao = (txt, fn, cls) => Object.assign(el("button", txt, cls), { type: "button", onclick: fn });
const falar = t => { if (!window.speechSynthesis) return; speechSynthesis.cancel(); speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(t), { lang: "pt-BR", rate: .95 })); };

export function guiar(item, salvar) {
  let passos = item.passos.map(p => ({ ...p })), pulados = new Set();
  if (!d) {
    d = el("dialog", "", "pap"); document.body.append(d);
    d.addEventListener("close", () => { clearInterval(timer); window.speechSynthesis?.cancel(); });
  }
  const sair = botao("Sair", () => d.close(), "pap-leve");
  function mostrar() {
    clearInterval(timer);
    const n = passos.findIndex((p, i) => !p.f && !pulados.has(i)), feitos = passos.filter(p => p.f).length;
    const barra = Object.assign(el("progress"), { max: passos.length, value: feitos });
    barra.setAttribute("aria-label", `${feitos} de ${passos.length} passos`);
    if (n < 0) {
      d.replaceChildren(barra, el("h2", feitos === passos.length ? "Tudo feito" : "Por hoje está bom"),
        el("p", `${feitos} de ${passos.length} passos`), botao("Fechar", () => d.close(), "pap-forte"));
      return;
    }
    const texto = passos[n].t, min = +(texto.match(/(\d+)\s*min/i)?.[1] || 0);
    const prox = passos.find((p, i) => i > n && !p.f);
    const relogio = el("p", "", "pap-tempo");
    const contar = seg => {
      const fim = Date.now() + seg * 1000;
      const tique = () => {
        const r = Math.max(0, Math.ceil((fim - Date.now()) / 1000));
        relogio.textContent = `${Math.floor(r / 60)}:${String(r % 60).padStart(2, "0")}`;
        if (!r) { clearInterval(timer); relogio.textContent = "Tempo. Siga quando der."; navigator.vibrate?.(200); }
      };
      clearInterval(timer); tique(); timer = setInterval(tique, 500);
    };
    const respirar = () => {
      clearInterval(timer); let s = 0;
      const tique = () => { const c = s++ % 14; relogio.textContent = c < 4 ? "Puxe o ar" : c < 8 ? "Segure" : "Solte devagar"; };
      tique(); timer = setInterval(tique, 1000);
    };
    d.replaceChildren(barra, el("p", item.titulo), el("h2", texto), relogio,
      el("p", prox ? `Depois: ${prox.t}` : "Último passo"),
      botao("Feito", () => { passos[n].f = true; salvar(passos.map(p => ({ ...p }))); transicao(); }, "pap-forte"),
      botao("Pular por agora", () => { pulados.add(n); mostrar(); }),
      botao("Respirar", respirar), botao("Ouvir", () => falar(texto)), sair);
    if (min) contar(min * 60);
  }
  function transicao() {
    clearInterval(timer);
    const p = passos.find((x, i) => !x.f && !pulados.has(i));
    if (!p) return mostrar();
    d.replaceChildren(el("h2", "Respire um pouco"), el("p", `A seguir: ${p.t}`), botao("Começar", mostrar, "pap-forte"), sair);
  }
  mostrar(); d.showModal();
}
