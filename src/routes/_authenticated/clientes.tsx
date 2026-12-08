import { createFileRoute } from "@tanstack/react-router";
import { tipoCliente, formaCobranca } from "@/lib/options";
import { EntityPage } from "@/components/EntityPage";

export const Route = createFileRoute("/_authenticated/clientes")({
  head: () => ({ meta: [{ title: "Clientes e agências — NR Transportes" }, { name: "description", content: "Cadastro de clientes e agências de turismo da NR Transportes." }, { property: "og:title", content: "Clientes e agências — NR Transportes" }, { property: "og:description", content: "Cadastro de clientes e agências de turismo da NR Transportes." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

function Page() {
  return (
    <EntityPage table="clientes" title="Clientes e agências" orderBy="nome" ascending
      fields={[
        { name: "nome", label: "Nome / razão social", required: true },
        { name: "tipo_cliente", label: "Tipo de cliente", type: "select", options: tipoCliente, default: "pessoa", required: true },
        { name: "documento", label: "CPF / CNPJ" },
        { name: "responsavel", label: "Responsável pelo contato" },
        { name: "email", label: "E-mail", type: "email" },
        { name: "cidade", label: "Cidade" },
        { name: "condicao_pagamento", label: "Condição habitual", type: "select", options: formaCobranca, default: "entrada_50", required: true },
        { name: "prazo_pagamento_dias", label: "Prazo após retorno (dias)", type: "number", default: 0, min: 0, step: 1, required: true },
        { name: "telefone", label: "WhatsApp", type: "tel" },
        { name: "observacoes", label: "Observações", type: "textarea" },
      ]}
      renderItem={(r) => ({ title: r.nome, subtitle: [tipoCliente.find(t => t.value === r.tipo_cliente)?.label, formaCobranca.find(t => t.value === r.condicao_pagamento)?.label, `${r.prazo_pagamento_dias ?? 0} dias após retorno`, r.telefone, r.observacoes].filter(Boolean).join(" · ") || "—",
        right: r.telefone ? <a className="text-primary" href={`https://wa.me/55${String(r.telefone).replace(/\D/g, "")}`}>WhatsApp</a> : null })} />
  );
}
