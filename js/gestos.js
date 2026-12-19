// Gestos conhecidos do celular: deslizar para os lados troca o período (calendário, relatório, finanças) e
// puxar uma janela para baixo a fecha. Tudo continua possível pelos botões (os gestos só ajudam).
export function iniciarGestos() {
  document.querySelectorAll("[data-swipe-prev]").forEach(el => {
    let x0 = 0, y0 = 0, t0 = 0, vale = false;
    el.addEventListener("touchstart", e => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); vale = e.touches.length === 1 && !e.target.closest("input, textarea, select, .seg, .filtro, dialog"); }, { passive: true });
    el.addEventListener("touchend", e => {
      if (!vale) return; const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6 || Date.now() - t0 > 600) return;
      document.querySelector(dx < 0 ? el.dataset.swipeNext : el.dataset.swipePrev)?.click();
    }, { passive: true });
  });
  document.querySelectorAll("dialog.folha").forEach(d => {
    let y0 = 0, dy = 0, puxando = false;
    d.addEventListener("touchstart", e => {
      if (d.scrollTop > 0 || e.touches.length !== 1) return; const y = e.touches[0].clientY;
      if (y - d.getBoundingClientRect().top > 72 || e.target.closest("input, textarea, select")) return;   // só pela alça e pelo título
      puxando = true; y0 = y; dy = 0; d.style.transition = "none";
    }, { passive: true });
    d.addEventListener("touchmove", e => { if (!puxando) return; dy = Math.max(0, e.touches[0].clientY - y0); d.style.transform = `translateY(${dy}px)`; }, { passive: true });
    d.addEventListener("touchend", () => { if (!puxando) return; puxando = false; d.style.transition = ""; d.style.transform = ""; if (dy > 110) d.close(); });
  });
}
