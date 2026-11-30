import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Download, FilePlus2, Layers, Loader2, Lock, Plus, Save, Trash2, Upload, Wand2, Wallet, Tag, Percent, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import PrecoClienteDetalhado from "@/components/PrecoClienteDetalhado";
import PrecoReformaInfo from "@/components/PrecoReformaInfo";
import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import ApprovalBadge from "@/components/approval/ApprovalBadge";
import { parcelasDeLinhas } from "@/lib/pricing/reformaTributaria";
import { useAuth } from "@/contexts/AuthContext";
import { usePricingApproval } from "@/hooks/usePricingApproval";
import { usePhCotacoes } from "@/hooks/usePhCotacoes";
import { tecnologiasIncluidas, type Modalidade, type PhTemplate } from "@/lib/pacoteHoras/calc";
import { congelar, horasGpItem, tecnologiasDaLinha, CONFIG_PH_PADRAO, type AtividadePh, type ItemResultadoPh, type LinhaPacotePh } from "@/lib/pacoteHoras/carrinho";
import { baixarPlanilhaPadrao, lerPlanilha, linhasDaIa, paraAtividades, validarLinha, type LinhaIa, type LinhaImportada } from "@/lib/pacoteHoras/planilha";
import { supabase } from "@/integrations/supabase/client";
import { FileSpreadsheet, Sparkles } from "lucide-react";
import { COTACAO_PH_VAZIA } from "./usePhState";
import { usePhResultado } from "./usePhResultado";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct2 = (n: number) => `${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
const hrs = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h`;
const novoId = () => Math.random().toString(36).slice(2, 10);

