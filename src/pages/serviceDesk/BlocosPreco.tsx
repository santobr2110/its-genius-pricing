import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Percent, Receipt, TrendingUp, Wallet } from "lucide-react";
import { useTaxCodes } from "@/hooks/useTaxCodes";
import { useParametrosFinanceiros } from "@/hooks/useParametrosFinanceiros";
import { taxPorProdutoFactory } from "@/lib/pricing/taxRates";
import { comissaoFromRent } from "@/lib/comissaoRentabilidade";
import { parseComissao } from "@/lib/treinamento/calc";
import { useSdResultado } from "./useSdResultado";
import { SD_BASE, useSdState } from "./useSdState";
import { useCfgSd } from "./useSdFinanceiroCfg";

// Apresentação de preço compartilhada entre Financeiro e Configurador — uma só fonte.
const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (n: number) => `${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
const BASE = `${SD_BASE}/financeiro`;

export function useSdBase() {
  const st = useSdState();
  const r = useSdResultado(st);
  const tax = useTaxCodes();
  const central = useParametrosFinanceiros();
  const { cfg, loading, salvar } = useCfgSd();
  const produto = cfg.produtoPadrao ?? "";
  const hoje = new Date().toISOString().slice(0, 10);
  const t = produto ? taxPorProdutoFactory(st.config.municipio, hoje, tax.codes, tax.rates)(produto) : null;
  const comissaoFixaPerc = parseComissao(cfg.comissaoRegra);
  const rent = st.config.rentabilidadePerc;
  const b = {
    pisPerc: t?.pisPerc ?? 0, cofinsPerc: t?.cofinsPerc ?? 0, issPerc: t?.issPerc ?? 0,
    irpjCsllPerc: central.irpjCsllPerc, encFinancPerc: st.config.encFinancPerc,
    comissaoPerc: comissaoFixaPerc ?? comissaoFromRent(rent, central.comissaoTiers), lucroPerc: rent,
  };
  const sigma = b.pisPerc + b.cofinsPerc + b.issPerc + b.comissaoPerc + b.irpjCsllPerc + b.encFinancPerc + b.lucroPerc;
  return { st, r, tax, central, cfg, salvar, produto, comissaoFixaPerc, b, sigma, loading: loading || tax.loading || central.loading };
}


export function ResumoCards({ custo, sigma, pv, empilhado = false }: { custo: number; sigma: number; pv: number; empilhado?: boolean }) {
  return (
    <div className={empilhado ? "grid grid-cols-1 gap-3" : "grid grid-cols-1 md:grid-cols-3 gap-4"}>
      <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground font-medium flex items-center gap-1.5"><Wallet className="h-3.5 w-3.5" /> Custo Total da Operação</CardTitle></CardHeader>
        <CardContent><p className="text-2xl font-bold">{brl(custo)}</p><p className="text-[11px] text-muted-foreground mt-1">Base do markup divisor</p></CardContent></Card>
      <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground font-medium flex items-center gap-1.5"><Percent className="h-3.5 w-3.5" /> Σ Encargos sobre Venda</CardTitle></CardHeader>
        <CardContent><p className={`text-2xl font-bold ${sigma >= 100 ? "text-destructive" : ""}`}>{pct(sigma)}</p><p className="text-[11px] text-muted-foreground mt-1">Custo = {pct(100 - sigma)} do PV</p></CardContent></Card>
      <Card className="border-primary/40 bg-primary/5"><CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground font-medium flex items-center gap-1.5"><TrendingUp className="h-3.5 w-3.5" /> Preço de Venda</CardTitle></CardHeader>
        <CardContent><p className="text-2xl font-bold text-primary">{brl(pv)}</p><p className="text-[11px] text-muted-foreground mt-1">PV = Custo / (1 − Σ%/100)</p></CardContent></Card>
    </div>
  );
}


/** Card "Composição do Resultado da Operação". */
export function ComposicaoResultado() {
  const { r, st, b } = useSdBase();
  const pv = r.precoVenda; const custo = r.custoTotal;
  const p = (v: number) => (pv > 0 ? (v / pv) * 100 : 0);
  const impostos = pv * (b.pisPerc + b.cofinsPerc + b.issPerc) / 100;
  const comissao = pv * b.comissaoPerc / 100;
  const enc = pv * b.encFinancPerc / 100;
  const lucroAntesIR = pv - impostos - comissao - custo - enc;
  const ir = pv * b.irpjCsllPerc / 100;
  const lucro = lucroAntesIR - ir;
  const L = (label: string, v: number, perc: number, bold = false) => (
    <div className={`flex items-center justify-between text-sm ${bold ? "font-semibold" : ""}`}>
      <span className="truncate">{label}</span>
      <span className="flex items-baseline gap-3 tabular-nums"><span className="w-16 text-right text-xs text-muted-foreground">{pct(perc)}</span><span className="w-32 text-right">{brl(v)}</span></span>
    </div>
  );
  return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2"><Receipt className="h-4 w-4 text-primary" /> Composição do Resultado da Operação</CardTitle>
          <p className="text-xs text-muted-foreground">Cotação {st.atual?.nome || "atual"}. Edite os componentes em <Link to={`${BASE}/impostos`} className="text-primary hover:underline">Impostos &amp; Markup</Link>. Dimensionamento em <Link to={SD_BASE} className="text-primary hover:underline">Configurador</Link> e <Link to={`${SD_BASE}/sites`} className="text-primary hover:underline">Sites</Link>.</p>
        </CardHeader>
        <CardContent className="space-y-2">
          {L("Valor de VENDA", pv, 100, true)}
          <Separator className="my-2" />
          {L("(−) Impostos (PIS + COFINS + ISS)", -impostos, p(impostos))}
          {L("(−) Comissão", -comissao, p(comissao))}
          {r.blocos.map((bl) => <div key={bl.id}>{L(`(−) ${bl.label}`, -bl.custo, p(bl.custo))}</div>)}
          {!r.blocos.length && L("(−) Custo da operação", -custo, p(custo))}
          {enc > 0 && L("(−) Encargos financeiros", -enc, p(enc))}
          <Separator className="my-2" />
          {L("Lucro antes do IR", lucroAntesIR, p(lucroAntesIR), true)}
          {L("(−) IR / CSLL", -ir, p(ir))}
          <Separator className="my-2" />
          {L("Rentabilidade", lucro, r.margem, true)}
        </CardContent>
      </Card>
  );
}
