// Lembretes de remédio. Duas implementações atrás da mesma função:
//  • App Android (Capacitor): notificações LOCAIS do aparelho, sem servidor (alarme confiável)
//  • Web/PWA: avisos enquanto o app estiver aberto
import { ocorrencias } from "./meds.js";
import { iso, somarDias } from "./datas.js";
import { prefs } from "./prefs.js";

const DIAS = 7;
const nativo = () => (window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.LocalNotifications : null);
let timers = [];

// Junta remédios do mesmo horário numa notificação só (o Android limita alarmes em modo Doze)
function agrupar(occ) {
  const agora = Date.now(), g = new Map();
  for (const o of occ) {
    if (o.feito) continue;
    const [y, mo, d] = o.data.split("-").map(Number), [h, mi] = o.hora.split(":").map(Number);
    const at = new Date(y, mo - 1, d, h, mi, 0), k = at.getTime();
    if (k <= agora) continue;
    if (!g.has(k)) g.set(k, { at, nomes: [], cats: [] });
    g.get(k).nomes.push(o.titulo); g.get(k).cats.push(o.cat);
  }
  return [...g.values()].sort((a, b) => a.at - b.at);
}
const idDe = t => Math.floor(t / 60000) % 2147483647;   // minutos desde 1970: cabe em 32 bits

export async function reagendar(meds, logsHoje, extras = []) {
  const hoje = new Date();
  const grupos = agrupar([...ocorrencias(meds, iso(hoje), iso(somarDias(hoje, DIAS)), logsHoje), ...extras]);
  const LN = nativo();

  if (LN) {
    const perm = await LN.checkPermissions();
    const p = await LN.getPending();
    if (p.notifications.length) await LN.cancel({ notifications: p.notifications });
    if (perm.display !== "granted") return { modo: "nativo", ativo: false };
    await LN.createChannel({ id: "remedios", name: "Remédios", importance: 5, vibration: true, visibility: 1 });
    if (grupos.length) await LN.schedule({ notifications: grupos.map(g => ({
      id: idDe(g.at.getTime()), title: g.cats.includes("remedio") ? "Hora do remédio" : "Lembrete", body: g.nomes.join(", "), channelId: "remedios",
      schedule: { at: g.at, allowWhileIdle: true } })) });
    const ex = await LN.checkExactNotificationSetting?.();
    return { modo: "nativo", ativo: true, exato: !ex || ex.exact_alarm === "granted" };
  }

  timers.forEach(clearTimeout); timers = [];
  if (!("Notification" in window) || Notification.permission !== "granted") return { modo: "web", ativo: false };
  const limite = Date.now() + 24 * 3600e3;
  for (const g of grupos) {
    if (g.at.getTime() > limite) break;
    timers.push(setTimeout(async () => {
      const reg = await navigator.serviceWorker.ready;
      reg.showNotification(g.cats.includes("remedio") ? "Hora do remédio" : "Lembrete", { body: g.nomes.join(", "), tag: "med-" + g.at.getTime(),
        requireInteraction: true, vibrate: prefs().vibrar ? [200, 100, 200] : [], icon: "icons/icon-192.png" });
    }, g.at.getTime() - Date.now()));
  }
  return { modo: "web", ativo: true };
}

// Precisa vir de um toque da pessoa (o navegador exige)
export async function ativarAvisos() {
  const LN = nativo();
  if (LN) {
    const r = await LN.requestPermissions();
    if (r.display !== "granted") return "negado";
    const e = await LN.checkExactNotificationSetting?.();
    if (e && e.exact_alarm !== "granted") await LN.changeExactNotificationSetting();
    return "ok";
  }
  if (!("Notification" in window)) return "indisponivel";
  return (await Notification.requestPermission()) === "granted" ? "ok" : "negado";
}

export function textoStatus(s) {
  if (!s) return "";
  if (s.modo === "nativo") return !s.ativo ? "Avisos desligados neste aparelho."
    : s.exato ? "Alarmes do aparelho ativos." : "Falta liberar “Alarmes e lembretes” nas configurações do app.";
  return s.ativo ? "Avisos ativos enquanto o app estiver aberto." : "Avisos desligados neste aparelho.";
}
