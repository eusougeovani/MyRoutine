// Finanças: escrita e leituras pontuais no Firestore. Coleções: fcontas · fcartoes · fmov · frec · ffaturas · fmetas · fincfg
import { collection, doc, addDoc, setDoc, updateDoc, deleteDoc, deleteField, getDocs, getDoc, writeBatch, query, where, onSnapshot, serverTimestamp, increment }
  from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { auth, db } from "../../firebase.js";
import { efeitoSaldo, mesFatura, somarMes, diaNoMes, parcelar } from "./fin-base.js";

const C = n => collection(db, "users", auth.currentUser.uid, n), D = (n, id) => doc(C(n), id);
const ler = s => s.docs.map(d => ({ id: d.id, ...d.data() }));
export const obs = (n, cb) => onSnapshot(C(n), s => cb(ler(s)));
export const obsMovs = (ini, fim, cb) => onSnapshot(query(C("fmov"), where("data", ">=", ini), where("data", "<=", fim)), s => cb(ler(s)));
export const obsFaturas = (m1, m2, cb) => onSnapshot(query(C("ffaturas"), where("mes", ">=", m1), where("mes", "<=", m2)), s => cb(ler(s)));
export const obsOrcamento = cb => onSnapshot(D("fincfg", "orcamento"), s => cb(s.exists() ? s.data().limites || {} : {}));
export const salvarOrcamento = l => setDoc(D("fincfg", "orcamento"), { limites: l });
export const lerColecao = async n => ler(await getDocs(C(n)));
export const lerRec = async id => { const s = await getDoc(D("frec", id)); return s.exists() ? { id, ...s.data() } : null; };
export const lerFatura = async (cartao, mes) => (await getDoc(D("ffaturas", `${cartao}_${mes}`))).data() || null;
export const movsDoGrupo = async grupo => ler(await getDocs(query(C("fmov"), where("grupo", "==", grupo))));
export const movsDaFatura = async mes => ler(await getDocs(query(C("fmov"), where("fatura", "==", mes))));

// O saldo de cada conta e o total de cada fatura são guardados já somados (increment), no mesmo lote do lançamento.
const tocaSaldo = (b, m, sinal) => Object.entries(efeitoSaldo(m)).forEach(([c, v]) => b.update(D("fcontas", c), { saldo: increment(v * sinal) }));
const tocaFatura = (b, m, sinal) => { if (m?.cartao && m.fatura) b.set(D("ffaturas", `${m.cartao}_${m.fatura}`), { cartao: m.cartao, mes: m.fatura, total: increment(m.valor * sinal) }, { merge: true }); };

export async function salvarMov(id, novo, antigo) {
  const b = writeBatch(db), ref = id ? D("fmov", id) : doc(C("fmov"));
  if (antigo) { tocaSaldo(b, antigo, -1); tocaFatura(b, antigo, -1); }
  tocaSaldo(b, novo, 1); tocaFatura(b, novo, 1); b.set(ref, { ...novo, criadoEm: serverTimestamp() }); await b.commit();
}
export async function excluirMov(m) { const b = writeBatch(db); tocaSaldo(b, m, -1); tocaFatura(b, m, -1); b.delete(D("fmov", m.id)); await b.commit(); }

