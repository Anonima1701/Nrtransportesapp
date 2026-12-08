import { createFileRoute } from "@tanstack/react-router";
import { GestaoContasMotorista } from "@/components/GestaoContasMotorista";
import { EntityPage } from "@/components/EntityPage";

export const Route = createFileRoute("/_authenticated/motoristas")({
  head: () => ({ meta: [{ title: "Motoristas — NR Transportes" }, { name: "description", content: "Cadastro e documentação dos motoristas da NR Transportes." }, { property: "og:title", content: "Motoristas — NR Transportes" }, { property: "og:description", content: "Cadastro e documentação dos motoristas da NR Transportes." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

function Page() {
  return (
    <> <GestaoContasMotorista /> <EntityPage table="motoristas" title="Motoristas" orderBy="nome" ascending
      fields={[
        { name: "nome", label: "Nome", required: true },
        { name: "telefone", label: "Telefone", type: "tel" },
        { name: "ativo", label: "Ativo", type: "checkbox", default: true },
        { name: "disponivel", label: "Disponível para viagens", type: "checkbox", default: true },
        { name: "observacoes", label: "Observações", type: "textarea" },
      ]}
      renderItem={(r) => ({ title: r.nome, badge: r.ativo ? "ativo" : "inativo",
        subtitle: <><span className={r.disponivel ? "text-success" : "text-destructive"}>{r.disponivel ? "Disponível" : "Indisponível"}</span>{` · ${r.telefone ?? "Sem telefone"}`}{r.observacoes && <p className="mt-1 break-words">{r.observacoes}</p>}</> })} /> </>
  );
}
