import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ComprovantesEstorno } from "@/components/ComprovantesEstorno";
import { PageHeader } from "@/components/PageHeader";
import { OrcamentoPagamento } from "@/components/OrcamentoPagamento";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { brl, dataBR, useList, type Row } from "@/lib/crud";
import { contasReceber, parcelasManutencao, hojeBR } from "@/lib/financeiro";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/financeiro")({
  head: () => ({ meta: [{ title: "Financeiro — NR Transportes" }] }), component: Page,
});
function Page() {
  const [aba,setAba]=useState("geral");
  const [id,setId]=useState("");
  const pagamentos=useList("pagamentos","*, orcamentos(origem, destino, clientes(nome))","created_at");
  const orcamentos=useList("orcamentos","*, clientes(nome, tipo_cliente)");
  const servicos=useList("servicos","*, clientes(nome, tipo_cliente)");
  const manutencoes=useList("manutencoes","*, veiculos(placa, modelo)");
  const despesas=useQuery({queryKey:["despesas_viagem","financeiro"],queryFn:async()=>{const rows=[];for(let i=0;;i+=200){const {data,error}=await supabase.from("despesas_viagem").select("*, servicos(origem,destino)").order("id").range(i,i+199);if(error)throw error;rows.push(...data);if(data.length<200)return rows;}}});
  const historico=useQuery({queryKey:["historico_despesas"],queryFn:async()=>{const rows=[];for(let i=0;;i+=200){const {data,error}=await supabase.from("historico_despesas").select("*").order("id").range(i,i+199);if(error)throw error;rows.push(...data);if(data.length<200)return rows;}}});
  const estornos=useQuery({queryKey:["estornos_financeiros"],queryFn:async()=>{const rows=[];for(let i=0;;i+=200){const {data,error}=await supabase.from("estornos_financeiros").select("*").order("id").range(i,i+199);if(error)throw error;rows.push(...data);if(data.length<200)return rows;}}});
  const recebimentosHistorico=(pagamentos.data??[]).filter(p=>["pago","estornado"].includes(p.status));
  const acharEstorno=(origem:string,id:string)=>estornos.data?.find(e=>e.origem===origem&&e.lancamento_id===id);
  const dv=despesas.data??[];
  const consultas=[pagamentos,orcamentos,servicos,manutencoes,despesas,historico,estornos];
  const erro=consultas.find(q=>q.error)?.error;
  const loading=consultas.some(q=>q.isLoading);
  const lista=orcamentos.data??[];
  const pagos=(pagamentos.data??[]).filter(p=>p.status==="pago");
  const recebiveis=contasReceber(lista,pagos,servicos.data??[]);
  const m=manutencoes.data??[];
  const pendentes=m.filter(x=>x.valor_pago!=null && Number(x.custo)>Number(x.valor_pago));
  const desconhecidos=m.filter(x=>x.valor_pago==null);
  const soma=(rows:Row[],fn:(x:Row)=>number)=>rows.reduce((a,x)=>a+fn(x),0);
  const recebido=soma(pagos,p=>Number(p.valor));
  const pago=soma(m,p=>Number(p.valor_pago??0))+dv.reduce((a,d)=>a+Number(d.valor_pago),0);
  const receber=soma(recebiveis,p=>p.saldo);
  const pagar=soma(pendentes,p=>Number(p.custo)-Number(p.valor_pago))+dv.reduce((a,d)=>a+Number(d.valor)-Number(d.valor_pago),0);
  return <div className="space-y-4"><PageHeader title="Financeiro" subtitle="Recebimentos, manutenção e despesas de viagem" />
    <div className="flex flex-wrap gap-2" role="group" aria-label="Seções financeiras">{[["geral","Visão geral"],["receber","A receber"],["pagar","A pagar"],["historico","Histórico financeiro"]].map(([v,t])=><Button key={v} size="sm" variant={aba===v?"default":"outline"} aria-pressed={aba===v} onClick={()=>setAba(v)}>{t}</Button>)}</div>
    {loading?<p>Carregando financeiro...</p>:erro?<p role="alert" className="text-destructive">{erro.message}</p>:<>
    {aba==="geral" && <><div className="grid grid-cols-2 gap-3">{[["Total recebido",recebido,"receber"],["Contas a receber",receber,"receber"],["Despesas: total pago informado",pago,"pagar"],["Despesas: saldo a pagar",pagar,"pagar"]].map(([t,v,a])=><Button key={String(t)} variant="outline" className="h-auto whitespace-normal flex-col items-start p-4" onClick={()=>setAba(String(a))}><span className="text-xs">{t}</span><b className="text-lg">{brl(Number(v))}</b></Button>)}</div><p className="rounded-lg border p-3">Recebimentos menos despesas pagas: <b>{brl(recebido-pago)}</b>. Não representa o lucro ou saldo bancário da empresa.</p></>}
    {(aba==="geral"||aba==="pagar")&&desconhecidos.length>0&&<p className="rounded-lg border p-3 text-sm">{desconhecidos.length} manutenção(ões) sem total pago informado. <Link to="/manutencao" className="underline">Concilie os registros antigos</Link>. Não incluídas no saldo a pagar.</p>}
    {aba==="receber"&&<section className="space-y-3"><h2 className="font-semibold">Contas a receber · {brl(receber)}</h2>{!recebiveis.length&&<p>Nenhuma conta a receber.</p>}{recebiveis.map(o=><div key={o.id} className="rounded-xl border bg-card p-4 space-y-2"><div className="flex flex-wrap justify-between gap-2"><b>{o.clientes?.nome??"Sem cliente"} · {o.clientes?.tipo_cliente??""}</b><b>{brl(o.saldo)}</b></div><p>{o.origem} → {o.destino}</p><p className="text-sm">Contratado: {brl(o.valor)} · Recebido: {brl(o.recebido)}</p><p className="text-sm">Vencimento: {dataBR(o.vencimento_recebimento)} · {o.vencimento_recebimento ? o.vencimento_recebimento<hojeBR()?"Vencido":"Pendente":"Sem vencimento definido"}</p>{o.avulso?<p className="text-sm">Serviço antigo sem orçamento. Conciliação manual necessária.</p>:<Button size="sm" variant="outline" onClick={()=>setId(id===o.id?"":o.id)}>{id===o.id?"Fechar":"Registrar recebimento"}</Button>}{id===o.id&&!o.avulso&&<OrcamentoPagamento key={o.id} o={o}/>}</div>)}</section>}
    {aba==="pagar"&&<section className="space-y-3"><h2 className="font-semibold">Contas a pagar · {brl(pagar)}</h2>{!pendentes.length&&<p>Nenhuma pendência de manutenção com saldo conhecido.</p>}{pendentes.map(x=><ContaPagar key={x.id} m={x}/>)}<h3 className="font-semibold">Despesas de viagem</h3>{dv.filter(d=>d.valor>d.valor_pago).map(d=><DespesaPagar key={d.id} d={d}/>)}</section>}
    {aba==="historico"&&<section className="rounded-xl bg-card p-4 space-y-3"><h2 className="font-semibold">Histórico financeiro</h2><p className="text-sm text-muted-foreground">Recebimentos e saídas. Saldos anteriores e ajustes sem forma informada não representam necessariamente pagamentos realizados na data do registro.</p>
    <h3 className="font-semibold">Recebimentos</h3>{!recebimentosHistorico.length&&<p>Nenhum recebimento registrado.</p>}{recebimentosHistorico.map(p=><div key={p.id} className="border-t pt-2 text-sm"><div className="flex flex-wrap justify-between gap-2"><span>{p.orcamentos?.clientes?.nome??"Avulso"} · {p.orcamentos?.destino??""} · {dataBR(p.data)} · {String(p.forma).toUpperCase()}</span><b className={p.status==="estornado"?"line-through text-muted-foreground":""}>{brl(p.valor)}</b></div><p className="text-xs text-muted-foreground">Administrador (ID): {p.confirmado_por??"Não informado"} · Confirmação: {p.confirmado_em?new Date(p.confirmado_em).toLocaleString("pt-BR",{timeZone:"America/Fortaleza"}):"Não informada"}</p><ComprovantesEstorno origem="recebimento" id={p.id} valor={Number(p.valor)} estorno={acharEstorno("recebimento",p.id)} podeEstornar={p.status==="pago"&&Number(p.valor)>0}/></div>)}
    <h3 className="font-semibold">Saídas e ajustes</h3>{!historico.data?.length&&<p>Nenhuma saída registrada.</p>}{[...(historico.data??[])].sort((a,b)=>b.registrado_em.localeCompare(a.registrado_em)).map(h=><div key={h.id} className="border-t pt-2 text-sm"><div className="flex flex-wrap justify-between gap-2"><b>{h.descricao}</b><b>{brl(h.valor)}</b></div><p>{h.origem==="manutencao"?"Manutenção":"Viagem"} · {h.estorno_de?"Estorno de pagamento":h.tipo==="saldo_anterior"?"Saldo anterior — data original desconhecida":h.tipo==="ajuste"?"Ajuste / valor informado":"Pagamento"} · {h.forma??"Forma não informada"}</p><p className="text-xs text-muted-foreground">Registro: {new Date(h.registrado_em).toLocaleString("pt-BR",{timeZone:"America/Fortaleza"})} · Administrador (ID): {h.registrado_por??"Não informado"}</p>{h.valor>0&&<ComprovantesEstorno origem="despesa" id={h.id} valor={h.valor} estorno={acharEstorno("despesa",h.id)} podeEstornar={h.tipo==="pagamento"}/>}</div>)}</section>}
    </>}
  </div>;
}
function ContaPagar({m}:{m:Row}){
  const [forma,setForma]=useState("pix"); const [valor,setValor]=useState(""); const [busy,setBusy]=useState(false); const qc=useQueryClient();
  const saldo=Number(m.custo)-Number(m.valor_pago);
  async function registrar(){
    const v=Number(valor.replace(",","."));
    if(!Number.isFinite(v)||v<=0||v>saldo){toast.error("Informe um valor válido até o saldo pendente.");return;}
    if(!confirm(`Confirmar pagamento de ${brl(v)}?`))return;
    setBusy(true);try{const {error}=await supabase.rpc("pagar_com_historico",{_origem:"manutencao",_id:m.id,_valor:v,_forma:forma});if(error)throw error;setValor("");toast.success("Pagamento registrado");await qc.invalidateQueries();}catch(e){toast.error((e as Error).message??String(e));}finally{setBusy(false);}
  }
  return <div className="rounded-xl border bg-card p-4 space-y-2"><div className="flex flex-wrap justify-between gap-2"><b>{m.descricao} · {m.fornecedor??"Fornecedor não informado"}</b><b>{brl(saldo)}</b></div><p className="text-sm">{m.veiculos?.placa??"—"} · Total {brl(m.custo)} · Entrada {brl(m.valor_entrada)} · Pago {brl(m.valor_pago)}</p><div className="divide-y text-sm">{parcelasManutencao(m).filter(p=>p.saldo>0).map(p=><div key={p.numero} className="flex flex-wrap justify-between gap-2 py-2"><span>Parcela {p.numero}/{m.quantidade_parcelas} · {dataBR(p.vencimento)} {p.vencimento&&p.vencimento<hojeBR()?"· Vencida":""}</span><span>{brl(p.saldo)} de {brl(p.valor)}</span></div>)}</div><div className="flex flex-wrap gap-2"><Input className="flex-1 min-w-32" aria-label="Valor pago nesta operação" type="number" min="0.01" step="0.01" max={saldo} value={valor} onChange={e=>setValor(e.target.value)} placeholder="Valor pago (R$)"/><select aria-label="Forma de pagamento" className="rounded-md border bg-background px-2" value={forma} onChange={e=>setForma(e.target.value)}>{[["pix","Pix"],["dinheiro","Dinheiro"],["cartao","Cartão"],["boleto","Boleto"],["transferencia","Transferência"],["outro","Outro"]].map(([v,t])=><option key={v} value={v}>{t}</option>)}</select><Button disabled={busy||!valor} onClick={()=>void registrar()}>Registrar pagamento</Button></div><p className="text-xs text-muted-foreground">Abatimento das parcelas mais antigas primeiro. Parcelas mensais, sem juros adicionais.</p></div>;
}

