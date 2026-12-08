import { useMemo, useState, type ReactNode } from "react";
import { Plus, Minus, Pencil, Trash2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useList, useRemove, useSave, type Row, type TableName } from "@/lib/crud";
import { PageHeader } from "@/components/PageHeader";

export type Field = {
  name: string;
  label: string;
  type?: "text" | "number" | "date" | "datetime" | "textarea" | "select" | "ref" | "checkbox" | "tel" | "email";
  options?: { value: string; label: string }[];
  ref?: { table: TableName; label: string };
  required?: boolean;
  default?: unknown;
  min?: number;
  step?: number;
};

type Props = {
  table: TableName;
  title: string;
  subtitle?: string | undefined;
  fields: Field[];
  fieldsForRow?: (r: Row | null) => Field[];
  records?: { data: Row[]; isLoading: boolean; error: Error | null };
  createLabel?: string;
  formTitle?: (r: Row | null) => string;
  canDelete?: (r: Row) => boolean;
  select?: string;
  orderBy?: string;
  ascending?: boolean;
  filter?: (r: Row) => boolean;
  readOnly?: boolean;
  allowCreate?: boolean;
  allowDelete?: boolean;
  expandable?: boolean;
  layout?: "row" | "stacked";
  /** Overrides the default confirm-and-delete behaviour. */
  onDelete?: (r: Row) => void;
  /** Extra custom inputs rendered after the fields; receives the live form values. */
  renderExtra?: (values: Row, editing: Row | null) => ReactNode;
  /** Names of extra inputs (from renderExtra) to include when saving. */
  extraFields?: string[];
  onSave?: (values: Row, editing: Row | null) => Promise<void>;
  renderItem: (r: Row) => { title: ReactNode; summary?: ReactNode; subtitle?: ReactNode; badge?: string | undefined; right?: ReactNode };
};

const toLocalInput = (v?: string) => {
  if (!v) return "";
  const d = new Date(v);
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
};

export function statusVariant(s?: string): "default" | "secondary" | "destructive" | "outline" {
  if (!s) return "outline";
  if (["concluido", "pago", "aprovado", "disponivel", "realizada"].includes(s)) return "default";
  if (["cancelado", "recusado", "atrasado", "manutencao"].includes(s)) return "destructive";
  return "secondary";
}

