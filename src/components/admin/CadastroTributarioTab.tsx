import ReformaCBSCard from "./ReformaCBSCard";
import ParametrosFinanceirosCard from "./ParametrosFinanceirosCard";
import { useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { FAMILIAS_SKU, TIPOS_OFERTA_SKU, TIPOS_SKU, ehCodigoSku, familiaDoCodigo, nomeDoDescritivo, validarNovoSku } from "@/lib/pricing/sku";
import { Plus, Trash2, Save, Package } from "lucide-react";
import { useMemo } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useTaxCodes } from "@/hooks/useTaxCodes";
import { OFERTAS_FISCAIS, substituidosPorUltimo, type OfertaFiscal, type ServiceCode, type TaxCode, type TaxRate } from "@/lib/pricing/taxRates";
import CodigosServicoSection from "./CodigosServicoSection";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";

const MUNICIPIOS = ["Joinville", "Blumenau", "Barueri"];

const COLS = "grid-cols-[130px_minmax(220px,1fr)_150px_190px_120px_150px_150px]";
const semValor = "__nenhum__";

function CodeRow({ code, rates, efetivas, servicos, refresh }: { code: TaxCode; rates: TaxRate[]; efetivas: TaxRate[]; servicos: ServiceCode[]; refresh: () => void }) {
  const [c, setC] = useState(code);
  const [open, setOpen] = useState(false);
  // Só códigos no padrão SKU aceitam descritivo e classificação (regra do banco); os antigos só recebem "substituído por".
  const sku = ehCodigoSku(c.codigo);
  const saveCode = async () => {
    const descritivo = (c.descritivo_sku ?? "").trim();
    if (sku && descritivo) {
      const erros = validarNovoSku({ codigo: c.codigo, descritivo }, []);
      if (erros.length) return toast.error(erros[0]);
    }
    // O código nunca é alterado depois de criado.
    const { error } = await supabase.from("tax_product_codes").update({
      nome: c.nome, descricao: c.descricao, lc116_item: servicos.find((x) => x.id === c.service_code_id)?.lc116_item ?? c.lc116_item, service_code_id: c.service_code_id ?? null, usa_aliquota_propria: !!c.usa_aliquota_propria, ativo: c.ativo, a_confirmar: c.a_confirmar, ofertas: c.ofertas ?? [],
      descritivo_sku: sku ? descritivo || null : null, familia: sku ? c.familia || null : null, tipo: sku ? c.tipo || null : null, tipo_oferta: sku ? c.tipo_oferta || null : null,
      conta_receita: sku ? c.conta_receita?.trim() || null : null, substituido_por: c.substituido_por?.trim() || null,
    }).eq("id", c.id);
    if (error) return toast.error(error.message);
    toast.success("Código salvo");
    refresh();
  };
  const removeCode = async () => {
    if (!confirm(`Excluir o código ${c.codigo}?`)) return;
    const { error } = await supabase.from("tax_product_codes").delete().eq("id", c.id);
    if (error) return toast.error(error.message);
    refresh();
  };
  const addRate = async () => {
    const { error } = await supabase.from("tax_product_code_rates").insert({
      tax_product_code_id: c.id, municipio: MUNICIPIOS[0], vigencia_inicio: new Date().toISOString().slice(0, 10), a_confirmar: true,
    });
    if (error) return toast.error(error.message);
    refresh();
  };
  return (
    <div className="border rounded-md p-2 space-y-2">
      <div className={`grid ${COLS} gap-2 items-center`}>
        <span className="font-mono text-xs font-semibold break-all" title="O código não pode ser alterado depois de criado">{c.codigo}</span>
        {sku
          ? <Input className="h-8 text-xs" aria-label="Descritivo SKU" maxLength={100} value={c.descritivo_sku ?? ""} onChange={(e) => setC({ ...c, descritivo_sku: e.target.value.toUpperCase() })} />
          : <span className="text-xs text-muted-foreground">—</span>}
        {sku ? (
          <Select value={c.familia || semValor} onValueChange={(v) => setC({ ...c, familia: v === semValor ? null : v })}>
            <SelectTrigger className="h-8 text-xs" aria-label="Família"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value={semValor}>—</SelectItem>{FAMILIAS_SKU.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
          </Select>
        ) : <span className="text-xs text-muted-foreground">—</span>}
        {sku ? (
          <Select value={c.tipo_oferta || semValor} onValueChange={(v) => setC({ ...c, tipo_oferta: v === semValor ? null : v })}>
            <SelectTrigger className="h-8 text-xs" aria-label="Tipo de oferta"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value={semValor}>—</SelectItem>{TIPOS_OFERTA_SKU.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
          </Select>
        ) : <span className="text-xs text-muted-foreground">—</span>}
        {sku
          ? <Input className="h-8 text-xs font-mono" aria-label="Conta de receita" value={c.conta_receita ?? ""} onChange={(e) => setC({ ...c, conta_receita: e.target.value })} />
          : <span className="text-xs text-muted-foreground">—</span>}
        <Select value={c.service_code_id ?? ""} onValueChange={(v) => setC({ ...c, service_code_id: v })}>
          <SelectTrigger className="h-8 text-xs font-mono [&>span]:truncate" aria-label="LC 116"><SelectValue placeholder="—" /></SelectTrigger>
          <SelectContent>
            {servicos.map((sc) => (
              <SelectItem key={sc.id} value={sc.id}><span className="font-mono text-xs">{sc.lc116_item}</span>{sc.descricao && <span className="text-xs text-muted-foreground ml-2">{sc.descricao}</span>}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {sku
          ? <span className="text-xs text-muted-foreground">—</span>
          : <Input className="h-8 text-xs font-mono" aria-label="Substituído por" placeholder="—" value={c.substituido_por ?? ""} onChange={(e) => setC({ ...c, substituido_por: e.target.value })} />}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Input className="h-8 text-xs w-72" aria-label="Nome" placeholder="Nome" value={c.nome} onChange={(e) => setC({ ...c, nome: e.target.value })} />
        {sku && (
          <Select value={c.tipo || semValor} onValueChange={(v) => setC({ ...c, tipo: v === semValor ? null : v })}>
            <SelectTrigger className="h-8 text-xs w-24" aria-label="Tipo"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value={semValor}>—</SelectItem>{TIPOS_SKU.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
          </Select>
        )}
        <div className="flex flex-wrap gap-1">
          {OFERTAS_FISCAIS.map((o) => {
            const on = !!c.ofertas?.includes(o.value);
            return (
              <button key={o.value} type="button" onClick={() => setC({ ...c, ofertas: on ? (c.ofertas ?? []).filter((x) => x !== o.value) : [...(c.ofertas ?? []), o.value] })}>
                <Badge variant={on ? "default" : "outline"} className="text-[10px] cursor-pointer">{o.label}</Badge>
              </button>
            );
          })}
        </div>
        <label className="flex items-center gap-1 text-[11px]"><Switch checked={c.ativo} onCheckedChange={(v) => setC({ ...c, ativo: v })} />Ativo</label>
        <label className="flex items-center gap-1 text-[11px]"><Switch checked={c.a_confirmar} onCheckedChange={(v) => setC({ ...c, a_confirmar: v })} />A confirmar</label>
        <Button size="sm" variant="outline" className="h-8 ml-auto" aria-label={`Salvar ${c.codigo}`} onClick={saveCode}><Save className="h-3.5 w-3.5" /></Button>
        <Button size="sm" variant="ghost" className="h-8 text-destructive" aria-label={`Excluir ${c.codigo}`} onClick={removeCode}><Trash2 className="h-3.5 w-3.5" /></Button>
      </div>
      <div className="flex items-center gap-2">
        {c.a_confirmar && <Badge variant="outline" className="text-[10px]">alíquotas a confirmar com Fiscal</Badge>}
        <label className="flex items-center gap-1 text-[11px]"><Switch checked={!!c.usa_aliquota_propria} onCheckedChange={(v) => setC({ ...c, usa_aliquota_propria: v })} />Alíquota própria (exceção)</label>
        <Button size="sm" variant="link" className="h-6 px-0 text-xs" onClick={() => setOpen(!open)}>
          {open ? "Ocultar" : "Ver"} alíquotas ({c.usa_aliquota_propria ? rates.length : efetivas.length})
        </Button>
      </div>
      {open && !c.usa_aliquota_propria && (
        <div className="pl-2 text-[11px] text-muted-foreground space-y-0.5">
          <p>Herdadas do código de serviço {servicos.find((x) => x.id === c.service_code_id)?.lc116_item ?? "—"} (edite em Códigos de serviço):</p>
          {efetivas.length === 0 ? <p className="text-destructive">Nenhuma alíquota — vincule um código de serviço com ISS cadastrado.</p> : efetivas.map((r) => (
            <p key={r.id} className="tabular-nums">{r.municipio}: PIS {r.pis_perc}% · COFINS {r.cofins_perc}% · ISS {r.iss_perc}%{r.a_confirmar ? " · a confirmar" : ""}</p>
          ))}
        </div>
      )}
      {open && c.usa_aliquota_propria && (
        <div className="space-y-1 pl-2">
          <div className="grid grid-cols-[120px_70px_70px_70px_120px_120px_auto_auto_auto] gap-2 text-[10px] text-muted-foreground">
            <span>Município</span><span>PIS %</span><span>COFINS %</span><span>ISS %</span><span>Vigência início</span><span>Vigência fim</span><span>A confirmar</span><span /><span />
          </div>
          {rates.map((r) => <RateRow key={r.id} rate={r} refresh={refresh} />)}
          <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" onClick={addRate}><Plus className="h-3 w-3" /> Alíquota</Button>
        </div>
      )}
    </div>
  );
}

function RateRow({ rate, refresh }: { rate: TaxRate; refresh: () => void }) {
  const [r, setR] = useState(rate);
  const num = (v: string) => parseFloat(v.replace(",", ".")) || 0;
  const save = async () => {
    const { error } = await supabase.from("tax_product_code_rates").update({
      municipio: r.municipio, pis_perc: r.pis_perc, cofins_perc: r.cofins_perc, iss_perc: r.iss_perc,
      vigencia_inicio: r.vigencia_inicio, vigencia_fim: r.vigencia_fim || null, a_confirmar: r.a_confirmar,
    }).eq("id", r.id);
    if (error) return toast.error(error.message);
    toast.success("Alíquota salva");
    refresh();
  };
  const remove = async () => {
    const { error } = await supabase.from("tax_product_code_rates").delete().eq("id", r.id);
    if (error) return toast.error(error.message);
    refresh();
  };
  return (
    <div className="grid grid-cols-[120px_70px_70px_70px_120px_120px_auto_auto_auto] gap-2 items-center">
      <Input className="h-7 text-xs" value={r.municipio} onChange={(e) => setR({ ...r, municipio: e.target.value })} />
      <Input className="h-7 text-xs" type="number" step={0.01} value={r.pis_perc} onChange={(e) => setR({ ...r, pis_perc: num(e.target.value) })} />
      <Input className="h-7 text-xs" type="number" step={0.01} value={r.cofins_perc} onChange={(e) => setR({ ...r, cofins_perc: num(e.target.value) })} />
      <Input className="h-7 text-xs" type="number" step={0.01} value={r.iss_perc} onChange={(e) => setR({ ...r, iss_perc: num(e.target.value) })} />
      <Input className="h-7 text-xs" type="date" value={r.vigencia_inicio} onChange={(e) => setR({ ...r, vigencia_inicio: e.target.value })} />
      <Input className="h-7 text-xs" type="date" value={r.vigencia_fim ?? ""} onChange={(e) => setR({ ...r, vigencia_fim: e.target.value || null })} />
      <Switch checked={r.a_confirmar} onCheckedChange={(v) => setR({ ...r, a_confirmar: v })} />
      <Button size="sm" variant="outline" className="h-7" onClick={save}><Save className="h-3 w-3" /></Button>
      <Button size="sm" variant="ghost" className="h-7 text-destructive" onClick={remove}><Trash2 className="h-3 w-3" /></Button>
    </div>
  );
}

type Filtro = "todas" | OfertaFiscal | "geral";
type FiltroFamilia = "todas" | (typeof FAMILIAS_SKU)[number] | "sem";

const NOVO_VAZIO = { codigo: "", descritivo: "", familia: "", tipo: "SERV", tipoOferta: "", conta: "", servico: "", ofertas: [] as OfertaFiscal[] };

/** Criação de um código SKU: formato, tamanho e unicidade validados antes de gravar. */
function NovoSkuDialog({ open, onOpenChange, codes, servicos, ofertaInicial, refresh }: { open: boolean; onOpenChange: (v: boolean) => void; codes: TaxCode[]; servicos: ServiceCode[]; ofertaInicial: OfertaFiscal | null; refresh: () => void }) {
  const [n, setN] = useState(NOVO_VAZIO);
  const [salvando, setSalvando] = useState(false);
  const erros = validarNovoSku({ codigo: n.codigo, descritivo: n.descritivo }, codes.map((c) => c.codigo));
  const familia = n.familia || familiaDoCodigo(n.codigo) || "";
  const ofertas = n.ofertas.length || !ofertaInicial ? n.ofertas : [ofertaInicial];
  const faltas = [!familia && "Escolha a família.", !n.tipoOferta && "Escolha o tipo de oferta.", !n.servico && "Escolha o código de serviço (LC 116)."].filter(Boolean) as string[];
  const tocado = !!(n.codigo || n.descritivo);
  const criar = async () => {
    setSalvando(true);
    const sc = servicos.find((s) => s.id === n.servico);
    const { error } = await supabase.from("tax_product_codes").insert({
      codigo: n.codigo, nome: nomeDoDescritivo(n.descritivo), descritivo_sku: n.descritivo, familia, tipo: n.tipo, tipo_oferta: n.tipoOferta,
      conta_receita: n.conta.trim() || null, service_code_id: sc?.id ?? null, lc116_item: sc?.lc116_item ?? null, usa_aliquota_propria: false, a_confirmar: true, ativo: true, ofertas,
    });
    setSalvando(false);
    if (error) return toast.error(error.message);
    toast.success(`Código ${n.codigo} criado`);
    setN(NOVO_VAZIO); onOpenChange(false); refresh();
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>Novo código SKU</DialogTitle></DialogHeader>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="sku-codigo" className="text-xs">Código SKU</Label>
            <Input id="sku-codigo" className="font-mono" placeholder="ITS-ITO-OPR-M3" maxLength={20} value={n.codigo} onChange={(e) => setN({ ...n, codigo: e.target.value.toUpperCase().trim() })} />
            <p className="text-[11px] text-muted-foreground">ITS-FAMÍLIA-OFERTA-VARIANTE, até 15 caracteres. Não pode ser alterado depois.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sku-conta" className="text-xs">Conta de receita</Label>
            <Input id="sku-conta" className="font-mono" value={n.conta} onChange={(e) => setN({ ...n, conta: e.target.value })} />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="sku-descritivo" className="text-xs">Descritivo SKU ({n.descritivo.length}/100)</Label>
            <Input id="sku-descritivo" placeholder="SELB - ITS - SERV - ITO - SMART OPERATION - M3" value={n.descritivo} onChange={(e) => setN({ ...n, descritivo: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Família</Label>
            <Select value={familia || undefined} onValueChange={(v) => setN({ ...n, familia: v })}>
              <SelectTrigger aria-label="Família"><SelectValue placeholder="Escolha" /></SelectTrigger>
              <SelectContent>{FAMILIAS_SKU.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Tipo</Label>
            <Select value={n.tipo} onValueChange={(v) => setN({ ...n, tipo: v })}>
              <SelectTrigger aria-label="Tipo"><SelectValue /></SelectTrigger>
              <SelectContent>{TIPOS_SKU.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Tipo de oferta</Label>
            <Select value={n.tipoOferta || undefined} onValueChange={(v) => setN({ ...n, tipoOferta: v })}>
              <SelectTrigger aria-label="Tipo de oferta"><SelectValue placeholder="Escolha" /></SelectTrigger>
              <SelectContent>{TIPOS_OFERTA_SKU.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Código de serviço (LC 116)</Label>
            <Select value={n.servico || undefined} onValueChange={(v) => setN({ ...n, servico: v })}>
              <SelectTrigger aria-label="Código de serviço" className="[&>span]:truncate"><SelectValue placeholder="Escolha" /></SelectTrigger>
              <SelectContent>{servicos.map((sc) => <SelectItem key={sc.id} value={sc.id}><span className="font-mono text-xs">{sc.lc116_item}</span>{sc.descricao && <span className="text-xs text-muted-foreground ml-2">{sc.descricao}</span>}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <Label className="text-xs">Ofertas que usam o código</Label>
            <div className="flex flex-wrap gap-1">
              {OFERTAS_FISCAIS.map((o) => {
                const on = ofertas.includes(o.value);
                return <button key={o.value} type="button" onClick={() => setN({ ...n, ofertas: on ? ofertas.filter((x) => x !== o.value) : [...ofertas, o.value] })}><Badge variant={on ? "default" : "outline"} className="text-[10px] cursor-pointer">{o.label}</Badge></button>;
              })}
            </div>
          </div>
        </div>
        {tocado && [...erros, ...faltas].length > 0 && (
          <ul role="alert" className="text-xs text-destructive list-disc pl-4 space-y-0.5">{[...erros, ...faltas].map((e) => <li key={e}>{e}</li>)}</ul>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={criar} disabled={salvando || erros.length > 0 || faltas.length > 0}>{salvando ? "Criando…" : "Criar código"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function CadastroTributarioTab() {
  const { codes, rates, proprias, servicos, iss, loading, refresh } = useTaxCodes();
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [familia, setFamilia] = useState<FiltroFamilia>("todas");
  const [novo, setNovo] = useState(false);
  const grupos = useMemo(() => {
    const daFamilia = (c: TaxCode) => familia === "todas" || (familia === "sem" ? !c.familia : c.familia === familia);
    const defs: { key: string; label: string; match: (c: TaxCode) => boolean }[] = [
      ...OFERTAS_FISCAIS.map((o) => ({ key: o.value, label: o.label, match: (c: TaxCode) => !!c.ofertas?.includes(o.value) })),
      { key: "geral", label: "Sem oferta (não aparece em nenhum configurador)", match: (c: TaxCode) => !c.ofertas?.length },
    ];
    return defs.filter((d) => filtro === "todas" || d.key === filtro).map((d) => ({ ...d, itens: substituidosPorUltimo(codes.filter((c) => d.match(c) && daFamilia(c))) }));
  }, [codes, filtro, familia]);
  return (
    <div className="space-y-4">
    <ParametrosFinanceirosCard />
    <ReformaCBSCard />
    <CodigosServicoSection servicos={servicos} iss={iss} codes={codes} refresh={refresh} />
    <Card>
      <CardHeader className="flex-row items-start justify-between space-y-0 gap-3">
        <div>
          <CardTitle className="text-base flex items-center gap-2"><Package className="h-4 w-4 text-primary" /> Cadastro tributário de produtos</CardTitle>
          <p className="text-xs text-muted-foreground mt-1">
            Códigos SKU do Protheus (o mesmo Product Code do Salesforce). Cada produto escolhe um código de serviço (LC 116) e herda dele PIS, COFINS e ISS; use "Alíquota própria" só para exceções. Cada configurador mostra só os produtos
            marcados com a sua oferta; um produto pode servir a várias. Os códigos antigos continuam ativos para as cotações já salvas e indicam o SKU que os substitui.
          </p>
        </div>
        <Button size="sm" className="gap-1 shrink-0" onClick={() => setNovo(true)}><Plus className="h-3.5 w-3.5" /> Código SKU</Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <Tabs value={filtro} onValueChange={(v) => setFiltro(v as Filtro)}>
            <TabsList className="flex-wrap h-auto">
              <TabsTrigger value="todas">Todas</TabsTrigger>
              {OFERTAS_FISCAIS.map((o) => <TabsTrigger key={o.value} value={o.value}>{o.label}</TabsTrigger>)}
              <TabsTrigger value="geral">Sem oferta</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="flex items-center gap-2">
            <Label className="text-xs">Família</Label>
            <Select value={familia} onValueChange={(v) => setFamilia(v as FiltroFamilia)}>
              <SelectTrigger className="h-8 w-56 text-xs" aria-label="Filtrar por família"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas as famílias</SelectItem>
                {FAMILIAS_SKU.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
                <SelectItem value="sem">Sem família (códigos antigos)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        {loading ? <p className="text-sm text-muted-foreground">Carregando…</p> : grupos.map((g) => (
          <section key={g.key} className="space-y-2">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold">{g.label}</h3>
              <Badge variant="secondary" className="text-[10px]">{g.itens.length}</Badge>
            </div>
            <div className="overflow-x-auto">
              <div className="min-w-[1180px] space-y-2">
                <div className={`grid ${COLS} gap-2 px-2 text-[10px] uppercase tracking-wider text-muted-foreground`}>
                  <span>Código</span><span>Descritivo SKU</span><span>Família</span><span>Tipo de oferta</span><span>Conta de receita</span><span>LC 116</span><span>Substituído por</span>
                </div>
                {g.itens.length === 0 ? <p className="text-xs text-muted-foreground px-2">Nenhum produto.</p> : g.itens.map((c) => (
                  <CodeRow key={c.id + (c.ofertas ?? []).join() + c.service_code_id + c.usa_aliquota_propria + c.descritivo_sku + c.substituido_por} code={c} rates={proprias.filter((r) => r.tax_product_code_id === c.id)} efetivas={rates.filter((r) => r.tax_product_code_id === c.id)} servicos={servicos} refresh={refresh} />
                ))}
              </div>
            </div>
          </section>
        ))}
      </CardContent>
    </Card>
    <NovoSkuDialog open={novo} onOpenChange={setNovo} codes={codes} servicos={servicos} ofertaInicial={filtro !== "todas" && filtro !== "geral" ? filtro : null} refresh={refresh} />
    </div>
  );
}