export default function PhConfigurador() {
  const { can, user } = useAuth();
  const R = usePhResultado();
  const { cad, st, res, vivo, congeladoIntacto, diffs, entradasVivas, globaisVivos, rentabilidadeCotacao, pctGp, params, municipios } = R;
  const { linhas, setLinhas, atividades, setAtividades, config, setConfig, atual, setAtual, snapshot, setSnapshot, arquivo, setArquivo } = st;
  const cot = usePhCotacoes();
  const [salvando, setSalvando] = useState(false);
  const [tplOpen, setTplOpen] = useState(false);
  const [importadas, setImportadas] = useState<LinhaImportada[] | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [arqPendente, setArqPendente] = useState<File | null>(null);
  const [leitura, setLeitura] = useState<{ arquivo: File; brutas: string[][]; viaIa: boolean; resumoIa?: string } | null>(null);
  const [iaRodando, setIaRodando] = useState(false);
  const podeCotar = can("page.ph.quote");
  const m = config.modalidade;
  const approval = usePricingApproval({ offering: "pacote-horas", targetType: "pricing_preset", targetId: atual.id, rentPct: res.rentabilidadePerc,
    summary: { cliente: atual.cliente, valor: res.precoFinalTotal, codigo: atual.codigo } });
  const tecAtivas = useMemo(() => cad.tecnologias.filter((t) => t.ativo), [cad.tecnologias]);
  const nivelNome = (id: string) => cad.niveis.find((n) => n.id === id)?.nome ?? "—";
  const itemDe = (id: string) => res.itens.find((i) => i.entrada.itemId === id);

  const updL = (id: string, p: Partial<LinhaPacotePh>) => setLinhas(linhas.map((l) => (l.id === id ? { ...l, ...p } : l)));
  const updA = (id: string, p: Partial<AtividadePh>) => setAtividades(atividades.map((a) => (a.id === id ? { ...a, ...p } : a)));

  const gravar = async () => {
    const falta = [[atual.cliente, "Nome do Cliente"], [atual.gerenteConta, "Gerente de Conta"], [atual.especialistaBU, "Especialista da BU"], [atual.salesforce, "No. Oportunidade Sales Force"], [atual.arquitetoBU, "Arquiteto BU"]]
      .filter(([v]) => !v?.trim()).map(([, l]) => l);
    if (falta.length) return toast.error(`Preencha: ${falta.join(", ")}`);
    const nome = atual.nome.trim() || atual.cliente.trim();
    setSalvando(true);
    try {
      let arquivoOrigem = arquivo ?? undefined;
      if (arqPendente && user) {
        const path = `${user.id}/${crypto.randomUUID()}-${arqPendente.name.replace(/[^\w.\-]+/g, "_")}`;
        const up = await supabase.storage.from("ph-planilhas").upload(path, arqPendente, { contentType: arqPendente.type || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
        if (up.error) throw new Error("Não foi possível guardar a planilha original: " + up.error.message);
        arquivoOrigem = { path, nome: arqPendente.name, tamanho: arqPendente.size, enviadoEm: new Date().toISOString(), viaIa: leitura?.viaIa ?? false };
      }
      const snap = congelar(m, linhas, atividades, entradasVivas, globaisVivos, config.municipio, user?.id ?? "", R.tiersVivos, snapshot?.versao ?? 0);
      const r = await cot.salvar(atual.id, nome, atual.cliente, { linhas, atividades, config, snapshot: snap, arquivoOrigem,
        resumo: { custoTotal: vivo.custoTotal, precoFinalTotal: vivo.precoFinalTotal, rentabilidadePerc: vivo.rentabilidadePerc } }, atual);
      setSnapshot(snap); setArquivo(arquivoOrigem ?? null); setArqPendente(null); setAtual({ ...atual, id: r.id, nome, codigo: r.codigo ?? atual.codigo });
      toast.success("Cotação salva e valores congelados");
    } catch (e) { toast.error((e as Error).message); } finally { setSalvando(false); }
  };
  const nova = () => {
    if ((linhas.length || atividades.length) && !confirm("Começar uma nova cotação? O que já foi salvo continua em Cotações.")) return;
    setLinhas([]); setAtividades([]); setConfig({ ...CONFIG_PH_PADRAO, municipio: params.municipioPadrao }); setAtual(COTACAO_PH_VAZIA); setSnapshot(null); setArquivo(null); setArqPendente(null);
  };
  const aplicarTemplate = (t: PhTemplate) => {
    if (t.modalidade === "pacote") setLinhas((t.estrutura.linhas ?? []).map((l) => ({ id: novoId(), nivelId: l.nivelId, horas: l.horas, tecnologiaIds: [...l.tecnologiaIds], descontoPerc: 0 })));
    else setAtividades((t.estrutura.atividades ?? []).map((a) => ({ id: novoId(), ...a })));
    setTplOpen(false); toast.success(`Template "${t.nome}" carregado — preços recalculados pelo cadastro atual`);
  };
  const importar = async (f: File) => {
    try {
      const r = lerPlanilha(await f.arrayBuffer(), cad.tecnologias);
      setLeitura({ arquivo: f, brutas: r.brutas, viaIa: false });
      if (!r.estruturaReconhecida || !r.linhas.some((l) => !l.erros.length)) {
        toast.info("Não reconheci as colunas da planilha — vou pedir ajuda à IA.");
        await corrigirComIa(f, r.brutas);
      } else setImportadas(r.linhas);
    } catch { toast.error("Não foi possível ler a planilha."); }
  };
  const corrigirComIa = async (f: File, brutas: string[][]) => {
    if (!brutas.length) return toast.error("A planilha está vazia.");
    if (brutas.length > 400) return toast.error("A planilha tem mais de 400 linhas; divida-a para usar a IA.");
    setIaRodando(true);
    try {
      const { data, error } = await supabase.functions.invoke("ph-importar-ia", { body: { linhas: brutas.map((r) => r.map((c) => c.slice(0, 500))) } });
      if (error || data?.error) {
        let msg = data?.error as string | undefined;
        try { msg = msg ?? (await (error as { context?: Response }).context?.json())?.error; } catch { /* sem corpo */ }
        throw new Error(msg ?? "A IA não conseguiu analisar a planilha.");
      }
      const ls = linhasDaIa(data.linhas as LinhaIa[], cad.tecnologias);
      if (!ls.length) throw new Error("A IA não encontrou atividades na planilha.");
      setLeitura({ arquivo: f, brutas, viaIa: true, resumoIa: data.observacoes });
      setImportadas(ls);
    } catch (e) { toast.error((e as Error).message); } finally { setIaRodando(false); }
  };
  const baixarOriginal = async () => {
    if (!arquivo) return;
    const { data, error } = await supabase.storage.from("ph-planilhas").createSignedUrl(arquivo.path, 60, { download: arquivo.nome });
    if (error || !data) return toast.error("Não foi possível baixar a planilha original.");
    window.location.assign(data.signedUrl);
  };

  if (R.loading) return <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Carregando…</p>;
  if (cad.error) return <p className="text-sm text-destructive">Você não tem acesso ao cadastro do Pacote de Horas. Peça a permissão "Acessar Pacote de Horas" a um administrador.</p>;
  const publicados = cad.templates.filter((t) => t.status === "publicado" && t.ativo && t.modalidade === m);
  const fases = Array.from(new Set(atividades.map((a) => a.fase)));

  return (
    <div className="space-y-4">
      {snapshot && (
        <div className={`flex items-center gap-3 rounded-lg border px-4 py-2.5 text-sm ${congeladoIntacto ? "border-primary/40 bg-primary/5" : "border-destructive/40 bg-destructive/5"}`}>
          <Lock className="h-4 w-4 text-primary shrink-0" />
          <span>{congeladoIntacto
            ? <>Valores congelados em {new Date(snapshot.congeladoEm).toLocaleDateString("pt-BR")} · versão {snapshot.versao}{diffs.length ? ` · ${diffs.length} parâmetro(s) mudaram desde então (salve de novo para reavaliar)` : ""}</>
            : <>Cotação alterada desde o congelamento: os valores usam o cadastro atual e serão congelados ao salvar.</>}</span>
        </div>
      )}

      <Card><CardContent className="pt-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {([["cliente", "Nome do Cliente *"], ["gerenteConta", "Gerente de Conta *"], ["especialistaBU", "Especialista da BU *"], ["salesforce", "No. Oportunidade Sales Force *"], ["arquitetoBU", "Arquiteto BU *"], ["nome", "Nome da cotação (opcional)"]] as const).map(([k, l]) => (
            <div key={k} className="space-y-1"><Label className="text-xs text-muted-foreground">{l}</Label><Input value={atual[k] ?? ""} onChange={(e) => setAtual({ ...atual, [k]: e.target.value })} /></div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {atual.codigo && <Badge variant="outline" className="font-mono">{atual.codigo}</Badge>}
          <Button variant="outline" onClick={nova}><FilePlus2 className="h-4 w-4 mr-1" /> Nova</Button>
          <Button onClick={gravar} disabled={salvando || !podeCotar || (m === "pacote" ? !linhas.length : !atividades.length)}><Save className="h-4 w-4 mr-1" /> Salvar</Button>
        </div>
      </CardContent></Card>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4 items-start">
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3 flex flex-row flex-wrap items-center justify-between gap-3">
              <Tabs value={m} onValueChange={(v) => setConfig({ ...config, modalidade: v as Modalidade })}>
                <TabsList><TabsTrigger value="pacote">Pacote de Horas</TabsTrigger><TabsTrigger value="consultoria">Consultoria pontual</TabsTrigger></TabsList>
              </Tabs>
              <Button variant="outline" size="sm" onClick={() => setTplOpen(true)}><Layers className="h-4 w-4 mr-1" /> Partir de template</Button>
            </CardHeader>
            <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="space-y-1"><Label className="text-xs text-muted-foreground">Rentabilidade %</Label><Input type="number" step="0.5" value={rentabilidadeCotacao} onChange={(e) => setConfig({ ...config, rentabilidadePerc: Number(e.target.value) || 0 })} /></div>
              <div className="space-y-1"><Label className="text-xs text-muted-foreground">Município (ISS)</Label>
                <Select value={config.municipio} onValueChange={(v) => setConfig({ ...config, municipio: v })}><SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{(municipios.length ? municipios : [config.municipio]).map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label className="text-xs text-muted-foreground">Desconto total %</Label><Input type="number" step="0.5" value={config.descontoTotalPerc} onChange={(e) => setConfig({ ...config, descontoTotalPerc: Number(e.target.value) || 0 })} /></div>
              {m === "consultoria" && <div className="space-y-1"><Label className="text-xs text-muted-foreground">% Gestão de projeto</Label><Input type="number" step="1" value={pctGp} onChange={(e) => setConfig({ ...config, pctGpConsultoria: Number(e.target.value) || 0 })} /></div>}
            </CardContent>
          </Card>

          {m === "pacote" ? (
            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between"><CardTitle className="text-base">Pacotes</CardTitle>
                <Button size="sm" disabled={!cad.niveis.length} onClick={() => setLinhas([...linhas, { id: novoId(), nivelId: cad.niveis[0].id, horas: 10, tecnologiaIds: [], descontoPerc: 0 }])}><Plus className="h-4 w-4 mr-1" /> Adicionar</Button></CardHeader>
              <CardContent className="space-y-3">
                {!linhas.length && <p className="text-sm text-muted-foreground">Adicione um pacote para começar.</p>}
                {linhas.map((l) => {
                  const r = itemDe(l.id); const perm = tecnologiasIncluidas(l.nivelId, cad.tecnologias); const sel = tecnologiasDaLinha(l, cad.tecnologias);
                  return (
                    <div key={l.id} className="rounded-lg border p-3 space-y-2">
                      <div className="grid grid-cols-2 md:grid-cols-[150px_100px_1fr_100px_auto] gap-2 items-end">
                        <div className="space-y-1"><Label className="text-xs">Nível</Label>
                          <Select value={l.nivelId} onValueChange={(v) => updL(l.id, { nivelId: v, tecnologiaIds: [] })}>
                            <SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{cad.niveis.map((n) => <SelectItem key={n.id} value={n.id}>{n.nome}</SelectItem>)}</SelectContent></Select></div>
                        <div className="space-y-1"><Label className="text-xs">Horas</Label><Input type="number" min={1} step={1} value={l.horas} onChange={(e) => updL(l.id, { horas: Math.trunc(Number(e.target.value)) || 0 })} /></div>
                        <div className="space-y-1"><Label className="text-xs">Tecnologias do pacote</Label>
                          <Popover><PopoverTrigger asChild><Button variant="outline" className="w-full justify-start truncate font-normal">{!perm.length ? "Nenhuma vinculada ao nível" : sel.length === perm.length ? `Todas do nível (${perm.length})` : `${sel.length} de ${perm.length} — ${sel.map((t) => t.nome).join(", ")}`}</Button></PopoverTrigger>
                            <PopoverContent className="w-80 max-h-80 overflow-y-auto space-y-1">
                              <div className="flex items-center justify-between pb-1"><p className="text-xs text-muted-foreground">Nível {cad.niveis.find((n) => n.id === l.nivelId)?.nome}: mantenha ao menos uma.</p>
                                <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => updL(l.id, { tecnologiaIds: [] })}>Todas</Button></div>
                              {perm.map((t) => { const on = sel.some((x) => x.id === t.id); return (
                                <label key={t.id} className="flex items-center gap-2 text-sm py-0.5"><Checkbox checked={on} disabled={on && sel.length === 1}
                                  onCheckedChange={(c) => { const ids = sel.map((x) => x.id); const nx = c ? [...ids, t.id] : ids.filter((x) => x !== t.id); updL(l.id, { tecnologiaIds: nx.length === perm.length ? [] : nx }); }} />
                                  <span className="flex-1">{t.nome}</span><span className="text-[10px] text-muted-foreground">{t.familia}</span></label>); })}
                            </PopoverContent></Popover></div>
                        <div className="space-y-1"><Label className="text-xs">Desconto %</Label><Input type="number" step="0.5" value={l.descontoPerc} onChange={(e) => updL(l.id, { descontoPerc: Number(e.target.value) || 0 })} /></div>
                        <Button variant="ghost" size="icon" aria-label="Remover pacote" onClick={() => setLinhas(linhas.filter((x) => x.id !== l.id))}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                      <ResumoItem r={r} />
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="pb-2 flex flex-row flex-wrap items-center justify-between gap-2"><CardTitle className="text-base">Estrutura do projeto</CardTitle>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => void baixarPlanilhaPadrao(cad.niveis, cad.tecnologias)}><Download className="h-4 w-4 mr-1" /> Baixar planilha padrão</Button>
                  <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4 mr-1" /> Importar planilha</Button>
                  <input ref={fileRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importar(f); e.target.value = ""; }} />
                  {iaRodando && <span className="flex items-center gap-1 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" /> IA analisando a planilha…</span>}
                  <Button size="sm" disabled={!tecAtivas.length} onClick={() => setAtividades([...atividades, { id: novoId(), fase: fases[fases.length - 1] ?? "1. Fase", atividade: "", tecnologiaId: tecAtivas[0].id, horas: 1 }])}><Plus className="h-4 w-4 mr-1" /> Atividade</Button>
                </div></CardHeader>
              <CardContent
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) importar(f); }}>
                {(arqPendente || arquivo) && (
                  <div className="mb-3 flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs">
                    <FileSpreadsheet className="h-4 w-4 text-primary" />
                    <span>Planilha de origem: <span className="font-medium">{arqPendente?.name ?? arquivo?.nome}</span></span>
                    {(arqPendente ? leitura?.viaIa : arquivo?.viaIa) && <Badge variant="secondary" className="gap-1"><Sparkles className="h-3 w-3" /> organizada com IA</Badge>}
                    {arqPendente ? <span className="text-muted-foreground">· será guardada ao salvar</span>
                      : <Button size="sm" variant="ghost" className="h-7" onClick={() => void baixarOriginal()}><Download className="h-3 w-3 mr-1" /> Baixar original</Button>}
                  </div>
                )}
                {!atividades.length && <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">Arraste a planilha aqui, importe ou adicione atividades manualmente.</p>}
                {fases.map((f) => {
                  const ats = atividades.filter((a) => a.fase === f);
                  const sub = ats.reduce((s, a) => { const r = itemDe(a.id); return { h: s.h + a.horas, gp: s.gp + (r && !r.erros.length ? horasGpItem(r.entrada) : 0), c: s.c + (r?.custoExecucao ?? 0) }; }, { h: 0, gp: 0, c: 0 });
                  return (
                    <div key={f} className="mb-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm font-semibold mb-1"><span className="break-words min-w-0">{f}</span><span className="text-xs text-muted-foreground">Execução: {hrs(sub.h)} · GP: {hrs(sub.gp)} · custo {brl(sub.c)}</span></div>
                      <Table><TableHeader><TableRow><TableHead className="w-40">Fase</TableHead><TableHead>Atividade</TableHead><TableHead className="w-52">Tecnologia</TableHead><TableHead className="w-20">Nível</TableHead><TableHead className="w-20">Horas</TableHead><TableHead className="w-24 text-right whitespace-nowrap">Horas GP</TableHead><TableHead className="w-24 text-right">Custo</TableHead><TableHead className="w-10" /></TableRow></TableHeader>
                        <TableBody>{ats.map((a) => {
                          const t = cad.tecnologias.find((x) => x.id === a.tecnologiaId); const r = itemDe(a.id);
                          return (
                            <TableRow key={a.id}>
                              <TableCell><Input className="h-8" value={a.fase} onChange={(e) => updA(a.id, { fase: e.target.value })} /></TableCell>
                              <TableCell><Input className="h-8" value={a.atividade} onChange={(e) => updA(a.id, { atividade: e.target.value })} /></TableCell>
                              <TableCell><Select value={a.tecnologiaId} onValueChange={(v) => updA(a.id, { tecnologiaId: v })}><SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                                <SelectContent>{tecAtivas.map((x) => <SelectItem key={x.id} value={x.id}>{x.nome}</SelectItem>)}</SelectContent></Select></TableCell>
                              <TableCell className="text-xs">{t ? nivelNome(t.nivel_id) : "—"}</TableCell>
                              <TableCell><Input className="h-8" type="number" min={1} value={a.horas} onChange={(e) => updA(a.id, { horas: Math.trunc(Number(e.target.value)) || 0 })} /></TableCell>
                              <TableCell className="text-right text-xs tabular-nums whitespace-nowrap">{r && !r.erros.length ? hrs(horasGpItem(r.entrada)) : "—"}</TableCell>
                              <TableCell className="text-right text-xs tabular-nums">{r?.erros.length ? <span className="text-destructive" title={r.erros.join(" ")}>erro</span> : brl(r?.custoExecucao ?? 0)}</TableCell>
                              <TableCell><Button variant="ghost" size="icon" aria-label="Remover atividade" onClick={() => setAtividades(atividades.filter((x) => x.id !== a.id))}><Trash2 className="h-4 w-4" /></Button></TableCell>
                            </TableRow>
                          );
                        })}</TableBody></Table>
                    </div>
                  );
                })}
                {atividades.length > 0 && (
                  <div className="rounded-md bg-muted/40 p-3 text-sm grid grid-cols-2 md:grid-cols-4 gap-2">
                    <span>Execução: <b>{hrs(res.horasExecucao)}</b></span>
                    <span>Gestão de projeto (GP): <b>{hrs(res.horasGp)}</b> · {brl(res.custoGp)}</span>
                    <span>Custo total: <b>{brl(res.custoTotal)}</b></span>
                    <span>Preço: <b>{brl(res.precoFinalTotal)}</b></span>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-4 lg:sticky lg:top-16">
          <Card className="border-2">
            <CardContent className="pt-5 space-y-3 text-sm">
              <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">Composição do valor total</p>
              <div className="grid grid-cols-2 gap-2">
                <Mini icon={Wallet} l="Custo total" v={brl(res.custoTotal)} />
                <Mini icon={Tag} l="Preço de tabela" v={brl(res.precoTabelaTotal)} />
                <Mini icon={Percent} l="Rentabilidade" v={pct2(res.rentabilidadePerc)} alerta={res.abaixoPiso} />
                <Mini icon={TrendingUp} l="Lucro" v={brl(res.lucroTotal)} />
              </div>
              <div className="space-y-1 text-xs">
                <LinhaR l="Horas de execução" v={hrs(res.horasExecucao)} />
                <LinhaR l="Custo execução" v={brl(res.custoExecucao)} />
                <LinhaR l="Custo gestão de projeto" v={brl(res.custoGp)} />
                <LinhaR l="Preço/hora" v={brl(res.precoHoraMedio)} />
                {res.precoTabelaTotal !== res.precoFinalTotal && <LinhaR l="Desconto" v={`− ${brl(res.precoTabelaTotal - res.precoFinalTotal)}`} />}
              </div>
              <div className="flex justify-between items-baseline border-t pt-3"><span className="font-semibold">Valor Total de Venda</span><span className="text-2xl font-bold tabular-nums">{brl(res.precoFinalTotal)}</span></div>
              {res.precoFinalTotal > 0 && <PrecoClienteDetalhado parcelas={parcelasDeLinhas(res.itens)} />}
              {res.precoFinalTotal > 0 && <PrecoReformaInfo parcelas={parcelasDeLinhas(res.itens)} />}
              <div className="rounded-md bg-muted/50 p-2 text-[11px] text-muted-foreground space-y-0.5">
                <p>Município {config.municipio} · rentabilidade alvo {pct2(rentabilidadeCotacao)}{config.descontoTotalPerc ? ` · desconto ${pct2(config.descontoTotalPerc)}` : ""}</p>
                <p>Comissão {pct2(res.itens[0]?.comissaoPerc ?? 0)} · IR/CSLL {pct2(globaisVivos.irpjCsllPerc)} · <Link to="/pacote-horas/financeiro/impostos" className="text-primary hover:underline">Alterar condições</Link></p>
              </div>
              {res.abaixoPiso && <Badge variant="destructive" className="gap-1"><AlertTriangle className="h-3 w-3" /> Requer aprovação (piso {pct2(res.pisoPerc)})</Badge>}
              {res.abaixoPiso && <ApprovalBadge approval={approval} canRequest={!!atual.id} disabledReason={!atual.id ? "Salve a cotação primeiro" : undefined} />}
              {res.temErros && <p className="text-xs text-destructive flex gap-1"><AlertTriangle className="h-3.5 w-3.5 shrink-0" /> Há itens com erro: confira horas, tecnologias e alíquotas do município.</p>}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={tplOpen} onOpenChange={setTplOpen}>
        <DialogContent><DialogHeader><DialogTitle>Partir de template</DialogTitle><DialogDescription>Templates publicados de {m === "pacote" ? "Pacote de Horas" : "Consultoria pontual"}. Substituem os itens atuais; o preço é recalculado pelo cadastro vivo.</DialogDescription></DialogHeader>
          {!publicados.length && <p className="text-sm text-muted-foreground">Nenhum template publicado ainda.</p>}
          <div className="space-y-2">{publicados.map((t) => (
            <button key={t.id} className="w-full rounded-md border p-2 text-left hover:bg-muted" onClick={() => aplicarTemplate(t)}>
              <p className="text-sm font-medium">{t.nome}</p><p className="text-xs text-muted-foreground">{t.horas_padrao ?? 0} h</p></button>
          ))}</div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!importadas} onOpenChange={(o) => !o && setImportadas(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Pré-visualização da planilha</DialogTitle><DialogDescription>Corrija as linhas com erro antes de confirmar. Linhas com erro não são importadas.{leitura?.viaIa && " Linhas em amarelo são sugestões da IA com dúvida: confira antes de importar."}</DialogDescription></DialogHeader>
          {leitura?.viaIa && leitura.resumoIa && <p className="flex gap-2 rounded-md border border-primary/30 bg-primary/5 p-2 text-xs"><Sparkles className="h-4 w-4 shrink-0 text-primary" />{leitura.resumoIa}</p>}
          {leitura && !leitura.viaIa && <div className="flex justify-end"><Button size="sm" variant="outline" disabled={iaRodando} onClick={() => void corrigirComIa(leitura.arquivo, leitura.brutas)}>
            {iaRodando ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Sparkles className="h-4 w-4 mr-1" />} Reorganizar com IA</Button></div>}
          <Table><TableHeader><TableRow><TableHead>#</TableHead><TableHead>Fase</TableHead><TableHead>Atividade</TableHead><TableHead>Tecnologia</TableHead><TableHead>Horas</TableHead><TableHead>Situação</TableHead></TableRow></TableHeader>
            <TableBody>{(importadas ?? []).map((l, k) => {
              const set = (p: Partial<LinhaImportada>) => setImportadas((arr) => arr!.map((x, i) => (i === k ? validarLinha({ ...x, ...p }, cad.tecnologias) : x)));
              return (
                <TableRow key={k} className={l.ia && l.ia.confianca !== "alta" ? "bg-amber-50 dark:bg-amber-950/30" : ""}>
                  <TableCell className="text-xs">{l.linha}</TableCell>
                  <TableCell><Input className="h-8" value={l.fase} onChange={(e) => set({ fase: e.target.value })} /></TableCell>
                  <TableCell><Input className="h-8" value={l.atividade} onChange={(e) => set({ atividade: e.target.value })} /></TableCell>
                  <TableCell><Select value={l.tecnologiaId ?? ""} onValueChange={(v) => set({ tecnologia: cad.tecnologias.find((t) => t.id === v)?.nome ?? "" })}>
                    <SelectTrigger className="h-8"><SelectValue placeholder={l.tecnologia || "Escolher"} /></SelectTrigger>
                    <SelectContent>{tecAtivas.map((t) => <SelectItem key={t.id} value={t.id}>{t.nome}</SelectItem>)}</SelectContent></Select></TableCell>
                  <TableCell><Input className="h-8 w-20" type="number" value={Number.isFinite(l.horas) ? l.horas : ""} onChange={(e) => set({ horas: Number(e.target.value) })} /></TableCell>
                  <TableCell className="text-xs">{l.erros.length ? <span className="text-destructive">{l.erros.join(" · ")}</span> : "OK"}
                    {l.ia && l.ia.confianca !== "alta" && <p className="text-amber-700 dark:text-amber-400">IA ({l.ia.confianca}){l.ia.original ? ` · planilha: "${l.ia.original}"` : ""}{l.ia.nota ? ` · ${l.ia.nota}` : ""}</p>}</TableCell>
                </TableRow>
              );
            })}</TableBody></Table>
          <DialogFooter>
            <Button variant="outline" onClick={() => setImportadas(null)}>Cancelar</Button>
            <Button onClick={() => { const n = paraAtividades(importadas ?? [], novoId); setAtividades([...atividades, ...n]); setImportadas(null);
              if (leitura) { setArqPendente(leitura.arquivo); setArquivo(arquivo ? { ...arquivo, viaIa: leitura.viaIa } : null); } toast.success(`${n.length} atividade(s) importada(s)`); }}>
              <Wand2 className="h-4 w-4 mr-1" /> Importar {(importadas ?? []).filter((l) => !l.erros.length).length} linha(s)</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ResumoItem({ r }: { r?: ItemResultadoPh }) {
  if (!r) return null;
  if (r.erros.length) return <p className="text-xs text-destructive">{r.erros.join(" ")}</p>;
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <span>Custo-hora {brl(r.entrada.custoHora)}</span><span>Custo {brl(r.custoItem)}</span>
      <span className="text-foreground">Preço {brl(r.precoFinal)}</span><span>Preço/hora {brl(r.precoHora)}</span><span>Rentab. {pct2(r.rentabilidadePerc)}</span>
    </div>
  );
}

function LinhaR({ l, v }: { l: string; v: string }) {
  return <div className="flex justify-between gap-2"><span className="text-muted-foreground">{l}</span><span className="tabular-nums font-medium">{v}</span></div>;
}

function Mini({ icon: Icon, l, v, alerta }: { icon: LucideIcon; l: string; v: string; alerta?: boolean }) {
  return (
    <div className="rounded-md border p-2">
      <p className="text-[10px] text-muted-foreground flex items-center gap-1"><Icon className="h-3 w-3" /> {l}</p>
      <p className={`font-semibold tabular-nums ${alerta ? "text-destructive" : ""}`}>{v}</p>
    </div>
  );
}
