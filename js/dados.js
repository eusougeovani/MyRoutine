import { collection, doc, addDoc, updateDoc, deleteDoc, query, where, onSnapshot, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { auth, db } from "./firebase.js";

// users/{uid}/items — uma coleção só para todos os tipos (tarefa, remédio, trabalho...)
const col = () => collection(db, "users", auth.currentUser.uid, "items");

export function observar(ini, fim, cb) {
  const q = query(col(), where("data", ">=", ini), where("data", "<=", fim));
  return onSnapshot(q, s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))));
}
// Sem await: offline, a gravação só confirma quando a internet volta.
export const criar = i => addDoc(col(), { ...i, criadoEm: serverTimestamp() });
export const atualizar = (id, p) => updateDoc(doc(col(), id), p);
export const remover = id => deleteDoc(doc(col(), id));