function DespesaPagar({d}:{d:{id:string;categoria:string;descricao:string;valor:number;valor_pago:number;vencimento:string|null;servicos:{origem:string;destino:string}|null}}){
 const [forma,setForma]=useState("pix"); const [v,setV]=useState("");const [busy,setBusy]=useState(false);const qc=useQueryClient();const saldo=Math.round((d.valor-d.valor_pago)*100)/100;
 async function pagar(){const n=Number(v);if(busy||!Number.isFinite(n)||n<=0||n>saldo){toast.error("Valor inválido");return;}if(!confirm(`Confirmar pagamento de ${brl(n)}?`))return;setBusy(true);try{const {error}=await supabase.rpc("pagar_com_historico",{_origem:"viagem",_id:d.id,_valor:n,_forma:forma});if(error)throw error;setV("");toast.success("Pagamento registrado");await qc.invalidateQueries();}catch(e){toast.error(e&&typeof e==="object"&&"message" in e?String(e.message):String(e));}finally{setBusy(false);}}
 return <div className="rounded-xl border bg-card p-4 space-y-2"><b>{d.categoria} · {d.servicos?.origem} → {d.servicos?.destino}</b><p>{d.descricao}</p><p>Total {brl(d.valor)} · Pago {brl(d.valor_pago)} · Saldo {brl(saldo)}</p><p>Vencimento: {dataBR(d.vencimento)} {d.vencimento&&d.vencimento<hojeBR()?"· Vencido":""}</p><div className="flex gap-2"><Input aria-label="Valor do pagamento" type="number" min="0.01" step="0.01" max={saldo} value={v} onChange={e=>setV(e.target.value)}/><select aria-label="Forma de pagamento" className="rounded-md border bg-background px-2" value={forma} onChange={e=>setForma(e.target.value)}>{[["pix","Pix"],["dinheiro","Dinheiro"],["cartao","Cartão"],["boleto","Boleto"],["transferencia","Transferência"],["outro","Outro"]].map(([v,t])=><option key={v} value={v}>{t}</option>)}</select><Button disabled={busy||!v} onClick={()=>void pagar()}>Pagar</Button></div></div>;
}
