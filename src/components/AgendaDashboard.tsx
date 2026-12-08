import { OperacaoViagem } from "@/components/OperacaoViagem";
import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarDays, ChevronLeft, ChevronRight, RefreshCw, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// A agenda segue o horário de São Luís (UTC-03:00).
const zone = "America/Fortaleza";
const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" });
function dayKey(value: Date | string) {
  const parts = dayFormat.formatToParts(new Date(value));
  const part = (type: string) => parts.find(p => p.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
const calendarKey = (d: Date) => d.toISOString().slice(0, 10);
const dateLabel = (value: string | null) => value ? new Date(value).toLocaleString("pt-BR", { timeZone: zone, dateStyle: "short", timeStyle: "short" }) : "Não informado";
const timeLabel = (value: string) => new Date(value).toLocaleTimeString("pt-BR", { timeZone: zone, hour: "2-digit", minute: "2-digit" });
const statuses: Record<string, { label: string; color: string }> = {
  agendado: { label: "Agendado", color: "bg-blue-100 text-blue-900 border-blue-300" },
  confirmado: { label: "Confirmado", color: "bg-emerald-100 text-emerald-900 border-emerald-300" },
  em_andamento: { label: "Em andamento", color: "bg-amber-100 text-amber-900 border-amber-300" },
  concluido: { label: "Concluído", color: "bg-slate-200 text-slate-800 border-slate-300" },
  cancelado: { label: "Cancelado", color: "bg-red-100 text-red-900 border-red-300" },
};
const statusOf = (s: string) => statuses[s] ?? { label: s, color: "bg-muted text-foreground border-border" };
const selection = "id, inicio_real, fim_real, km_inicial, km_final, valor, origem, destino, data_ida, data_volta, status, tipo, passageiros, observacoes, clientes(nome), motoristas(nome), veiculos(modelo, placa)" as const;
async function fetchServices(start: string, end: string) {
  const query = () => supabase.from("servicos").select(selection)
    .lt("data_ida", `${end}T00:00:00-03:00`)
    .or(`data_ida.gte.${start}T00:00:00-03:00,data_volta.gte.${start}T00:00:00-03:00`)
    .order("data_ida").order("id");
  const first = await query().range(0, 199);
  if (first.error) throw first.error;
  const rows = [...(first.data ?? [])];
  let count = first.data?.length ?? 0;
  while (count === 200) {
    const next = await query().range(rows.length, rows.length + 199);
    if (next.error) throw next.error;
    count = next.data?.length ?? 0;
    rows.push(...(next.data ?? []));
  }
  return rows;
}
type Service = Awaited<ReturnType<typeof fetchServices>>[number];
function onDay(s: Service, key: string) {
  const start = dayKey(s.data_ida);
  const end = s.data_volta ? dayKey(s.data_volta) : start;
  return key >= start && key <= (end < start ? start : end);
}
function normalize(s: string) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
export function AgendaDashboard() {
  const today = dayKey(new Date());
  const [month, setMonth] = useState(() => new Date(`${today.slice(0, 7)}-01T12:00:00Z`));
  const [selected, setSelected] = useState(today);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("todos");
  const [detail, setDetail] = useState<Service | null>(null);
  const [newStatus, setNewStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const busy = useRef(false);
  const qc = useQueryClient();
  function openService(s: Service) {
    if (busy.current) return;
    setDetail(s); setNewStatus(s.status); setSaveError("");
  }
  async function saveStatus() {
    if (!detail || busy.current || newStatus === detail.status || !Object.prototype.hasOwnProperty.call(statuses, newStatus)) return;
    if (newStatus === "cancelado" && !window.confirm("Cancelar este serviço? Isso não cancela automaticamente o orçamento nem estorna pagamentos.")) return;
    if (["concluido", "cancelado"].includes(detail.status) && !window.confirm("Reabrir ou corrigir um serviço finalizado? Confira a disponibilidade e os dados antes de continuar.")) return;
    busy.current = true; setSaving(true); setSaveError("");
    try {
      const { data, error } = await supabase.from("servicos")
        .update({ status: newStatus }).eq("id", detail.id).eq("status", detail.status)
        .select(selection).maybeSingle();
      if (error) throw error;
      if (!data) {
        void qc.invalidateQueries();
        throw new Error("O serviço foi alterado por outro usuário, não existe mais ou você não possui permissão. Feche a janela e abra o serviço novamente.");
      }
      setDetail(data); setNewStatus(data.status);
      toast.success("Situação da viagem atualizada.");
      void qc.invalidateQueries();
    } catch (error) {
      setSaveError(error && typeof error === "object" && "message" in error ? String(error.message) : "Não foi possível salvar a situação. Tente novamente.");
    } finally { busy.current = false; setSaving(false); }
  }
  const year = month.getUTCFullYear(), m = month.getUTCMonth();
  const first = new Date(Date.UTC(year, m, 1, 12));
  const start = new Date(Date.UTC(year, m, 1 - first.getUTCDay(), 12));
  const cells = Array.from({ length: 42 }, (_, i) => new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + i, 12)));
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + 42, 12));
  const services = useQuery({ queryKey: ["servicos", "agenda-dashboard", calendarKey(start), calendarKey(end)], queryFn: () => fetchServices(calendarKey(start), calendarKey(end)) });
  const filtered = (services.data ?? []).filter(s => (status === "todos" || s.status === status) && normalize([s.origem, s.destino, s.clientes?.nome, s.motoristas?.nome, s.veiculos?.modelo, s.veiculos?.placa, s.tipo].join(" ")).includes(normalize(search.trim())));
  const daily = filtered.filter(s => onDay(s, selected));
  function changeMonth(delta: number) {
    const next = new Date(Date.UTC(year, m + delta, 1, 12));
    setMonth(next); setSelected(calendarKey(next));
  }
  function goToday() { setMonth(new Date(`${today.slice(0, 7)}-01T12:00:00Z`)); setSelected(today); }
  function selectDay(d: Date) { setSelected(calendarKey(d)); if (d.getUTCMonth() !== m) setMonth(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1, 12))); }
  return <section className="my-5 space-y-4 rounded-xl border bg-card p-3 sm:p-4" aria-label="Agenda de serviços">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h2 className="flex items-center gap-2 text-lg font-semibold"><CalendarDays className="size-5 text-primary" /> Agenda de serviços</h2><p className="text-xs text-muted-foreground">Dois cliques no serviço para atualizar a viagem · horário de São Luís</p></div>
      <Button asChild variant="outline" size="sm"><Link to="/agenda">Agenda e Orçamentos</Link></Button>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="icon" aria-label="Mês anterior" onClick={() => changeMonth(-1)}><ChevronLeft className="size-4" /></Button>
      <Button variant="outline" size="icon" aria-label="Próximo mês" onClick={() => changeMonth(1)}><ChevronRight className="size-4" /></Button>
      <Button variant="outline" size="sm" onClick={goToday}>Hoje</Button>
      <h3 className="flex-1 text-base font-semibold capitalize">{month.toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" })}</h3>
      <Button variant="ghost" size="icon" aria-label="Atualizar agenda" disabled={services.isFetching} onClick={() => void services.refetch()}><RefreshCw className={`size-4 ${services.isFetching ? "animate-spin" : ""}`} /></Button>
    </div>
    <div className="flex flex-wrap gap-2">
      <div className="relative min-w-[180px] flex-1"><Search className="absolute left-3 top-3 size-4 text-muted-foreground"/><Input className="pl-9" aria-label="Buscar serviços" placeholder="Buscar cliente, destino, motorista..." value={search} onChange={e => setSearch(e.target.value)} /></div>
      <select aria-label="Filtrar situação" className="h-10 rounded-md border bg-background px-2 text-sm" value={status} onChange={e => setStatus(e.target.value)}><option value="todos">Todas as situações</option>{Object.entries(statuses).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}</select>
    </div>
    <div className="flex flex-wrap gap-2 text-[11px]">{Object.entries(statuses).map(([k,v]) => <span key={k} className={`rounded border px-2 py-0.5 ${v.color}`}>{v.label}</span>)}</div>
    {services.isPending ? <p role="status" className="py-6 text-center text-sm text-muted-foreground">Carregando serviços...</p> : services.isError ? <div role="alert" className="rounded-md border p-3 text-sm text-destructive">Não foi possível carregar a agenda. {services.error.message}<Button variant="outline" size="sm" className="ml-2" onClick={() => void services.refetch()}>Tentar novamente</Button></div> : <>
      <div className="overflow-x-auto rounded-lg border" tabIndex={0} aria-label="Calendário mensal, deslize lateralmente em telas pequenas">
        <div className="min-w-[630px]">
          <div className="grid grid-cols-7 bg-muted/50 text-center text-xs font-medium">{["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map(d => <div key={d} className="p-2">{d}</div>)}</div>
          <div className="grid grid-cols-7">{cells.map(d => {
            const key = calendarKey(d), events = filtered.filter(s => onDay(s, key));
            return <div key={key} className={`min-h-[108px] min-w-0 border-t border-r p-1 ${d.getUTCMonth() !== m ? "bg-muted/30" : ""} ${key === selected ? "ring-2 ring-inset ring-primary" : ""}`}>
              <button type="button" aria-pressed={key === selected} aria-label={`Selecionar ${key}, ${events.length} serviços`} onClick={() => selectDay(d)} className="mb-1 flex w-full justify-start p-0.5 text-xs"><span className={`rounded-full px-1.5 py-0.5 ${key === today ? "bg-primary text-primary-foreground font-bold" : d.getUTCMonth() !== m ? "text-muted-foreground" : ""}`}>{d.getUTCDate()}</span></button>
              <div className="space-y-1">{events.slice(0, 2).map(s => <button type="button" key={s.id} title={`${s.origem} → ${s.destino} · ${statusOf(s.status).label}`} onClick={() => selectDay(d)} onDoubleClick={() => { selectDay(d); openService(s); }} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); selectDay(d); openService(s); } }} className={`block w-full truncate rounded border px-1 py-1 text-left text-[11px] ${statusOf(s.status).color}`}>{key === dayKey(s.data_ida) ? timeLabel(s.data_ida) : "↳"} {s.destino}</button>)}{events.length > 2 && <button type="button" className="w-full text-left text-[11px] font-medium text-primary" onClick={() => selectDay(d)}>+{events.length - 2} serviços</button>}</div>
            </div>;
          })}</div>
        </div>
      </div>
      <div className="rounded-lg border p-3"><h3 className="font-semibold">Serviços de {new Date(`${selected}T12:00:00Z`).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</h3><p className="text-xs text-muted-foreground">Toque ou clique em um serviço abaixo para atualizar sua situação.</p>
        {daily.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Nenhum serviço encontrado para esta data e filtros.</p> : <div className="mt-2 divide-y">{daily.map(s => <button type="button" key={s.id} className="flex w-full flex-wrap items-center justify-between gap-2 py-3 text-left" onClick={() => openService(s)}><span className="min-w-0"><span className="block break-words text-sm font-semibold">{s.origem} → {s.destino}</span><span className="text-xs text-muted-foreground">{keyLabel(s, selected)} · {s.clientes?.nome ?? "Sem cliente"}</span></span><span className={`rounded border px-2 py-1 text-xs ${statusOf(s.status).color}`}>{statusOf(s.status).label}</span></button>)}</div>}
      </div>
    </>}
    <Dialog open={!!detail} onOpenChange={open => { if (!open && !busy.current) setDetail(null); }}><DialogContent className="max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>Atualizar viagem</DialogTitle></DialogHeader>{detail && <div className="space-y-3 text-sm"><p className="text-base font-semibold">{detail.origem} → {detail.destino}</p><span className={`inline-block rounded border px-2 py-1 ${statusOf(detail.status).color}`}>{statusOf(detail.status).label}</span><dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 break-words"><dt>Saída</dt><dd>{dateLabel(detail.data_ida)}</dd><dt>Retorno</dt><dd>{dateLabel(detail.data_volta)}</dd><dt>Cliente</dt><dd>{detail.clientes?.nome ?? "Não informado"}</dd><dt>Motorista</dt><dd>{detail.motoristas?.nome ?? "Não atribuído"}</dd><dt>Veículo</dt><dd>{detail.veiculos ? `${detail.veiculos.modelo} · ${detail.veiculos.placa}` : "Não atribuído"}</dd><dt>Passageiros</dt><dd>{detail.passageiros}</dd><dt>Tipo</dt><dd>{detail.tipo}</dd></dl>{detail.observacoes && <p className="whitespace-pre-wrap break-words"><strong>Observações:</strong> {detail.observacoes}</p>}<section className="space-y-3 rounded-lg border p-3">
      <h3 className="font-semibold">Situação da viagem</h3>
      <label htmlFor="agenda-status" className="text-xs text-muted-foreground">Alterar situação</label>
      <select id="agenda-status" className="h-10 w-full rounded-md border bg-background px-2" value={newStatus} disabled={saving} onChange={e => { setNewStatus(e.target.value); setSaveError(""); }}>
        {!Object.prototype.hasOwnProperty.call(statuses, newStatus) && <option value={newStatus}>{statusOf(newStatus).label}</option>}
        {Object.entries(statuses).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}
      </select>
      <div className="flex flex-wrap gap-2">
        {detail.status === "agendado" && <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => setNewStatus("confirmado")}>Confirmar viagem</Button>}
        {["agendado", "confirmado"].includes(detail.status) && <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => setNewStatus("em_andamento")}>Iniciar viagem</Button>}
        {detail.status === "em_andamento" && <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => setNewStatus("concluido")}>Finalizar viagem</Button>}
        {!['concluido','cancelado'].includes(detail.status) && <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => setNewStatus("cancelado")}>Cancelar viagem</Button>}
      </div>
      {newStatus !== detail.status && <p className="text-xs text-muted-foreground">{statusOf(detail.status).label} → {statusOf(newStatus).label}. Confirme em Salvar alteração.</p>}
      {saveError && <p role="alert" className="break-words text-sm text-destructive">{saveError}</p>}
      <Button type="button" className="w-full" disabled={saving || newStatus === detail.status || !Object.prototype.hasOwnProperty.call(statuses, newStatus)} onClick={() => void saveStatus()}>{saving ? "Salvando..." : "Salvar alteração"}</Button>
      <p className="text-xs text-muted-foreground">A atualização muda a situação do serviço, sem registrar pagamentos nem alterar os horários previstos.</p>
    </section><OperacaoViagem key={detail.id} s={detail} onSaved={v=>setDetail(old=>old?{...old,...v}:old)}/><Button asChild variant="outline" className="w-full"><Link to="/agenda">Abrir Agenda e Orçamentos</Link></Button></div>}</DialogContent></Dialog>
  </section>;
}
function keyLabel(s: Service, day: string) { return day === dayKey(s.data_ida) ? `Saída ${timeLabel(s.data_ida)}` : s.data_volta && day === dayKey(s.data_volta) ? `Retorno ${timeLabel(s.data_volta)}` : "Serviço em curso no período"; }
