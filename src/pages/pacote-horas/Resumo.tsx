import PrecoClienteDetalhado from "@/components/PrecoClienteDetalhado";
import { useReformaCBS } from "@/hooks/useReformaCBS";
import { calcPrecoReforma, parcelasDeLinhas, textoPrecoReforma, REFORMA_VIGENCIA } from "@/lib/pricing/reformaTributaria";
import { Fragment } from "react";
import selbettiLogo from "@/assets/selbetti-logo.png.asset.json";
import { aguardarResumoExportavel } from "@/lib/resumoExport";
import { usePhResultado } from "./usePhResultado";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
export const PH_RESUMO_ID = "ph-resumo-printable";

export async function exportarResumoPhPdf(nomeArquivo: string) {
  const el = await aguardarResumoExportavel(PH_RESUMO_ID);
  const html2canvas = (await import("html2canvas")).default;
  const { jsPDF } = await import("jspdf");
  const canvas = await html2canvas(el, { scale: 2, useCORS: true, backgroundColor: "#ffffff" });
  const img = canvas.toDataURL("image/jpeg", 0.92);
  const W = 210, H = 297, h = (canvas.height * W) / canvas.width;
  const pdf = new jsPDF({ orientation: "p", unit: "mm", format: "a4", compress: true });
  let left = h, pos = 0;
  pdf.addImage(img, "JPEG", 0, pos, W, h, undefined, "FAST");
  left -= H;
  while (left > 2) { pos = left - h; pdf.addPage(); pdf.addImage(img, "JPEG", 0, pos, W, h, undefined, "FAST"); left -= H; }
  pdf.save(nomeArquivo);
}