export function EntityPage(p: Props) {
  const source = useList(p.table, p.select ?? "*", p.orderBy, p.ascending);
  const list = p.records ?? source;
  const save = useSave(p.table);
  const remove = useRemove(p.table);
  const [editing, setEditing] = useState<Row | null>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [vals, setVals] = useState<Row>({});
  const [customSaving, setCustomSaving] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const fields = p.fieldsForRow?.(editing) ?? p.fields;

  const rows = useMemo(() => {
    let r = list.data ?? [];
    if (p.filter) r = r.filter(p.filter);
    if (q) r = r.filter((x) => JSON.stringify(x).toLowerCase().includes(q.toLowerCase()));
    return r;
  }, [list.data, p.filter, q]);

  const openForm = (r: Row | null) => {
    setEditing(r);
    setVals(r ?? Object.fromEntries((p.fieldsForRow?.(r) ?? p.fields).map((f) => [f.name, f.default ?? null])));
    setOpen(true);
  };

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const values: Record<string, unknown> = {};
    for (const f of fields) {
      const raw = fd.get(f.name);
      if (f.type === "checkbox") values[f.name] = raw === "on";
      else if (raw === null || raw === "") values[f.name] = null;
      else if (f.type === "number") values[f.name] = Number(raw);
      else if (f.type === "datetime") values[f.name] = new Date(String(raw)).toISOString();
      else values[f.name] = raw;
    }
    for (const n of p.extraFields ?? []) { const raw = fd.get(n); values[n] = raw === null || raw === "" ? null : raw; }
    if (editing) values["id"] = editing.id;
    if (p.onSave) {
      setCustomSaving(true);
      try { await p.onSave(values, editing); setOpen(false); }
      catch { /* The custom save handler presents its actionable error. */ }
      finally { setCustomSaving(false); }
      return;
    }
    save.mutate(values as Partial<Row>, { onSuccess: () => setOpen(false) });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={p.title}
        subtitle={p.subtitle}
        action={!p.readOnly && p.allowCreate !== false && (
          <Button onClick={() => openForm(null)} size="sm"><Plus className="size-4" /> {p.createLabel ?? "Novo"}</Button>
        )}
      />
      <div className="relative">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Buscar..." className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {list.isLoading && <p className="text-sm text-muted-foreground">Carregando...</p>}
      {list.error && <p className="text-sm text-destructive">{(list.error as Error).message}</p>}
      {!list.isLoading && rows.length === 0 && (
        <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          Nenhum registro ainda.
        </div>
      )}

      <ul className="space-y-2">
        {rows.map((r) => {
          const it = p.renderItem(r);
          return (
            <li key={r.id} className={p.layout === "stacked" ? "min-w-0 rounded-lg border bg-card p-4 shadow-card" : "flex flex-wrap items-center gap-3 rounded-lg border bg-card p-4 shadow-card"}>
              <div className={p.layout === "stacked" ? "flex min-w-0 flex-wrap items-start gap-3" : "contents"}>
              <div className={p.layout === "stacked" ? "min-w-0 basis-full sm:basis-0 sm:flex-1" : "min-w-0 flex-1"}>
                <div className={p.layout === "stacked" ? "flex min-w-0 flex-col items-start gap-2" : "flex flex-wrap items-center gap-2"}>
                  <span className={p.layout === "stacked" ? "max-w-full break-words font-semibold" : "truncate font-semibold"}>{it.title}</span>
                  {it.badge && <Badge variant={statusVariant(it.badge)} className="capitalize">{it.badge}</Badge>}
                </div>
                {p.layout !== "stacked" && it.subtitle && <div className="mt-0.5 text-sm text-muted-foreground">{it.subtitle}</div>}
                {it.summary && <div className="mt-1 break-words text-sm text-muted-foreground">{it.summary}</div>}
              </div>
              {it.right && <div className="text-right text-sm font-semibold">{it.right}</div>}
              {!p.readOnly && (
                <div className="flex shrink-0 gap-1">
                  <Button variant="ghost" size="icon" onClick={() => openForm(r)} aria-label="Editar"><Pencil className="size-4" /></Button>
                  {p.allowDelete !== false && (!p.canDelete || p.canDelete(r)) && <Button variant="ghost" size="icon" aria-label="Excluir"
                    onClick={() => p.onDelete ? p.onDelete(r) : confirm("Excluir este registro?") && remove.mutate(r.id)}>
                    <Trash2 className="size-4 text-destructive" />
                  </Button>}
                </div>
              )}
              {p.expandable && <Button variant="outline" size="icon" aria-label={expanded.has(r.id) ? "Recolher detalhes" : "Expandir detalhes"} aria-expanded={expanded.has(r.id)} aria-controls={`detalhes-${r.id}`} title={expanded.has(r.id) ? "Recolher detalhes" : "Expandir detalhes"} onClick={() => setExpanded(current => { const next = new Set(current); if (next.has(r.id)) next.delete(r.id); else next.add(r.id); return next; })}>{expanded.has(r.id) ? <Minus className="size-4" /> : <Plus className="size-4" />}</Button>}
              </div>
              {p.layout === "stacked" && it.subtitle && (!p.expandable || expanded.has(r.id)) && <div id={`detalhes-${r.id}`} className="mt-4 min-w-0 border-t pt-4 text-sm text-muted-foreground">{it.subtitle}</div>}
            </li>
          );
        })}
      </ul>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto rounded-t-3xl">
          <SheetHeader><SheetTitle>{p.formTitle?.(editing) ?? `${editing ? "Editar" : "Novo"} — ${p.title}`}</SheetTitle></SheetHeader>
           <form onSubmit={onSubmit} className="grid gap-4 px-4 pb-6 sm:grid-cols-2"
            onChange={(e) => { const fd = new FormData(e.currentTarget); const v: Row = {}; for (const f of fields) { const raw = fd.get(f.name); v[f.name] = raw === "" || raw === null ? null : f.type === "datetime" ? new Date(String(raw)).toISOString() : raw; } setVals(v); }}>
            {fields.map((f) => <FieldInput key={f.name} f={f} value={editing?.[f.name] ?? f.default} />)}
             {p.renderExtra && <div className="sm:col-span-2">{p.renderExtra(vals, editing)}</div>}
             <Button type="submit" className="w-full sm:col-span-2" disabled={save.isPending || customSaving}>
              {save.isPending || customSaving ? "Salvando..." : "Salvar"}
            </Button>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}

const selectCls = "flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm";

function FieldInput({ f, value }: { f: Field; value: unknown }) {
  const v = value == null ? "" : String(value);
  let input: ReactNode;
  switch (f.type) {
    case "textarea":
      input = <Textarea id={f.name} name={f.name} defaultValue={v} />;
      break;
    case "select":
      input = (
        <select id={f.name} name={f.name} required={f.required} defaultValue={v || f.options?.[0]?.value} className={selectCls}>
          {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
      break;
    case "ref":
      input = <RefSelect f={f} value={v} />;
      break;
    case "checkbox":
      input = <input id={f.name} type="checkbox" name={f.name} defaultChecked={value !== false} className="size-5 accent-primary" />;
      break;
    case "datetime":
      input = <Input id={f.name} type="datetime-local" name={f.name} defaultValue={toLocalInput(v)} required={f.required} />;
      break;
    default:
       input = <Input id={f.name} type={f.type ?? "text"} min={f.min} step={f.type === "number" ? f.step ?? "any" : undefined} name={f.name} defaultValue={v} required={f.required} />;
  }
  return (
    <div className="space-y-1.5">
      <Label htmlFor={f.name}>{f.label}{f.required && " *"}</Label>
      {input}
    </div>
  );
}

function RefSelect({ f, value }: { f: Field; value: string }) {
  const ref = f.ref;
  if (!ref) return null;
  return <ReferenceOptions f={f} value={value} refTable={ref.table} refLabel={ref.label} />;
}

function ReferenceOptions({ f, value, refTable, refLabel }: { f: Field; value: string; refTable: TableName; refLabel: string }) {
  const { data } = useList(refTable);
  return (
    <select id={f.name} name={f.name} required={f.required} defaultValue={value} className={selectCls} key={data?.length}>
      <option value="">— Selecionar —</option>
      {data?.map((r) => <option key={r.id} value={r.id}>{r[refLabel]}{refTable === "motoristas" ? ` · ${r.ativo && r.disponivel ? "Disponível" : "Indisponível"}` : ""}</option>)}
    </select>
  );
}
