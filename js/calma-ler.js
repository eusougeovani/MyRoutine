// "Pausa" (respiração e ruído marrom) e "Ouvir texto" (leitura em voz alta). Tudo no aparelho.
function janela(nome, grupo, html) {
  const d = document.createElement("dialog"); d.className = "pap"; d.setAttribute("aria-label", nome);
  d.innerHTML = `<h2>${nome}</h2>${html}<button type="button" class="pap-leve" data-sair>Sair</button>`;
  document.body.append(d); d.querySelector("[data-sair]").onclick = () => d.close();
  const b = document.createElement("button"); b.type = "button"; b.className = "menu__i"; b.innerHTML = `<span class="tile"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/></svg></span><span class="menu__t">${nome}</span><span class="menu__chev" aria-hidden="true">›</span>`;
  b.onclick = () => d.showModal(); document.getElementById(grupo)?.append(b);
  return d;
}

/* ---------- Pausa ---------- */
const p = janela("Pausa", "g-cuidar", `<p class="pap-tempo" data-fase>Quando quiser</p><button type="button" class="pap-forte" data-resp>Começar a respirar</button><button type="button" data-som aria-pressed="false">Ligar ruído marrom</button>`);
const fase = p.querySelector("[data-fase]"), som = p.querySelector("[data-som]");
let timer, audio;
p.querySelector("[data-resp]").onclick = () => {
  clearInterval(timer); let s = 0;
  const tique = () => { const c = s++ % 14; fase.textContent = c < 4 ? "Puxe o ar" : c < 8 ? "Segure" : "Solte devagar"; };
  tique(); timer = setInterval(tique, 1000);
};
const calar = () => { audio?.close(); audio = null; som.textContent = "Ligar ruído marrom"; som.setAttribute("aria-pressed", "false"); };
som.onclick = () => {
  if (audio) return calar();
  audio = new AudioContext();
  const buf = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate), v = buf.getChannelData(0);
  for (let i = 0, u = 0; i < v.length; i++) { u = (u + .02 * (Math.random() * 2 - 1)) / 1.02; v[i] = u * 3; }
  const src = Object.assign(audio.createBufferSource(), { buffer: buf, loop: true }), g = audio.createGain();
  g.gain.value = .25; src.connect(g).connect(audio.destination); src.start();
  som.textContent = "Desligar ruído marrom"; som.setAttribute("aria-pressed", "true");
};
p.addEventListener("close", () => { clearInterval(timer); fase.textContent = "Quando quiser"; calar(); });

/* ---------- Ouvir texto ---------- */
const l = janela("Ouvir texto", "g-fazer", `<textarea rows="8" placeholder="Cole o texto aqui" aria-label="Texto para ouvir"></textarea><label>Arquivo .txt <input type="file" accept=".txt,text/plain"></label><label>Velocidade <input type="range" min="0.7" max="2" step="0.1" value="1"></label><p data-st role="status"></p><button type="button" class="pap-forte" data-tocar>Ouvir</button><button type="button" data-pausar>Pausar</button><button type="button" data-inicio>Voltar ao início</button>`);
const area = l.querySelector("textarea"), vel = l.querySelector('[type="range"]'), st = l.querySelector("[data-st]");
let partes = [], pos = 0, vez = 0;
try { area.value = localStorage.getItem("ler-texto") || ""; } catch {}
const parar = () => { vez++; window.speechSynthesis?.cancel(); };
function ler(n) {
  if (pos >= partes.length) { pos = 0; st.textContent = "Fim do texto"; return; }
  const u = Object.assign(new SpeechSynthesisUtterance(partes[pos]), { lang: "pt-BR", rate: +vel.value });
  st.textContent = `Trecho ${pos + 1} de ${partes.length}`;
  u.onend = () => { if (n === vez) { pos++; ler(n); } };
  speechSynthesis.speak(u);
}
const mudou = () => { parar(); pos = 0; st.textContent = ""; try { localStorage.setItem("ler-texto", area.value); } catch {} };
area.oninput = mudou;
l.querySelector('[type="file"]').onchange = async e => { const f = e.target.files[0]; if (f) { area.value = await f.text(); mudou(); } };
l.querySelector("[data-tocar]").onclick = () => {
  if (!window.speechSynthesis) { st.textContent = "Este navegador não lê em voz alta."; return; }
  parar(); partes = area.value.match(/[^.!?\n]{1,200}[.!?]*/g)?.map(t => t.trim()).filter(Boolean) || [];
  ler(vez);
};
l.querySelector("[data-pausar]").onclick = parar;
l.querySelector("[data-inicio]").onclick = () => { mudou(); };
l.addEventListener("close", parar);
