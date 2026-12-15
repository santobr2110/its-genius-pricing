import { Link } from "react-router-dom";
import SeloSkuADefinir from "@/components/financeiro/SeloSku";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { parseComissao } from "@/lib/treinamento/calc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Calculator, DollarSign, Loader2, Percent, Receipt, Table as TableIcon, TrendingUp, Wallet } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useTaxCodes } from "@/hooks/useTaxCodes";
import { useParametrosFinanceiros } from "@/hooks/useParametrosFinanceiros";
import { taxPorProdutoFactory } from "@/lib/pricing/taxRates";
import { comissaoFromRent } from "@/lib/comissaoRentabilidade";
import SubNav from "@/pages/treinamento/financeiro/SubNav";
import { AlertasSd } from "./AlertasSd";
import { ComposicaoResultado, ResumoCards, useSdBase } from "./BlocosPreco";
import { SD_BASE, useSdState } from "./useSdState";
import { useCfgSd } from "./useSdFinanceiroCfg";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (n: number) => `${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;

// Telas idênticas às do Financeiro do Pacote de Horas/Treinamento. Alíquotas e políticas vêm só do cadastro central.
const BASE = `${SD_BASE}/financeiro`;
const ITEMS = [
  { to: BASE, label: "Resultado da Operação", icon: Receipt, end: true },
  { to: `${BASE}/impostos`, label: "Impostos & Markup", icon: Calculator },
  { to: `${BASE}/comissoes`, label: "Comissões", icon: TableIcon },
];
const useBase = useSdBase;

function Shell({ children }: { children: React.ReactNode }) {
  const { loading, r } = useBase();
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <SubNav items={ITEMS} />
      <AlertasSd r={r} />
      {loading ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Carregando…</p> : children}
    </div>
  );
}

export function SdResultado() {
  const { r, sigma } = useBase();
  return (
    <Shell>
      <ResumoCards custo={r.custoTotal} sigma={sigma} pv={r.precoVenda} />
      <ComposicaoResultado />
    </Shell>
  );
}


function ProdutoFiscal() {
  const { can } = useAuth();
  const { tax, produto, salvar, st } = useBase();
  const pode = can("page.sd.admin");
  const [v, setV] = useState(produto);
  useEffect(() => setV(produto), [produto]);
  const codigos = tax.codes.filter((c) => c.ativo !== false && c.ofertas?.includes("smart-service-desk"));
  const id = tax.codes.find((c) => c.codigo === v)?.id;
  const municipios = Array.from(new Set(tax.rates.filter((r) => r.tax_product_code_id === id).map((r) => r.municipio))).sort();
  const temNoMunicipio = municipios.includes(st.config.municipio);
  const gravar = async () => { try { await salvar({ produtoPadrao: v }); toast.success("Produto fiscal salvo"); } catch (e) { toast.error((e as Error).message); } };
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="text-base flex items-center gap-2"><TableIcon className="h-4 w-4 text-primary" /> Produto fiscal</CardTitle>
          <p className="text-xs text-muted-foreground">As alíquotas vêm do Cadastro tributário central e do município selecionado. Lista apenas produtos marcados com a oferta Smart Service Desk.</p>
        </div>
        {pode && <Button size="sm" onClick={gravar} disabled={v === produto || !v}>Salvar</Button>}
      </CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-3">
        <div className="space-y-1.5">
          <Label className="text-xs flex items-center gap-2">SKU · Smart Service Desk <SeloSkuADefinir codigo={v} /></Label>
          <Select value={v || undefined} disabled={!pode} onValueChange={setV}>
            <SelectTrigger className="h-9 font-mono text-xs [&>span]:truncate"><SelectValue placeholder={codigos.length ? "Escolha o SKU" : "Nenhum SKU marcado"} /></SelectTrigger>
            <SelectContent className="w-[min(34rem,90vw)]">
              {v && !codigos.some((x) => x.codigo === v) && <SelectItem value={v}>{v} (fora da oferta)</SelectItem>}
              {codigos.map((x) => <SelectItem key={x.id} value={x.codigo}><span className="font-mono text-xs font-semibold">{x.codigo}</span>{x.nome && x.nome !== x.codigo && <span className="ml-2 text-[11px] text-muted-foreground">{x.nome}</span>}</SelectItem>)}
            </SelectContent>
          </Select>
          {!codigos.length && <p className="text-[11px] text-muted-foreground">Marque um produto com "Smart Service Desk" no Cadastro tributário da Administração.</p>}
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Município (ISS)</Label>
          <Select value={st.config.municipio} onValueChange={(m) => st.setConfig({ ...st.config, municipio: m })}>
            <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
            <SelectContent>{(municipios.length ? municipios : [st.config.municipio]).map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent>
          </Select>
          {v && !temNoMunicipio && <p className="text-[11px] text-destructive">Sem alíquotas em {st.config.municipio}.</p>}
        </div>
      </CardContent>
    </Card>
  );
}

function Comp({ label, tag, desc, valor, rs, tone = "auto", children }: { label: string; tag: string; desc: React.ReactNode; valor: number; rs: number; tone?: "auto" | "edit" | "primary"; children?: React.ReactNode }) {
  const box = tone === "edit" ? "border-primary/30 bg-background" : tone === "primary" ? "border-dashed border-primary/40 bg-primary/5" : "border-dashed border-muted-foreground/30 bg-muted/30";
  return (
    <div className={`space-y-2 rounded-lg border p-3 ${box}`}>
      <div className="flex justify-between items-center gap-3">
        <div className="min-w-0">
          <Label className="text-sm font-medium">{label} <span className={`text-[10px] uppercase tracking-wider ml-1 ${tone === "edit" ? "text-primary" : "text-muted-foreground"}`}>({tag})</span></Label>
          <p className="text-[11px] text-muted-foreground leading-snug">{desc}</p>
        </div>
        {!children && <span className={`text-base font-bold tabular-nums shrink-0 ${tone === "primary" ? "text-primary" : ""}`}>{pct(valor)}</span>}
      </div>
      {children}
      <div className="flex justify-between text-[11px] text-muted-foreground"><span>Valor estimado sobre PV</span><span className="font-semibold text-foreground tabular-nums">{brl(rs)}</span></div>
    </div>
  );
}

export function SdImpostos() {
  const { st, r, b, sigma } = useBase();
  const { can } = useAuth();
  const podeEditar = can("page.sd.quote") || can("page.sd.admin");
  const { config, setConfig } = st;
  const pv = r.precoVenda;
  const valores = { rentabilidadePerc: config.rentabilidadePerc, encFinancPerc: config.encFinancPerc, descontoTotalPerc: config.descontoTotalPerc };
  const edit = (k: keyof typeof valores, max: number) => {
    const set = (v: number) => setConfig({ ...config, [k]: v });
    return (
      <>
        <div className="flex justify-end items-center gap-2 -mt-9">
          <Input type="number" step={0.01} disabled={!podeEditar} value={valores[k]} onChange={(e) => set(Number(e.target.value) || 0)} className="h-8 w-20 text-right" />
          <span className="text-sm font-semibold w-4">%</span>
        </div>
        <Slider disabled={!podeEditar} value={[valores[k]]} onValueChange={([v]) => set(v)} min={0} max={max} step={0.01} />
      </>
    );
  };
  return (
    <Shell>
      <ProdutoFiscal />
      <ResumoCards custo={r.custoTotal} sigma={sigma} pv={pv} />
      {sigma >= 100 && <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">A soma dos percentuais é {pct(sigma)} (≥ 100%). Reduza algum componente para tornar o preço calculável.</div>}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2"><DollarSign className="h-4 w-4 text-primary" /> Componentes do Markup Divisor</CardTitle>
          <p className="text-xs text-muted-foreground">Defina encargos, rentabilidade e desconto. A comissão segue a tabela de <Link to={`${BASE}/comissoes`} className="text-primary hover:underline">Comissões</Link>.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <Comp label="PIS" tag="automático" desc="Imposto federal sobre receita bruta. Definido pelo código de produto." valor={b.pisPerc} rs={pv * b.pisPerc / 100} />
          <Comp label="COFINS" tag="automático" desc="Contribuição federal sobre receita bruta. Definido pelo código de produto." valor={b.cofinsPerc} rs={pv * b.cofinsPerc / 100} />
          <Comp label="ISS" tag="automático" desc="Imposto municipal sobre serviços. Definido pelo município selecionado." valor={b.issPerc} rs={pv * b.issPerc / 100} />
          <Comp label="IRPJ / CSLL" tag="central" desc="Percentual sobre a venda. Cadastro na Administração." valor={b.irpjCsllPerc} rs={pv * b.irpjCsllPerc / 100} />
          <Comp label="Encargos Financeiros" tag="editável" tone="edit" desc="Custos financeiros do contrato (prazos, antecipações, garantias)." valor={b.encFinancPerc} rs={pv * b.encFinancPerc / 100}>{edit("encFinancPerc", 15)}</Comp>
          <Comp label="Rentabilidade" tag="editável" tone="edit" desc="Lucro pretendido sobre o preço de venda. Determina a comissão pela tabela de faixas." valor={b.lucroPerc} rs={pv * b.lucroPerc / 100}>{edit("rentabilidadePerc", 60)}</Comp>
          <Comp label="Desconto total" tag="editável" tone="edit" desc="Aplicado sobre todos os itens da cotação." valor={valores.descontoTotalPerc} rs={-pv * valores.descontoTotalPerc / 100}>{edit("descontoTotalPerc", 50)}</Comp>
          <Comp label="Comissão" tag="automática" tone="primary" desc={<>Definida pela faixa de rentabilidade em <Link to={`${BASE}/comissoes`} className="text-primary hover:underline">Comissões</Link>.</>} valor={b.comissaoPerc} rs={pv * b.comissaoPerc / 100} />
        </CardContent>
      </Card>
    </Shell>
  );
}

function ComissaoModoCard() {
  const { cfg, salvar, comissaoFixaPerc: salvo } = useBase();
  const { can } = useAuth();
  const podeEditar = can("page.sd.admin");
  const [fixaAtiva, setFixaAtiva] = useState(salvo != null);
  const [valor, setValor] = useState(salvo != null ? String(salvo).replace(".", ",") : "");
  const [salvando, setSalvando] = useState(false);
  useEffect(() => { setFixaAtiva(salvo != null); setValor(salvo != null ? String(salvo).replace(".", ",") : ""); }, [salvo, cfg.comissaoRegra]);
  const gravar = async () => {
    const v = fixaAtiva ? valor.trim() : "";
    if (fixaAtiva && parseComissao(v) == null) return toast.error("Informe um percentual válido para a comissão fixa.");
    setSalvando(true);
    try { await salvar({ comissaoRegra: v }); toast.success("Regra de comissão salva"); } catch (e) { toast.error((e as Error).message); } finally { setSalvando(false); }
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2"><Percent className="h-4 w-4 text-primary" /> Regra de comissão</CardTitle>
        <p className="text-xs text-muted-foreground">Escolha entre a Escala Selbetti (tabela por rentabilidade abaixo) ou uma comissão fixa aplicada em todas as cotações de Smart Service Desk.</p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-3">
          <Switch id="comissao-fixa" checked={fixaAtiva} disabled={!podeEditar} onCheckedChange={setFixaAtiva} />
          <Label htmlFor="comissao-fixa" className="text-sm">{fixaAtiva ? "Comissão fixa" : "Escala Selbetti (padrão)"}</Label>
        </div>
        {fixaAtiva && (
          <div className="flex items-center gap-2 max-w-xs">
            <Input value={valor} disabled={!podeEditar} placeholder="Ex.: 5" onChange={(e) => setValor(e.target.value)} className="h-9 text-right" />
            <span className="text-xs text-muted-foreground">%</span>
          </div>
        )}
        {podeEditar && <div className="flex justify-end"><Button size="sm" onClick={gravar} disabled={salvando}>{salvando && <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />}Salvar</Button></div>}
      </CardContent>
    </Card>
  );
}

export function SdComissoes() {
  const { central, st, comissaoFixaPerc: fixa } = useBase();
  const tiers = central.comissaoTiers; const rent = st.config.rentabilidadePerc;
  const atual = comissaoFromRent(rent, tiers);
  return (
    <Shell>
      <ComissaoModoCard />
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2"><TableIcon className="h-4 w-4 text-primary" /> Escala Selbetti — Comissão por Faixa de Rentabilidade</CardTitle>
          <p className="text-xs text-muted-foreground">A rentabilidade atual é <span className="font-semibold text-foreground">{pct(rent)}</span> → comissão de <span className="font-semibold text-primary">{pct(atual)}</span>.</p>
          {fixa != null && <p className="text-xs rounded border border-primary/40 bg-primary/10 px-2 py-1">Comissão fixa de <span className="font-semibold">{pct(fixa)}</span> ativa — a escala abaixo não está sendo aplicada.</p>}
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-3 gap-2 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-2">
            <span>Rent. mínima (%)</span><span>Rent. máxima (%)</span><span>Comissão (%)</span>
          </div>
          {tiers.map((t, i) => {
            const ativa = rent >= t.minRent && (t.maxRent == null || rent < t.maxRent);
            return (
              <div key={i} className={`grid grid-cols-3 gap-2 items-center rounded-md ${ativa ? "ring-1 ring-primary bg-primary/5" : ""}`}>
                <Input disabled value={t.minRent} className="h-8 text-right" />
                <Input disabled value={t.maxRent == null ? "—" : t.maxRent} className="h-8 text-right" />
                <Input disabled value={t.comissao} className={`h-8 text-right ${ativa ? "font-semibold text-primary" : ""}`} />
              </div>
            );
          })}
          <p className="text-[11px] text-muted-foreground">Tabela padrão da empresa (Administração), a mesma das demais ofertas.</p>
        </CardContent>
      </Card>
    </Shell>
  );
}
