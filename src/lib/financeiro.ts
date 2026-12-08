import type { Row } from "./crud";
const cents = (v: unknown) => Math.round(Number(v ?? 0)*100);
export function contasReceber(orcamentos: Row[], pagamentos: Row[], servicos: Row[] = []): Row[] {
  const pagos = pagamentos.filter(p => p.status === "pago");
  return [...orcamentos.filter(o => o.status === "aceito").map(o => ({...o, avulso: false, recebido: pagos.filter(p => p.orcamento_id === o.id || (!p.orcamento_id && servicos.some(s => s.id === p.servico_id && s.orcamento_id === o.id))).reduce((n,p)=>n+cents(p.valor),0)/100})), ...servicos.filter(s => !s.orcamento_id && s.status !== "cancelado").map(s => ({...s, avulso: true, recebido: pagos.filter(p=>p.servico_id===s.id && !p.orcamento_id).reduce((n,p)=>n+cents(p.valor),0)/100}))].map(o=>({...o,saldo:Math.max(0,cents(o.valor)-cents(o.recebido))/100})).filter(o=>o.saldo>0);
}
export function parcelasManutencao(m: Row) {
  if (m.valor_pago == null) return [];
  const total = Math.max(0,cents(m.custo)-cents(m.valor_entrada));
  const n = Number(m.quantidade_parcelas);
  if (!Number.isInteger(n) || n<1 || n>120) return [];
  let pago = Math.max(0,cents(m.valor_pago)-cents(m.valor_entrada));
  return Array.from({length:n},(_,i)=>{
    const valor = Math.floor(total/n)+(i<total%n?1:0);
    const abatido=Math.min(pago,valor); pago-=abatido;
    let vencimento: string|null=null;
    if(m.primeiro_vencimento){
      const [a,b,d]=String(m.primeiro_vencimento).split('-').map(Number);
      const mes=new Date(Date.UTC(a,b-1+i,1));
      const ultimo=new Date(Date.UTC(mes.getUTCFullYear(),mes.getUTCMonth()+1,0)).getUTCDate();
      mes.setUTCDate(Math.min(d,ultimo)); vencimento=mes.toISOString().slice(0,10);
    }
    return {numero:i+1,valor:valor/100,saldo:(valor-abatido)/100,vencimento};
  });
}
export const hojeBR=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Fortaleza',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
