import { Link } from "react-router-dom";
import {
  AlertTriangle, Building2, DatabaseBackup, FilePlus2, FileText, ListChecks, Loader2, Percent, Server, ShieldCheck, Tag, TrendingUp, Wallet, type LucideIcon,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import PrecoClienteDetalhado from "@/components/PrecoClienteDetalhado";
import PrecoReformaInfo from "@/components/PrecoReformaInfo";
import { AVISO_PROVISORIO, ENTRADA_BKP_PADRAO, type EntradaBkp } from "@/lib/backup/calc";
import { BKP_BASE, CONFIG_BKP_PADRAO, COTACAO_BKP_VAZIA } from "./useBkpState";
import { useBkpResultado } from "./useBkpResultado";

export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const pct2 = (n: number) => `${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
export const num = (n: number, d = 2) => n.toLocaleString("pt-BR", { maximumFractionDigits: d });
export const hrs = (n: number) => `${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} h`;

export const ESCOPO_BKP = "Monitoramento dos jobs de backup (M1) e execução por runbook das ações N1 documentadas (re-execução de job com falha e restore rotineiro, até ~15 min cada). Falhas fora do runbook são tratadas em horas N3 avulsas. Não inclui troubleshooting N2 nem SLA de resolução de restore.";

/** Ícone de alerta para valor que usa parâmetro "a confirmar". */
export function Provisorio({ ativo }: { ativo: boolean }) {
  if (!ativo) return null;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span role="img" aria-label={AVISO_PROVISORIO} className="inline-flex align-middle text-amber-600"><AlertTriangle className="h-3.5 w-3.5" /></span>
      </TooltipTrigger>
      <TooltipContent>{AVISO_PROVISORIO}</TooltipContent>
    </Tooltip>
  );
}

export default function BkpConfigurador() {
  const R = useBkpResultado();
  const { st, params, res, provisorio: prov, municipios, municipio } = R;
  const { entrada, setEntrada, atual, setAtual, config, setConfig } = st;

  if (R.loading) return <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Carregando…</p>;
  if (R.cad.error) return <p className="text-sm text-destructive">Você não tem acesso ao cadastro do Smart Flow · Gestão de Backup. Peça a permissão "Acessar Smart Flow · Gestão de Backup" a um administrador.</p>;
  if (!params) return <p className="text-sm text-destructive">{R.erroParams ?? "Parâmetros do Smart Flow · Gestão de Backup indisponíveis."}</p>;

  const e = res?.entrada ?? entrada;
  const set = (patch: Partial<EntradaBkp>) => setEntrada({ ...entrada, ...patch });
  const inteiro = (k: "protegidos" | "servidoresBackup" | "qtdProxies", min: number) => (ev: React.ChangeEvent<HTMLInputElement>) =>
    set({ [k]: Math.max(min, Math.floor(Number(ev.target.value) || 0)) });
  const nova = () => {
    if (!confirm("Começar uma nova cotação? Os dados atuais serão limpos da tela.")) return;
    setEntrada(ENTRADA_BKP_PADRAO); setAtual(COTACAO_BKP_VAZIA); setConfig(CONFIG_BKP_PADRAO);
  };
  const parcela = res && R.fiscal ? [{ preco: res.pv, pisPerc: R.fiscal.pisPerc, cofinsPerc: R.fiscal.cofinsPerc, issPerc: R.fiscal.issPerc }] : [];
  const algumProv = prov.monit || prov.proxy || prov.n1 || prov.rotinas || (e.horasN3 > 0 && prov.n3);

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-primary/40 bg-primary/5 px-4 py-2.5 text-sm flex gap-3">
        <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" />
        <p><span className="font-semibold">Escopo: </span>{ESCOPO_BKP}</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-4 items-start">
        <div className="space-y-4 min-w-0">
          <Card>
            <CardContent className="pt-4 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                <div className="space-y-1 md:col-span-2">
                  <Label htmlFor="bkp-cliente" className="text-xs flex items-center gap-1.5 h-4 text-muted-foreground"><Building2 className="h-3.5 w-3.5 text-primary" /> Nome do Cliente</Label>
                  <Input id="bkp-cliente" value={atual.cliente} onChange={(ev) => setAtual({ ...atual, cliente: ev.target.value })} />
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={nova}><FilePlus2 className="h-4 w-4 mr-1" /> Nova</Button>
                  <Button variant="outline" asChild><Link to={`${BKP_BASE}/resumo`}><FileText className="h-4 w-4 mr-1" /> Resumo</Link></Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Server className="h-4 w-4 text-primary" /> Ambiente de backup</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="bkp-p" className="text-xs text-muted-foreground">Servidores protegidos</Label>
                  <Input id="bkp-p" type="number" min={1} step={1} value={e.protegidos} onChange={inteiro("protegidos", 1)} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="bkp-s" className="text-xs text-muted-foreground">Servidores da infra de backup</Label>
                  <Input id="bkp-s" type="number" min={0} step={1} value={e.servidoresBackup} onChange={inteiro("servidoresBackup", 0)} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="bkp-proxy" className="text-xs text-muted-foreground">Proxies dedicados</Label>
                  <Input id="bkp-proxy" type="number" min={1} step={1} value={e.qtdProxies} onChange={inteiro("qtdProxies", 1)} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="bkp-ferramenta" className="text-xs text-muted-foreground">Ferramenta de backup (informativo)</Label>
                  <Input id="bkp-ferramenta" value={e.ferramenta} placeholder="Ex.: Veeam, Commvault" onChange={(ev) => set({ ferramenta: ev.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-[1fr_260px] gap-4 items-end">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground">Horas N3 avulsas por mês ({num(params.horasN3Min)} a {num(params.horasN3Max)} h)</Label>
                    <span className="text-sm font-semibold tabular-nums">{num(e.horasN3)} h</span>
                  </div>
                  <Slider aria-label="Horas N3 avulsas por mês" min={params.horasN3Min} max={params.horasN3Max} step={1} value={[e.horasN3]} onValueChange={([v]) => set({ horasN3: v })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Município de faturamento (ISS)</Label>
                  <Select value={municipio} onValueChange={(v) => setConfig({ ...config, municipio: v })}>
                    <SelectTrigger aria-label="Município de faturamento"><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {Array.from(new Set([municipio, ...municipios].filter(Boolean))).map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2"><ListChecks className="h-4 w-4 text-primary" /> Rotinas incluídas <Provisorio ativo={prov.rotinas} /></CardTitle>
            </CardHeader>
            <CardContent>
              {res && res.rotinas.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Rotina</TableHead><TableHead>Frequência</TableHead><TableHead>Execução</TableHead><TableHead className="text-right">Horas/mês</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {res.rotinas.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium">{r.nome}</TableCell>
                        <TableCell>{r.frequencia}</TableCell>
                        <TableCell>{r.automatizada ? "Automatizada" : "Manual"}</TableCell>
                        <TableCell className="text-right tabular-nums">{hrs(r.horasMes)}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow>
                      <TableCell colSpan={3} className="font-semibold">Total de horas de rotinas</TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">{hrs(res.horasRotinas)}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              ) : <p className="text-sm text-muted-foreground">Nenhuma rotina ativa no cadastro.</p>}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4 xl:sticky xl:top-16">
          <Card className="border-2">
            <CardContent className="pt-5 space-y-3 text-sm">
              <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">Composição do valor mensal</p>
              {!res ? (
                <p className="text-xs text-destructive flex gap-1"><AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {R.erroFiscal ?? "Não foi possível calcular o preço."}</p>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <Mini icon={Wallet} l="Custo total" v={brl(res.custoTotal)} prov={!!algumProv} />
                    <Mini icon={Tag} l="Preço por servidor protegido" v={brl(res.precoPorProtegido)} prov={!!algumProv || (res.pisoAplicado && prov.piso)} />
                    <Mini icon={Percent} l="Margem" v={pct2(res.margemEfetivaPerc)} />
                    <Mini icon={TrendingUp} l="Lucro" v={brl(res.valores.lucro)} />
                    <Mini icon={Server} l="UM · NVPS" v={`${num(res.um)} · ${num(res.nvps)}`} />
                    <Mini icon={DatabaseBackup} l="Porte" v={`${res.porte.nome} (×${num(res.porte.fatorCarga)})`} />
                  </div>
                  <div className="space-y-1 border-t pt-3">
                    <Linha l="Monitoramento (M1)" v={brl(res.custoMonit)} prov={prov.monit} />
                    <Linha l={`Proxy dedicado (${e.qtdProxies})`} v={brl(res.custoProxy)} prov={prov.proxy} />
                    <Linha l={`Atendimento N1 (${num(res.chamadosN1)} chamados/mês)`} v={brl(res.custoN1)} prov={prov.n1} />
                    <Linha l={`Rotinas (${hrs(res.horasRotinas)})`} v={brl(res.custoRotinas)} prov={prov.rotinas} />
                    <Linha l={`Horas N3 avulsas (${num(e.horasN3)} h)`} v={brl(res.custoN3)} prov={e.horasN3 > 0 && prov.n3} />
                  </div>
                  <div className="flex justify-between items-baseline border-t pt-3">
                    <span className="font-semibold">Preço mensal</span>
                    <span className="text-xl font-bold tabular-nums whitespace-nowrap">{brl(res.pv)}</span>
                  </div>
                  {res.pisoAplicado && (
                    <p role="status" className="rounded-md border border-amber-500/50 bg-amber-500/10 p-2 text-xs flex gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 mt-0.5" />
                      <span>Piso mensal aplicado: preço calculado {brl(res.pvCalculado)}; margem efetiva {pct2(res.margemEfetivaPerc)}. <Provisorio ativo={prov.piso} /></span>
                    </p>
                  )}
                  {res.invalido && <p className="text-xs text-destructive">A soma dos percentuais chega a 100%: não há preço possível.</p>}
                  <PrecoClienteDetalhado parcelas={parcela} />
                  <PrecoReformaInfo parcelas={parcela} />
                  <div className="rounded-md bg-muted/50 p-2 text-[11px] text-muted-foreground space-y-0.5">
                    <p>Produto fiscal {R.codigo}{R.produto ? ` — ${R.produto.nome}` : ""} · Município {municipio}</p>
                    <p>Comissão {pct2(res.percs.comissao)} · IR/CSLL {pct2(res.percs.irpjCsll)} · Encargos financeiros {pct2(res.percs.encFinanc)} · ROI-alvo {pct2(res.percs.lucro)}</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Mini({ icon: Icon, l, v, prov }: { icon: LucideIcon; l: string; v: string; prov?: boolean }) {
  return (
    <div className="rounded-md border p-2">
      <p className="text-[10px] text-muted-foreground flex items-center gap-1"><Icon className="h-3 w-3" /> {l}</p>
      <p className="font-semibold tabular-nums whitespace-nowrap text-[13px] flex items-center gap-1">{v} <Provisorio ativo={!!prov} /></p>
    </div>
  );
}

function Linha({ l, v, prov }: { l: string; v: string; prov?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted-foreground flex items-center gap-1">{l} <Provisorio ativo={!!prov} /></span>
      <span className="tabular-nums whitespace-nowrap">{v}</span>
    </div>
  );
}