// Compra no cartão, parcelada ou não: uma parcela por fatura
export async function compraCartao(base, cartao, n) {
  const mesBase = mesFatura(base.data, cartao.fechamento), partes = parcelar(base.valor, n), b = writeBatch(db);
  const grupo = (globalThis.crypto?.randomUUID?.() || String(Date.now())).slice(0, 8);
  partes.forEach((v, i) => {
    const m = { tipo: "saida", valor: v, data: diaNoMes(somarMes(base.data.slice(0, 7), i), +base.data.slice(8)), cartao: cartao.id, fatura: somarMes(mesBase, i),
      cat: base.cat, desc: base.desc || "", ...(n > 1 ? { parcela: i + 1, de: n, grupo } : {}) };
    tocaFatura(b, m, 1); b.set(doc(C("fmov")), { ...m, criadoEm: serverTimestamp() });
  });
  await b.commit();
}
export async function pagarFatura(cartao, mes, contaId, valor, data) {
  const key = `${cartao.id}_${mes}`, b = writeBatch(db), m = { tipo: "saida", valor, data, conta: contaId, cat: "fatura", desc: `Fatura ${cartao.nome}`, pagaFat: key };
  tocaSaldo(b, m, 1); b.set(doc(C("fmov")), { ...m, criadoEm: serverTimestamp() });
  b.set(D("ffaturas", key), { cartao: cartao.id, mes, total: increment(0), pagaEm: data, valorPago: valor }, { merge: true }); await b.commit();
}
export async function desfazerFatura(cartaoId, mes) {
  const key = `${cartaoId}_${mes}`, b = writeBatch(db), docs = (await getDocs(query(C("fmov"), where("pagaFat", "==", key)))).docs;
  docs.forEach(d => { tocaSaldo(b, d.data(), -1); b.delete(d.ref); });
  b.set(D("ffaturas", key), { cartao: cartaoId, mes, pagaEm: deleteField(), valorPago: deleteField() }, { merge: true }); await b.commit();
}
// Baixa de conta fixa: vale no mês do vencimento (data) e guarda quando foi paga de verdade (pagoEm)
export async function baixarRec(item, valor, data, contaId) {
  const b = writeBatch(db), m = { tipo: item.sentido === "receber" ? "entrada" : "saida", valor, data: item.data, conta: contaId,
    cat: item.cat || "outros", desc: item.titulo, ref: `${item.recId}_${item.data}`, pagoEm: data };
  tocaSaldo(b, m, 1); b.set(D("fmov", `r_${item.recId}_${item.data}`), { ...m, criadoEm: serverTimestamp() }); await b.commit();
}
export async function desfazerBaixa(item) {
  const r = D("fmov", `r_${item.recId}_${item.data}`), s = await getDoc(r); if (!s.exists()) return;
  const b = writeBatch(db); tocaSaldo(b, s.data(), -1); b.delete(r); await b.commit();
}

export const criarConta = c => addDoc(C("fcontas"), { ...c, saldo: c.saldoInicial, ativa: true, criadoEm: serverTimestamp() });
export const atualizarConta = (id, p) => updateDoc(D("fcontas", id), p);
export const salvarCartaoCredito = (id, c) => id ? updateDoc(D("fcartoes", id), c) : addDoc(C("fcartoes"), { ...c, ativo: true, criadoEm: serverTimestamp() });
export const salvarRec = (id, r) => id ? updateDoc(D("frec", id), r) : addDoc(C("frec"), { ...r, criadoEm: serverTimestamp() });
export const removerRec = id => deleteDoc(D("frec", id));
export const salvarMeta = (id, m) => id ? updateDoc(D("fmetas", id), m) : addDoc(C("fmetas"), { ...m, criadoEm: serverTimestamp() });
export const removerMeta = id => deleteDoc(D("fmetas", id));

// Parcelas: aplica a mudança (valor, categoria, descrição) nesta e nas seguintes, ajustando o total de cada fatura
export async function salvarParcelas(atual, novoAtual, seguintes, mud) {
  const b = writeBatch(db), por = (m, novo) => { tocaFatura(b, m, -1); tocaFatura(b, novo, 1); const { id, ...resto } = novo; b.set(D("fmov", m.id), { ...resto, criadoEm: serverTimestamp() }); };
  por(atual, novoAtual);
  for (const m of seguintes) { const { id, criadoEm, ...resto } = m; por(m, { ...resto, valor: mud.valor, cat: mud.cat, desc: mud.desc }); }
  await b.commit();
}
export async function excluirParcelas(lista) { const b = writeBatch(db); lista.forEach(m => { tocaFatura(b, m, -1); b.delete(D("fmov", m.id)); }); await b.commit(); }
