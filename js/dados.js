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
const COLS = ["items", "meds", "medlogs", "moods", "fcontas", "fcartoes", "fmov", "frec", "ffaturas", "fmetas", "fincfg", "provas", "decks", "cards", "fcstats"];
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
// Anotação rápida: o id nasce no aparelho (funciona offline) e permite "Desfazer"
export function criarRapido(i) { const r = doc(col()); setDoc(r, { ...i, criadoEm: serverTimestamp() }); return r.id; }
// Leituras pontuais para a busca
export const lerTodos = async nome => lerTudo(await getDocs(colF(nome)));
export const lerJanela = async (nome, campo, ini, fim) => lerTudo(await getDocs(query(colF(nome), where(campo, ">=", ini), where(campo, "<=", fim))));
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
// Finanças (valores em centavos)
const colF = n => collection(db, "users", auth.currentUser.uid, n);
const lerTudo = s => s.docs.map(d => ({ id: d.id, ...d.data() }));
// Provas (contagem regressiva no Hoje e no Calendário)
export const observarProvas = (ini, cb) => onSnapshot(query(colF("provas"), where("data", ">=", ini)), s => cb(lerTudo(s)));
export const salvarProva = (id, p) => id ? updateDoc(doc(colF("provas"), id), p) : addDoc(colF("provas"), { ...p, criadoEm: serverTimestamp() });
export const removerProva = id => deleteDoc(doc(colF("provas"), id));
// Leitura leve para o Hoje e o Calendário (a escrita fica em areas/financas/fin-dados.js)
export const observarRec = cb => onSnapshot(colF("frec"), s => cb(lerTudo(s)));
export const observarMov = (ini, fim, cb) => onSnapshot(query(colF("fmov"), where("data", ">=", ini), where("data", "<=", fim)), s => cb(lerTudo(s)));
export const observarCartoesFin = cb => onSnapshot(colF("fcartoes"), s => cb(lerTudo(s)));
export const observarFaturas = (m1, m2, cb) => onSnapshot(query(colF("ffaturas"), where("mes", ">=", m1), where("mes", "<=", m2)), s => cb(lerTudo(s)));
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
