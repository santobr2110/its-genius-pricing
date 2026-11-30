import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
import { SMART_SERVICE_DESK_NS } from "@/lib/offerings";
import SubNav from "@/pages/treinamento/financeiro/SubNav";
import { useSdResultado } from "./useSdResultado";
import { SD_BASE, useSdState } from "./useSdState";

// Telas idênticas às do Financeiro do Pacote de Horas/Treinamento. Alíquotas e políticas vêm só do cadastro central.
const BASE = `${SD_BASE}/financeiro`;
const ITEMS = [
  { to: BASE, label: "Resultado da Operação", icon: Receipt, end: true },
  { to: `${BASE}/impostos`, label: "Impostos & Markup", icon: Calculator },
  { to: `${BASE}/comissoes`, label: "Comissões", icon: TableIcon },
];
/** Produto fiscal e regra de comissão da oferta (app_defaults; gravação por page.sd.admin). */
const CFG_KEY = `${SMART_SERVICE_DESK_NS}financeiro`;
interface CfgSd { produtoPadrao?: string; comissaoRegra?: string }
const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (n: number) => `${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;

function useCfgSd() {
  const qc = useQueryClient(); const { user } = useAuth();
  const q = useQuery({
    queryKey: [CFG_KEY],
    queryFn: async () => {
      const { data, error } = await supabase.from("app_defaults").select("value").eq("key", CFG_KEY).maybeSingle();
      if (error) throw error;
      return (data?.value ?? {}) as CfgSd;
    },
  });
  const salvar = async (patch: CfgSd) => {
    const value = { ...(q.data ?? {}), ...patch };
    const { error } = await supabase.from("app_defaults").upsert({ key: CFG_KEY, value: value as never, updated_by: user?.id ?? null }, { onConflict: "key" });
    if (error) throw error;
    await qc.invalidateQueries({ queryKey: [CFG_KEY] });
  };
  return { cfg: q.data ?? {}, loading: q.isLoading, salvar };
}

function useBase() {
  const st = useSdState();
  const r = useSdResultado();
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

function Shell({ children }: { children: React.ReactNode }) {
  const { loading } = useBase();
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <SubNav items={ITEMS} />
      {loading ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Carregando…</p> : children}
    </div>
  );
}

function ResumoCards({ custo, sigma, pv }: { custo: number; sigma: number; pv: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground font-medium flex items-center gap-1.5"><Wallet className="h-3.5 w-3.5" /> Custo Total da Operação</CardTitle></CardHeader>
        <CardContent><p className="text-2xl font-bold">{brl(custo)}</p><p className="text-[11px] text-muted-foreground mt-1">Base do markup divisor</p></CardContent></Card>
      <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground font-medium flex items-center gap-1.5"><Percent className="h-3.5 w-3.5" /> Σ Encargos sobre Venda</CardTitle></CardHeader>
        <CardContent><p className={`text-2xl font-bold ${sigma >= 100 ? "text-destructive" : ""}`}>{pct(sigma)}</p><p className="text-[11px] text-muted-foreground mt-1">Custo = {pct(100 - sigma)} do PV</p></CardContent></Card>
      <Card className="border-primary/40 bg-primary/5"><CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground font-medium flex items-center gap-1.5"><TrendingUp className="h-3.5 w-3.5" /> Preço de Venda</CardTitle></CardHeader>
        <CardContent><p className="text-2xl font-bold text-primary">{brl(pv)}</p><p className="text-[11px] text-muted-foreground mt-1">PV = Custo / (1 − Σ%/100)</p></CardContent></Card>
    </div>
  );
}

export function SdResultado() {
  const { r, st, sigma, b } = useBase();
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
    <Shell>
      <ResumoCards custo={custo} sigma={sigma} pv={pv} />
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2"><Receipt className="h-4 w-4 text-primary" /> Composição do Resultado da Operação</CardTitle>
          <p className="text-xs text-muted-foreground">Cotação {st.atual?.nome || "atual"}. Edite os componentes em <Link to={`${BASE}/impostos`} className="text-primary hover:underline">Impostos &amp; Markup</Link>. O dimensionamento da operação chega na próxima fase.</p>
        </CardHeader>
        <CardContent className="space-y-2">
          {L("Valor de VENDA", pv, 100, true)}
          <Separator className="my-2" />
          {L("(−) Impostos (PIS + COFINS + ISS)", -impostos, p(impostos))}
          {L("(−) Comissão", -comissao, p(comissao))}
          {r.blocos.map((bl) => <div key={bl.id}>{L(`(−) ${bl.label}`, -bl.custo, p(bl.custo))}</div>)}
          {L("(−) Custo da operação", -custo, p(custo))}
          {enc > 0 && L("(−) Encargos financeiros", -enc, p(enc))}
          <Separator className="my-2" />
          {L("Lucro antes do IR", lucroAntesIR, p(lucroAntesIR), true)}
          {L("(−) IR / CSLL", -ir, p(ir))}
          <Separator className="my-2" />
          {L("Rentabilidade", lucro, r.margem, true)}
        </CardContent>
      </Card>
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
          <Label className="text-xs">SKU · Smart Service Desk</Label>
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
