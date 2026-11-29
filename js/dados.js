import { collection, doc, addDoc, setDoc, updateDoc, deleteField, getDocs, writeBatch, increment, getCountFromServer, getDoc, limit, deleteDoc, query, where, onSnapshot, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { auth, db } from "./firebase.js";

// users/{uid}/items — uma coleção só para todos os tipos (tarefa, remédio, trabalho...)
const col = () => collection(db, "users", auth.currentUser.uid, "items");

export function observar(ini, fim, cb) {
  const q = query(col(), where("data", ">=", ini), where("data", "<=", fim));
  return onSnapshot(q, s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))));
}
// Sem await: offline, a gravação só confirma quando a internet volta.
export { deleteField };
// Privacidade: baixar e excluir tudo que está em users/{uid}/...
const COLS = ["items", "meds", "medlogs", "moods", "fin", "contas", "metas", "fincfg", "decks", "cards", "fcstats"];
export async function exportarTudo() {
  const u = auth.currentUser.uid, out = { app: "My Routine", exportadoEm: new Date().toISOString(), dados: {} };
  for (const c of COLS) { const s = await getDocs(collection(db, "users", u, c)); out.dados[c] = s.docs.map(d => ({ id: d.id, ...d.data() })); }
  return out;
}
export async function apagarTudo() {
  const u = auth.currentUser.uid;
  for (const c of COLS) {
    const docs = (await getDocs(collection(db, "users", u, c))).docs;
    for (let i = 0; i < docs.length; i += 400) { const b = writeBatch(db); docs.slice(i, i + 400).forEach(d => b.delete(d.ref)); await b.commit(); }
  }
}
export const criar = i => addDoc(col(), { ...i, criadoEm: serverTimestamp() });
export const atualizar = (id, p) => updateDoc(doc(col(), id), p);
export const remover = id => deleteDoc(doc(col(), id));

// Remédios: users/{uid}/meds (regras) e users/{uid}/medlogs (um doc por "tomei")
const colM = () => collection(db, "users", auth.currentUser.uid, "meds");
const colL = () => collection(db, "users", auth.currentUser.uid, "medlogs");
export const observarMeds = cb => onSnapshot(colM(), s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))));
export const observarLogs = (ini, fim, cb) =>
  onSnapshot(query(colL(), where("data", ">=", ini), where("data", "<=", fim)), s => cb(s.docs.map(d => d.data())));
export const salvarMed = (id, m) => id ? updateDoc(doc(colM(), id), m) : addDoc(colM(), { ...m, criadoEm: serverTimestamp() });
export const removerMed = id => deleteDoc(doc(colM(), id));
// Humor: users/{uid}/moods — vários check-ins por dia
const colH = () => collection(db, "users", auth.currentUser.uid, "moods");
export const observarMoods = (ini, fim, cb) =>
  onSnapshot(query(colH(), where("data", ">=", ini), where("data", "<=", fim)), s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))));
