import { useMemo, useState } from "react";
import { toast } from "sonner";
import { FileDown, Printer } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { usePricingApproval } from "@/hooks/usePricingApproval";
import { usePhCotacoes } from "@/hooks/usePhCotacoes";
import { podeEmitirPh } from "@/lib/pacoteHoras/carrinho";
import { A_CONFIRMAR, dataExtenso, montarModeloPropostaPh, type ModeloPropostaPh } from "@/lib/pacoteHoras/proposta";
import { gerarPropostaPhDocx } from "@/lib/pacoteHoras/propostaDocx";
import { usePhResultado } from "./usePhResultado";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const T = ({ t }: { t: string }) => <>{t.split("\n").map((l, i) => <p key={i} className={l.includes(A_CONFIRMAR) ? "bg-yellow-200/60 dark:bg-yellow-500/30" : ""}>{l}</p>)}</>;

export function PropostaPhDoc({ m }: { m: ModeloPropostaPh }) {
  return (
    <div id="proposta-ph" className="bg-card text-card-foreground rounded-lg border p-8 space-y-4 text-sm">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">Proposta {m.codigo} · {m.cidade}, {dataExtenso(m.data)}</p>
      <h2 className="text-xl font-bold text-primary">{m.titulo}</h2><p>Cliente: <b>{m.cliente}</b></p>
      <section><h3 className="font-semibold text-primary">Descrição</h3><T t={m.descricao} /></section>
      {m.modalidade === "pacote" ? (
        <table className="w-full text-xs border"><thead className="bg-muted"><tr><th className="p-1 text-left">Nível</th><th className="p-1 text-left">Tecnologias cobertas</th><th className="p-1 text-right">Horas</th><th className="p-1 text-right">Valor</th></tr></thead>
          <tbody>{m.pacotes.map((p, i) => <tr key={i} className="border-t"><td className="p-1">{p.nivel}</td><td className="p-1">{p.tecnologias.join(", ") || "—"}</td><td className="p-1 text-right">{p.horas}</td><td className="p-1 text-right">{brl(p.total)}</td></tr>)}
            <tr className="border-t font-semibold"><td className="p-1">Total</td><td /><td className="p-1 text-right">{m.horasTotal}</td><td className="p-1 text-right">{brl(m.total)}</td></tr></tbody></table>
      ) : (
        <>{m.fases.map((f) => (
          <section key={f.fase}><h3 className="font-semibold">{f.fase} <span className="text-muted-foreground font-normal">({f.horas} h)</span></h3>
            <ul className="list-disc pl-5">{f.atividades.map((a, i) => <li key={i}>{a.atividade || "—"} · {a.tecnologia} · {a.horas} h</li>)}</ul></section>
        ))}<p className="font-semibold">Total de horas: {m.horasTotal} · Investimento: {brl(m.total)}</p></>
      )}
      {m.modalidade === "pacote" && <p>Validade das horas: <span className={m.validadeHoras === A_CONFIRMAR ? "bg-yellow-200/60" : ""}>{m.validadeHoras}</span></p>}
      <section><h3 className="font-semibold text-primary">Fora do escopo</h3><T t={m.foraEscopo} /></section>
      <p className="text-xs text-muted-foreground">Valores com impostos inclusos{m.tributos ? ` (ISS ${m.tributos.issPerc}% · PIS ${m.tributos.pisPerc}% · COFINS ${m.tributos.cofinsPerc}%)` : ""}. Proposta válida por {m.validadeDias} dias.</p>
    </div>
  );
}

export default function PhProposta() {
  const { can, user } = useAuth();
  const R = usePhResultado(); const cot = usePhCotacoes();
  const { res, st, params, cad, congeladoIntacto } = R;
  const [gerando, setGerando] = useState(false);
  const approval = usePricingApproval({ offering: "pacote-horas", targetType: "pricing_preset", targetId: st.atual.id, rentPct: res.rentabilidadePerc });
  const textos = useMemo(() => Object.fromEntries(cad.params.map((p) => [p.key, p.value])), [cad.params]);
  const modelo = useMemo(() => montarModeloPropostaPh({ carrinho: res, modalidade: st.config.modalidade, params, textos, codigo: st.atual.codigo ?? "—", cliente: st.atual.cliente }), [res, st.config.modalidade, params, textos, st.atual]);
  const bloqueio = !st.atual.id || !congeladoIntacto ? "Salve a cotação no Configurador antes de emitir a proposta."
    : !podeEmitirPh(res, approval.effectiveStatus) ? (res.abaixoPiso ? "Rentabilidade abaixo do piso: a proposta só é emitida depois da aprovação." : "Há itens com erro na cotação.")
    : !can("page.ph.proposal") ? "Você não tem permissão para emitir propostas do Pacote de Horas." : null;
  const emitir = async (formato: "docx" | "pdf") => {
    if (bloqueio || !st.atual.id) return;
    setGerando(true);
    try {
      await cot.registrarEmissao(st.atual.id, { emitidoEm: new Date().toISOString(), emitidoPor: user?.id ?? "", formato, modelo });
      if (formato === "docx") {
        const blob = await gerarPropostaPhDocx(modelo);
        const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `Proposta ${modelo.codigo}.docx`; a.click(); URL.revokeObjectURL(a.href);
      } else window.print();
      toast.success("Proposta emitida e registrada");
    } catch (e) { toast.error((e as Error).message); } finally { setGerando(false); }
  };
  return (
    <div className="space-y-4">
      <Card><CardContent className="pt-4 flex flex-wrap items-center gap-2">
        <p className="text-sm flex-1">{bloqueio ?? "Pronto para emitir. O modelo abaixo é congelado na emissão."}</p>
        <Button variant="outline" disabled={!!bloqueio || gerando} onClick={() => emitir("pdf")}><Printer className="h-4 w-4 mr-1" /> PDF</Button>
        <Button disabled={!!bloqueio || gerando} onClick={() => emitir("docx")}><FileDown className="h-4 w-4 mr-1" /> Word</Button>
      </CardContent></Card>
      <PropostaPhDoc m={modelo} />
    </div>
  );
}