/** Cotação/ROI do Pacote de Horas — mesmo layout dos Resumos de Treinamento/SRE (somente preto). */
export default function PhResumo({ id = PH_RESUMO_ID }: { id?: string }) {
  const { st, res, globaisVivos: g, congeladoIntacto, loading } = usePhResultado();
  const { cbsPerc } = useReformaCBS();
  const ok = res.itens.filter((l) => !l.erros.length && l.fixos);
  if (loading || !ok.length) return null;
  const soma = (f: (l: typeof ok[number]) => number) => ok.reduce((s, l) => s + f(l), 0);
  const total = res.precoFinalTotal;
  const impostos = soma((l) => l.precoFinal * (l.fixos!.pisPerc + l.fixos!.cofinsPerc + l.fixos!.issPerc + l.fixos!.irpjCsllPerc) / 100);
  const comercial = soma((l) => l.precoFinal * l.comissaoPerc / 100);
  const retencao = soma((l) => l.precoFinal * l.fixos!.retencaoPerc / 100);
  const financeiro = soma((l) => l.precoFinal * l.fixos!.encFinancPerc / 100);
  const modoCom = g.comissaoFixaPerc != null ? "fixa" : "Escala Selbetti";
  const pacote = st.config.modalidade === "pacote";
  const Field = ({ label, value }: { label: string; value?: string | null }) => (
    <div className="flex gap-2 text-sm"><span className="font-bold whitespace-nowrap" style={{ color: "#000" }}>{label}</span><span style={{ color: "#000" }}>{value || "—"}</span></div>
  );
  const cell = "border border-slate-300 px-2 py-1.5";
  const head = "border border-slate-300 px-2 py-2 font-bold whitespace-nowrap";
  return (
    <div className="overflow-x-auto">
      <div id={id} className="bg-white rounded-md shadow-sm p-10 mx-auto" style={{ width: "210mm", color: "#000" }}>
        <div className="flex items-start justify-between mb-8">
          <img src={selbettiLogo.url} alt="Selbetti" style={{ height: 48, width: "auto" }} crossOrigin="anonymous" />
          <div className="text-3xl font-bold" style={{ color: "#000" }}>Resumo de Cotação</div>
        </div>
        <div className="grid grid-cols-2 gap-x-12 gap-y-2 mb-8">
          <Field label="Cliente:" value={st.atual.cliente} />
          <Field label="Gerente de Contas:" value={st.atual.gerenteConta} />
          <Field label="Data:" value={new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} />
          <Field label="Especialista:" value={st.atual.especialistaBU} />
          <Field label="Município de prestação:" value={st.config.municipio} />
          <Field label="Arquiteto:" value={st.atual.arquitetoBU} />
          <Field label="Nº da Oportunidade:" value={st.atual.salesforce} />
          <Field label="Nº da Cotação:" value={st.atual.codigo} />
          <Field label="Modalidade:" value={pacote ? "Pacote de horas" : "Consultoria pontual"} />
          <Field label="Valores:" value={congeladoIntacto && st.snapshot ? "congelados no salvamento" : "parâmetros atuais"} />
        </div>
        <h2 className="text-center text-xl font-bold mb-4" style={{ color: "#000" }}>Taxas e Impostos</h2>
        <div className="grid grid-cols-2 gap-x-12 gap-y-2 mb-8">
          <Field label="Investimento Total:" value={brl(total)} />
          <Field label={`Investimento a partir de ${REFORMA_VIGENCIA}:`} value={textoPrecoReforma(calcPrecoReforma(parcelasDeLinhas(ok), cbsPerc))} />
          <Field label="Tributos internos (incl. IR/CSLL):" value={brl(impostos)} />
          <Field label="Comercial:" value={brl(comercial)} />
          <Field label="Financeiro:" value={brl(financeiro)} />
          <Field label="Retenção:" value={brl(retencao)} />
          <Field label="Custo horas de execução:" value={brl(res.custoExecucao)} />
          <Field label="Custo horas de gestão:" value={brl(res.custoGp)} />
        </div>
        <PrecoClienteDetalhado parcelas={parcelasDeLinhas(ok)} className="mb-4" />
        <h2 className="text-center text-xl font-bold mb-4" style={{ color: "#000" }}>Rentabilidade</h2>
        <div className="grid grid-cols-2 mb-10">
          <div className="text-center"><div className="text-3xl font-bold">{brl(res.lucroTotal)}</div><div>Líquido</div></div>
          <div className="text-center"><div className="text-3xl font-bold">{res.rentabilidadePerc.toFixed(2).replace(".", ",")}%</div><div>Percentual</div></div>
        </div>
        <p className="text-[11px] mb-2"><strong>IR/CSLL:</strong> {pct(g.irpjCsllPerc)} · <strong>Enc. financeiro:</strong> {pct(g.encFinancPerc)}</p>
        <table className="w-full text-[10px] border-collapse">
          <thead>
            <tr style={{ backgroundColor: "#f8fafc" }}>
              <th className={head + " text-left"}>{pacote ? "Pacote" : "Fase / Atividade"}</th><th className={head + " text-left"}>Tecnologias</th>
              <th className={head + " text-right"}>Horas</th><th className={head + " text-right"}>Valor por hora</th><th className={head + " text-right"}>Valor Total</th>
            </tr>
          </thead>
          <tbody>
            {ok.map((l) => {
              const e = l.entrada, f = l.fixos!;
              const nota: [string, string][] = ([
                ["Código SKU", e.codigoProduto], ["Descritivo", e.descritivoSku ?? ""], ["Nível", e.nivelNome], ["PIS", pct(f.pisPerc)], ["COFINS", pct(f.cofinsPerc)], ["ISS", pct(f.issPerc)],
                ["Horas execução", `${e.horas.toLocaleString("pt-BR")} h × ${brl(e.custoHora)}`],
                ["Custo GP", l.custoGp ? brl(l.custoGp) : ""], ["Custo", brl(l.custoItem)], ["Rentab. definida", pct(e.rentabilidadeAlvoPerc)],
                ["Comissão", `${pct(l.comissaoPerc)} (${modoCom})`], ["Retenção", pct(f.retencaoPerc)],
                ["Desc. efetivo", l.descontoEfetivoPerc ? pct(l.descontoEfetivoPerc) : ""], ["Rentab. apurada", pct(l.rentabilidadePerc)],
              ] as [string, string][]).filter(([, v]) => v);
              return (
                <Fragment key={e.itemId}>
                  <tr>
                    <td className={cell}>{e.fase ? `${e.fase} — ${e.rotulo}` : e.rotulo}</td>
                    <td className={cell}>{e.tecnologias.join(", ") || "—"}</td>
                    <td className={cell + " text-right"}>{e.horas.toLocaleString("pt-BR")}</td>
                    <td className={cell + " text-right"}>{brl(l.precoHora)}</td>
                    <td className={cell + " text-right font-semibold"}>{brl(l.precoFinal)}</td>
                  </tr>
                  <tr>
                    <td className={cell + " text-[9px]"} colSpan={5}>
                      <PrecoClienteDetalhado parcelas={[{ preco: l.precoFinal, ...f }]} titulo="Preço do item" />
                      <div className="grid grid-cols-3 gap-x-4 gap-y-0.5">{nota.map(([k, v]) => <span key={k}><strong>{k}:</strong> {v}</span>)}</div>
                    </td>
                  </tr>
                </Fragment>
              );
            })}
            <tr><td className={cell} colSpan={4}><strong>Total</strong></td><td className={cell + " text-right font-bold"}>{brl(total)}</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
