export const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
export const deIso = s => { const [y,m,d] = s.split("-").map(Number); return new Date(y, m-1, d); };
export const somarDias = (d, n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
export const diasAte = (de, ate) => Math.round((deIso(ate) - deIso(de)) / 86400000);
export const inicioSemana = d => somarDias(d, -((d.getDay() + 6) % 7));   // semana de segunda a domingo
export const fmt = (d, o) => d.toLocaleDateString("pt-BR", o);
