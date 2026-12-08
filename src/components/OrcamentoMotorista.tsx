import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useList, type Row } from "@/lib/crud";
import { bloqueioMotorista, inicioOrcamento } from "@/lib/motorista";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";

export function useMotoristaUpdates() {
  const qc = useQueryClient();
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!navigator.onLine) return;
      for (const key of ["motoristas", "servicos", "orcamentos", "situacao_motorista"]) void qc.invalidateQueries({ queryKey: [key] });
    }, 10000);
    const channel = supabase.channel("motoristas-orcamentos").on("postgres_changes", { event: "*", schema: "public", table: "motoristas" }, () => void qc.invalidateQueries()).on("postgres_changes", { event: "*", schema: "public", table: "servicos" }, () => void qc.invalidateQueries()).subscribe();
    return () => { window.clearInterval(timer); void supabase.removeChannel(channel); };
  }, [qc]);
}

function useSituacao(id: string | null, inicio: string | null, fim: string | null, orcamento: string | null, servico: string | null = null) {
  return useQuery({
    queryKey: ["situacao_motorista", id, inicio, fim, orcamento, servico], enabled: Boolean(id && inicio && fim), staleTime: 0,
    queryFn: async () => {
      if (!id || !inicio || !fim) return null;
      const { data, error } = await supabase.rpc("situacao_motorista", { _motorista: id, _inicio: inicio, _fim: fim, ...orcamento ? { _orcamento: orcamento } : {}, ...servico ? { _servico: servico } : {} });
      if (error) throw error;
      return data?.[0] ?? null;
    },
  });
}

function Estado({ disponivel }: { disponivel: boolean }) {
  return <span className={`inline-flex items-center gap-2 text-sm font-medium ${disponivel ? "text-success" : "text-destructive"}`}><span className="size-2 shrink-0 rounded-full bg-current" />{disponivel ? "Disponível" : "Indisponível"}</span>;
}

export function MotoristaForm({ values, editing, agenda = false }: { values: Row; editing: Row | null; agenda?: boolean }) {
  const drivers = useList("motoristas", "*", "nome", true);
  const [selected, setSelected] = useState(String(editing?.motorista_id ?? ""));
  const driver = drivers.data?.find(d => d.id === selected);
  const inicio = agenda ? values.data_ida ?? null : inicioOrcamento(values.data_prevista, values.horario_saida);
  const fim = agenda ? values.data_volta ?? null : values.data_retorno ? new Date(values.data_retorno).toISOString() : null;
  const status = useSituacao(selected || null, inicio, fim, agenda ? editing?.orcamento_id ?? null : editing?.id ?? null, agenda ? editing?.id ?? null : null);
  const exception = !agenda && driver && !(driver.ativo && driver.disponivel) && !status.data?.autorizado;
  const [checked, setChecked] = useState(false);
  const [motivo, setMotivo] = useState("");
  const warning = selected ? status.error ? "Não foi possível verificar a agenda. Tente novamente." : bloqueioMotorista(status.data ?? undefined, inicio, fim) : null;
  return <div className="min-w-0 space-y-2">
    <Label htmlFor="orcamento-motorista">Motorista</Label>
    <select id="orcamento-motorista" name="motorista_id" value={selected} onChange={e => { setSelected(e.target.value); setChecked(false); }} className="h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm">
      <option value="">Não atribuído</option>
      {drivers.data?.map(d => <option key={d.id} value={d.id}>{d.nome} · {d.telefone || "Sem telefone"} · {d.ativo && d.disponivel ? "Disponível" : "Indisponível"}</option>)}
    </select>
    {driver && <Estado disponivel={driver.ativo && driver.disponivel} />}
    {warning && <p role="alert" className="text-sm text-destructive">{warning}</p>}
    {selected && !warning && <p className="text-sm text-muted-foreground">Sem conflito no período informado.</p>}
    {exception && <div className="space-y-2 border-t pt-3">
      <p className="text-sm">O orçamento será salvo sem este motorista. Após salvar, a autorização administrativa será registrada e o motorista atribuído somente se a agenda permitir. Nenhuma viagem será criada nesta operação.</p>
      <Label htmlFor="nova-justificativa">Justificativa (mínimo 10 caracteres)</Label>
      <Input id="nova-justificativa" name="excecao_motivo" value={motivo} onChange={e => setMotivo(e.target.value)} minLength={10} required />
      <div className="flex items-start gap-2"><Checkbox id="nova-confirmacao" checked={checked} onCheckedChange={v => setChecked(v === true)} /><Label htmlFor="nova-confirmacao">Verifiquei a situação e autorizo esta exceção.</Label></div>
      <input type="hidden" name="excecao_confirmada" value={checked ? "sim" : "nao"} />
      <input type="hidden" name="excecao_motorista" value={selected} />
    </div>}
  </div>;
}