export const salvarMood = m => addDoc(colH(), { ...m, criadoEm: serverTimestamp() });
export const removerMood = id => deleteDoc(doc(colH(), id));
// Finanças (valores em centavos): fin = lançamentos · contas = regras a pagar/receber · metas · fincfg/orcamento
const colF = n => collection(db, "users", auth.currentUser.uid, n);
const lerTudo = s => s.docs.map(d => ({ id: d.id, ...d.data() }));
export const observarFin = (ini, fim, cb) => onSnapshot(query(colF("fin"), where("data", ">=", ini), where("data", "<=", fim)), s => cb(lerTudo(s)));
export const salvarFin = (id, l) => id ? updateDoc(doc(colF("fin"), id), l) : addDoc(colF("fin"), { ...l, criadoEm: serverTimestamp() });
export const removerFin = id => deleteDoc(doc(colF("fin"), id));
export const observarContas = cb => onSnapshot(colF("contas"), s => cb(lerTudo(s)));
export const salvarConta = (id, c) => id ? updateDoc(doc(colF("contas"), id), c) : addDoc(colF("contas"), { ...c, criadoEm: serverTimestamp() });
export const removerConta = id => deleteDoc(doc(colF("contas"), id));
// Marcar como paga cria o lançamento do mês do vencimento (id fixo = sem duplicar); desmarcar apaga
export const pagarConta = (o, pago) => {
  const r = doc(colF("fin"), `c_${o.contaId}_${o.data}`);
  return pago ? setDoc(r, { tipo: o.sentido === "receber" ? "entrada" : "saida", valor: o.valor, cat: o.cat || "outros", desc: o.titulo,
    data: o.data, ref: `${o.contaId}_${o.data}`, criadoEm: serverTimestamp() }) : deleteDoc(r);
};
export const observarMetas = cb => onSnapshot(colF("metas"), s => cb(lerTudo(s)));
export const salvarMeta = (id, m) => id ? updateDoc(doc(colF("metas"), id), m) : addDoc(colF("metas"), { ...m, criadoEm: serverTimestamp() });
export const removerMeta = id => deleteDoc(doc(colF("metas"), id));
export const observarOrcamento = cb => onSnapshot(doc(colF("fincfg"), "orcamento"), s => cb(s.exists() ? s.data().limites || {} : {}));
export const salvarOrcamento = l => setDoc(doc(colF("fincfg"), "orcamento"), { limites: l });
// Cartões: decks · cards (due = "novo" ou data) · fcstats/{data}. Só leio o que vence hoje + os novos do dia (poupa a cota)
export const observarDecks = cb => onSnapshot(colF("decks"), s => cb(lerTudo(s)));
export const criarDeck = nome => addDoc(colF("decks"), { nome, total: 0, criadoEm: serverTimestamp() });
export const renomearDeck = (id, nome) => updateDoc(doc(colF("decks"), id), { nome });
const apagarEmLotes = async docs => { for (let i = 0; i < docs.length; i += 400) { const b = writeBatch(db); docs.slice(i, i + 400).forEach(d => b.delete(d.ref)); await b.commit(); } };
export async function excluirDeck(id) {
  await apagarEmLotes((await getDocs(query(colF("cards"), where("deck", "==", id)))).docs); await deleteDoc(doc(colF("decks"), id));
}
export const cartoesVencidos = async hoje => lerTudo(await getDocs(query(colF("cards"), where("due", "<=", hoje))));
export const cartoesNovos = async (n, deck) => {
  if (n <= 0) return [];
  const q = deck ? query(colF("cards"), where("due", "==", "novo"), where("deck", "==", deck), limit(n)) : query(colF("cards"), where("due", "==", "novo"), limit(n));
  return lerTudo(await getDocs(q));
};
export const cartoesDoDeck = async id => lerTudo(await getDocs(query(colF("cards"), where("deck", "==", id))));
export async function criarCartoes(deckId, lista) {
  for (let i = 0; i < lista.length; i += 400) {
    const parte = lista.slice(i, i + 400), b = writeBatch(db);
    parte.forEach(c => b.set(doc(colF("cards")), { deck: deckId, ...c, criadoEm: serverTimestamp() }));
    b.update(doc(colF("decks"), deckId), { total: increment(parte.length) }); await b.commit();
  }
}
export const salvarCartao = (id, c) => updateDoc(doc(colF("cards"), id), c);
export async function excluirCartao(c) { const b = writeBatch(db); b.delete(doc(colF("cards"), c.id)); b.update(doc(colF("decks"), c.deck), { total: increment(-1) }); await b.commit(); }
export const estatFc = async data => (await getDoc(doc(colF("fcstats"), data))).data() || { rev: 0, ok: 0, novos: 0 };
export const registrarRevisao = (data, ok, novo) => setDoc(doc(colF("fcstats"), data), { data, rev: increment(1), ok: increment(ok ? 1 : 0), novos: increment(novo ? 1 : 0) }, { merge: true });
export const observarEstatFc = (ini, fim, cb) => onSnapshot(query(colF("fcstats"), where("data", ">=", ini), where("data", "<=", fim)), s => cb(lerTudo(s)));
export async function contarCartoes(hoje, limite = 10) {
  const [a, b, st] = await Promise.all([getCountFromServer(query(colF("cards"), where("due", "<=", hoje))),
    getCountFromServer(query(colF("cards"), where("due", "==", "novo"))), getDoc(doc(colF("fcstats"), hoje))]);
  return a.data().count + Math.min(b.data().count, Math.max(0, limite - (st.data()?.novos || 0)));
}
export const marcarTomado = (medId, data, hora, tomado) => {
  const r = doc(colL(), `${medId}_${data}_${hora.replace(":", "")}`);
  return tomado ? setDoc(r, { medId, data, hora, em: serverTimestamp() }) : deleteDoc(r);
};
