import { expect, it } from "vitest";
import { contasReceber, parcelasManutencao } from "./financeiro";
it("não inclui propostas não aceitas nem duplica viagens vinculadas",()=>{
 const r=contasReceber([{id:"a",status:"aceito",valor:3000},{id:"b",status:"rascunho",valor:4000}],[{orcamento_id:"a",status:"pago",valor:1000},{orcamento_id:"a",status:"pendente",valor:500}],[{id:"s",orcamento_id:"a",valor:3000}]);
 expect(r).toHaveLength(1);expect(r[0].saldo).toBe(2000);
});
it("entrada não é contada duas vezes e pagamentos abatem parcelas antigas",()=>{
 const p=parcelasManutencao({custo:6000,valor_entrada:1500,valor_pago:3000,quantidade_parcelas:3,primeiro_vencimento:"2027-01-31"});
 expect(p.map(x=>x.saldo)).toEqual([0,1500,1500]);expect(p[1].vencimento).toBe("2027-02-28");
});
it("preserva centavos na divisão",()=>{
 const p=parcelasManutencao({custo:100,valor_entrada:0,valor_pago:0,quantidade_parcelas:3});
 expect(p.map(x=>x.valor)).toEqual([33.34,33.33,33.33]);
});
it("registros antigos não são tratados como inadimplentes sem conciliação",()=>expect(parcelasManutencao({custo:100,valor_pago:null,quantidade_parcelas:1})).toEqual([]));