export function OrcamentoMotorista({ o }: { o: Row }) {
  const drivers = useList("motoristas");
  const services = useList("servicos");
  const service = services.data?.find(s => s.orcamento_id === o.id);
  const id = service ? service.motorista_id : o.motorista_id;
  const driver = drivers.data?.find(d => d.id === id);
  const inicio = service?.data_ida ?? inicioOrcamento(o.data_prevista, o.horario_saida);
  const fim = service?.data_volta ?? o.data_retorno ?? null;
  const status = useSituacao(id, inicio, fim, o.id);
  const qc = useQueryClient();
  const [motivo, setMotivo] = useState("");
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const role = useQuery({ queryKey: ["driver-admin"], queryFn: async () => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return false;
    const { data, error } = await supabase.rpc("has_role", { _user_id: auth.user.id, _role: "admin" });
    if (error) throw error;
    return data;
  } });
  async function authorize() {
    setBusy(true);
    try {
      const { error } = await supabase.rpc("autorizar_motorista_indisponivel", { _orcamento: o.id, _motivo: motivo });
      if (error) throw error;
      toast.success("Substituição autorizada e registrada.");
      void qc.invalidateQueries();
    } catch (e) { toast.error(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  return <section className="mt-4 min-w-0 space-y-2 border-t pt-4">
    <h3 className="font-semibold text-foreground">Motorista</h3>
    <p className="break-words text-foreground">{id ? driver?.nome ?? "Carregando motorista…" : "Não atribuído"}</p>
    {driver && <><p>{driver.telefone || "Sem telefone"}</p><Estado disponivel={driver.ativo && driver.disponivel} /></>}
    {id && (!inicio || !fim) && <p className="text-destructive">Informe saída e retorno para verificar conflitos.</p>}
    {status.error && <p role="alert" className="text-destructive">Não foi possível verificar a agenda.</p>}
    {status.data?.conflito && <p role="alert" className="text-destructive">Conflito de horário com outro serviço.</p>}
    {status.data && !status.data.conflito && <p>Sem conflito no período informado.</p>}
    {status.data?.autorizado && <p className="text-warning-foreground">Substituição autorizada pelo administrador; a agenda será verificada novamente na confirmação.</p>}
    {!service && driver && (!driver.ativo || !driver.disponivel) && !status.data?.autorizado && role.data && <div className="space-y-2">
      <Label htmlFor={`motivo-${o.id}`}>Motivo da substituição / situação verificada</Label>
      <Input id={`motivo-${o.id}`} value={motivo} onChange={e => setMotivo(e.target.value)} />
      <div className="flex items-start gap-2"><Checkbox id={`verificado-${o.id}`} checked={checked} onCheckedChange={v => setChecked(v === true)} /><Label htmlFor={`verificado-${o.id}`}>Verifiquei a situação e autorizo esta substituição.</Label></div>
      <Button variant="outline" size="sm" disabled={busy || !checked || motivo.trim().length < 10 || !status.data || status.data.conflito} onClick={authorize}>Autorizar substituição</Button>
    </div>}
  </section>;
}

/** Admin-only exception for an unavailable driver: requires a justification, recorded by the backend. */
function AutorizarExcecao({ orcamento, motorista }: { orcamento: string; motorista: string }) {
  const qc = useQueryClient();
  const [motivo, setMotivo] = useState("");
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  async function authorize() {
    setBusy(true);
    const { error } = await supabase.rpc("autorizar_motorista_indisponivel", { _orcamento: orcamento, _motivo: motivo, _motorista: motorista });
    setBusy(false);
    if (error) return void toast.error(error.message);
    toast.success("Exceção autorizada e registrada. O motorista foi atribuído.");
    void qc.invalidateQueries();
  }
  return <div className="space-y-2 rounded-md border border-dashed p-3">
    <p className="text-sm">Somente o administrador pode autorizar um motorista indisponível. Vale para a data e os horários já salvos neste orçamento.</p>
    <Label htmlFor="motivo-excecao">Justificativa (mínimo 10 caracteres)</Label>
    <Input id="motivo-excecao" value={motivo} onChange={e => setMotivo(e.target.value)} />
    <div className="flex items-start gap-2"><Checkbox id="verificado-excecao" checked={checked} onCheckedChange={v => setChecked(v === true)} /><Label htmlFor="verificado-excecao">Verifiquei a situação e autorizo esta exceção.</Label></div>
    <Button type="button" variant="outline" size="sm" disabled={busy || !checked || motivo.trim().length < 10} onClick={authorize}>Autorizar exceção</Button>
  </div>;
}
