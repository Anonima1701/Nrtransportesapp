import { useState } from "react";
import { CalendarDays, CheckCircle2, XCircle, FileCheck, FileClock, Wallet, Clock, Wrench, Bus, Users, ArrowUpRight } from "lucide-react";
import { brl, dataBR, useList, type Row } from "@/lib/crud";
import { calcularIndicadores } from "@/lib/indicadores";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Link } from "@tanstack/react-router";

type Detalhe = { titulo: string; rows: Row[]; tipo: "viagem" | "orcamento" | "pagamento" | "manutencao" | "saldo" };

export function PainelOperacional({ relatorio = false }: { relatorio?: boolean }) {
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [detalhe, setDetalhe] = useState<Detalhe | null>(null);
  const s = useList("servicos", "*, clientes(nome), motoristas(nome), veiculos(modelo, placa)");
  const o = useList("orcamentos", "*, clientes(nome)");
  const p = useList("pagamentos");
  const m = useList("manutencoes", "*, veiculos(placa)");
  const motoristas = useList("motoristas");
  const veiculos = useList("veiculos");
  const queries = [s, o, p, m, motoristas, veiculos];
  const loading = queries.some(q => q.isLoading);
  const error = queries.find(q => q.error)?.error;
  const invalido = Boolean(inicio && fim && inicio > fim);
  const r = calcularIndicadores(s.data ?? [], o.data ?? [], p.data ?? [], m.data ?? [], inicio, fim);
  const cards = [
    { titulo: "Total de viagens", valor: r.viagens.length, icon: CalendarDays, rows: r.viagens, tipo: "viagem" as const },
    { titulo: "Viagens agendadas", valor: r.agendadas.length, icon: Clock, rows: r.agendadas, tipo: "viagem" as const },
    { titulo: "Viagens concluídas", valor: r.concluidas.length, icon: CheckCircle2, rows: r.concluidas, tipo: "viagem" as const },
    { titulo: "Viagens canceladas", valor: r.canceladas.length, icon: XCircle, rows: r.canceladas, tipo: "viagem" as const },
    { titulo: "Orçamentos aprovados", valor: r.aprovados.length, icon: FileCheck, rows: r.aprovados, tipo: "orcamento" as const },
    { titulo: "Orçamentos pendentes", valor: r.pendentes.length, icon: FileClock, rows: r.pendentes, tipo: "orcamento" as const },
    { titulo: "Total recebido", valor: brl(r.totalRecebido), icon: Wallet, rows: r.recebimentos, tipo: "pagamento" as const },
    { titulo: "Valores pendentes", valor: brl(r.totalPendente), icon: Clock, rows: r.saldos, tipo: "saldo" as const },
    { titulo: "Custos de manutenção", valor: brl(r.custoManutencao), icon: Wrench, rows: r.manutencao, tipo: "manutencao" as const },
  ];
  const desempenho = (id: string, campo: string) => r.viagens.filter(v => v[campo] === id);
  return <div className="space-y-6">
    <PageHeader title="Dashboard" subtitle="NR Transportes · Visão operacional" />
    <div className="flex flex-wrap items-end gap-3 border-y py-4">
      <div className="min-w-0 flex-1 space-y-1 sm:flex-none"><Label htmlFor="periodo-inicio">De</Label><Input id="periodo-inicio" type="date" value={inicio} onChange={e => setInicio(e.target.value)} /></div>
      <div className="min-w-0 flex-1 space-y-1 sm:flex-none"><Label htmlFor="periodo-fim">Até</Label><Input id="periodo-fim" type="date" value={fim} onChange={e => setFim(e.target.value)} /></div>
      <Button variant="outline" onClick={() => { setInicio(""); setFim(""); }}>Todo o período</Button>
    </div>
    {invalido && <p role="alert" className="text-destructive">A data final deve ser igual ou posterior à inicial.</p>}
    {error && <p role="alert" className="text-destructive">Não foi possível carregar os indicadores. {error.message}</p>}
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {cards.map(c => <Button key={c.titulo} variant="outline" className="h-auto min-w-0 flex-col items-start gap-2 whitespace-normal rounded-lg bg-card p-4 text-left shadow-card" disabled={loading || Boolean(error) || invalido} onClick={() => setDetalhe(c)}><div className="flex w-full justify-between"><c.icon className="size-5 text-primary" /><ArrowUpRight className="size-4 text-muted-foreground" /></div><span className="max-w-full break-words text-xl font-bold tabular-nums">{loading || error || invalido ? "—" : c.valor}</span><span className="text-xs text-muted-foreground">{c.titulo}</span></Button>)}
    </div>
    <section className="border-y py-5"><h2 className="mb-4 font-semibold">Situação das viagens</h2><div className="grid grid-cols-3 gap-4">{[["Agendadas", r.agendadas.length], ["Concluídas", r.concluidas.length], ["Canceladas", r.canceladas.length]].map(([label, count]) => <div key={label}><label className="text-xs text-muted-foreground">{label}</label><meter aria-label={String(label)} className="mt-2 h-3 w-full accent-primary" min={0} max={Math.max(1, r.viagens.length)} value={Number(count)} /><p className="mt-1 font-semibold">{loading || error ? "—" : count}</p></div>)}</div></section>
    <div className="grid gap-6 lg:grid-cols-2">{[{ titulo: "Desempenho dos veículos", icon: Bus, data: veiculos.data ?? [], campo: "veiculo_id", nome: (x: Row) => `${x.modelo} · ${x.placa}` }, { titulo: "Desempenho dos motoristas", icon: Users, data: motoristas.data ?? [], campo: "motorista_id", nome: (x: Row) => x.nome }].map(group => <section key={group.titulo} className="min-w-0"><h2 className="mb-3 flex items-center gap-2 font-semibold"><group.icon className="size-4 text-primary" />{group.titulo}</h2><div className="divide-y">{group.data.length === 0 && <p className="py-4 text-sm text-muted-foreground">Nenhum registro encontrado.</p>}{group.data.map(x => { const rows = desempenho(x.id, group.campo); const concluidas = rows.filter(v => v.status === "concluido"); return <Button key={x.id} variant="ghost" className="h-auto w-full min-w-0 justify-between gap-3 whitespace-normal rounded-none px-0 py-3 text-left" onClick={() => setDetalhe({ titulo: group.nome(x), rows, tipo: "viagem" })}><span className="min-w-0 break-words">{group.nome(x)}<span className="mt-1 block text-xs text-muted-foreground">{rows.length} viagens · {concluidas.length} concluídas{x.disponivel !== undefined ? ` · ${x.ativo && x.disponivel ? "Disponível" : "Indisponível"}` : ""}</span></span><span className="shrink-0 text-sm font-semibold">{brl(concluidas.reduce((n, v) => n + Number(v.valor), 0))}</span></Button>; })}</div></section>)}</div>
    <Dialog open={Boolean(detalhe)} onOpenChange={open => !open && setDetalhe(null)}><DialogContent className="max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>{detalhe?.titulo}</DialogTitle></DialogHeader><ul className="divide-y">{detalhe?.rows.length === 0 && <li className="py-4 text-sm text-muted-foreground">Nenhum registro neste período.</li>}{detalhe?.rows.map(x => <li key={x.id} className="space-y-1 py-3 text-sm"><p className="break-words font-semibold">{x.destino ?? x.descricao ?? `Recebimento · ${String(x.forma).toUpperCase()}`}</p><p className="text-muted-foreground">{x.clientes?.nome ?? x.veiculos?.placa ?? ""} · {dataBR(x.data_ida ?? x.data_prevista ?? x.data ?? x.created_at)} · {x.status}</p><p className="font-medium">{brl(x.saldo ?? x.custo ?? x.valor)}</p></li>)}</ul><Button asChild variant="outline"><Link to={detalhe?.tipo === "pagamento" ? "/financeiro" : detalhe?.tipo === "manutencao" ? "/manutencao" : detalhe?.tipo === "orcamento" || detalhe?.tipo === "saldo" ? "/orcamentos" : "/historico"}>Consultar registros</Link></Button></DialogContent></Dialog>
  </div>;
}