import { collection, doc, addDoc, setDoc, updateDoc, deleteField, getDocs, writeBatch, deleteDoc, query, where, onSnapshot, serverTimestamp }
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
const COLS = ["items", "meds", "medlogs", "moods"];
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
export const marcarTomado = (medId, data, hora, tomado) => {
  const r = doc(colL(), `${medId}_${data}_${hora.replace(":", "")}`);
  return tomado ? setDoc(r, { medId, data, hora, em: serverTimestamp() }) : deleteDoc(r);
};
