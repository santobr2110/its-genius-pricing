import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Copy, FilePlus2, Pencil, MapPin, Percent, Save, Tag, TrendingUp, Wallet } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetTrigger } from "@/components/ui/sheet";
import { PainelOperacional, ComposicaoTime } from "./PainelOperacional";
import ApprovalBadge from "@/components/approval/ApprovalBadge";
import { useAuth } from "@/contexts/AuthContext";
import { usePricingApproval } from "@/hooks/usePricingApproval";
import { useSdCotacoes } from "@/hooks/useSdCotacoes";
import { normalizarGatesSd } from "@/lib/serviceDesk/dimensionamento";
import { sdNum } from "@/lib/serviceDesk/calculo";
import { capacidadesExibidas, resumoVolumetria, rotulosJanela } from "@/lib/serviceDesk/janelas";
import { AlertasSd } from "./AlertasSd";
import { useSdBase } from "./BlocosPreco";
import { payloadCongeladoSd } from "./congelamento";
import PrecoClienteDetalhado from "@/components/PrecoClienteDetalhado";
import PrecoReformaInfo from "@/components/PrecoReformaInfo";
import type { LucideIcon } from "lucide-react";
import { COTACAO_SD_VAZIA, CONFIG_SD_PADRAO, GATES_PADRAO, SD_BASE, type CotacaoAtualSd, type GatesSd } from "./useSdState";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct2 = (n: number) => `${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
const inteiro = (v: string) => Math.max(0, Math.floor(Number(v) || 0));
const SEM_PERMISSAO = "Você não tem permissão para salvar cotações de Smart Service Desk.";

const AVISO = "rounded-md border border-amber-500/50 bg-amber-500/10 px-2 py-1 text-[11px]";
function Campo({ label, apoio, erro, tom = "neutro", children }: { label: string; apoio?: string; erro?: string; tom?: "neutro" | "aviso"; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="block space-y-1.5"><span className="text-xs font-medium">{label}</span>{children}</label>
      {erro && <p className="text-[11px] text-destructive">{erro}</p>}
      {apoio && <p className={tom === "aviso" ? AVISO : "text-[11px] text-muted-foreground"}>{apoio}</p>}
    </div>
  );
}
/** Trava única (SD11 §7): controle desabilitado, valor efetivo e motivo sempre logo abaixo. */
function CampoTravado({ label, motivo, tom = "neutro", children }: { label: string; motivo: string; tom?: "neutro" | "aviso"; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="block space-y-1.5"><span className="text-xs font-medium">{label}</span>{children}</label>
      <p className={tom === "aviso" ? AVISO : "text-[11px] text-muted-foreground"}>{motivo}</p>
    </div>
  );
}
const nInt = (n: number) => Math.round(n).toLocaleString("pt-BR");
function Sel<T extends string>({ value, onChange, opcoes, disabled, label }: { value: T; onChange: (v: T) => void; opcoes: [T, string][]; disabled?: boolean; label: string }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as T)} disabled={disabled}>
      <SelectTrigger aria-label={label}><SelectValue /></SelectTrigger>
      <SelectContent>{opcoes.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
    </Select>
  );
}

export default function SdConfigurador() {
  const { st, r, sigma, b, produto } = useSdBase();
  const pv = r.precoVenda;
  const lucro = pv - pv * (b.pisPerc + b.cofinsPerc + b.issPerc + b.comissaoPerc + b.encFinancPerc + b.irpjCsllPerc) / 100 - r.custoTotal;
  const parcelas = produto && pv > 0 && !r.erro ? [{ preco: pv, pisPerc: b.pisPerc, cofinsPerc: b.cofinsPerc, issPerc: b.issPerc }] : [];
  const { gates, setGates, sites, setSites, atual, setAtual, config, setConfig } = st;
  const { can, user } = useAuth();
  const cot = useSdCotacoes();
  const [salvando, setSalvando] = useState(false);
  const [tentou, setTentou] = useState(false);
  const podeSalvar = can("page.sd.quote");
  const efetivo = normalizarGatesSd(gates);
  const set = (p: Partial<GatesSd>) => setGates({ ...gates, ...p });
  const setA = (p: Partial<CotacaoAtualSd>) => setAtual({ ...atual, ...p });
  const approval = usePricingApproval({ offering: "smart-service-desk", targetType: "pricing_preset", targetId: atual.id, rentPct: r.margem,
    summary: { cliente: atual.cliente, valor: r.precoVenda, codigo: atual.codigo } });

  const m = gates.modalidade;
  const presencial = m === "Presencial", remoto = m === "Remoto";
  const sitesComVolume = sites.some((s) => s.volumeDiurno + s.volumeNoturno > 0);
  const erros: Record<string, string> = {};
  if (!atual.nome.trim()) erros.nome = "Informe o nome da cotação.";
  if (!atual.cliente.trim()) erros.cliente = "Informe o cliente.";
  if (presencial && !sitesComVolume) erros.volume = "Contrato presencial sem operação: cadastre ao menos um site com volume em Sites.";
  else if (!presencial && gates.volumeDiurno + gates.volumeNoturno === 0 && !(efetivo.presencialAtivo && sitesComVolume)) erros.volume = "Cotação sem volume: informe o Gate 4 ou cadastre sites com volume.";
  if (r.erro) erros.param = "Parâmetro faltando no cadastro: o preço está zerado e a cotação não pode ser salva.";
  // Textos da volumetria (SD11): só exibição, números vindos de calc/params.
  const pv0 = r.vivos?.params ?? {};
  let rot: ReturnType<typeof rotulosJanela> | null = null;
  let cap: ReturnType<typeof capacidadesExibidas> | null = null;
  try {
    rot = rotulosJanela({ janela: gates.janela, horasNoturnas: sdNum(pv0, "operacao.horasNoturnas"), inicioNoturno: sdNum(pv0, "operacao.janelaNoturnaInicio"), horasTurno: sdNum(pv0, "operacao.horasTurno"), diasUteis: sdNum(pv0, "operacao.diasUteis") });
    if (r.calc) cap = capacidadesExibidas({ capacidadeMensalFTE: r.calc.n1.capacidadeMensalFTE, diasUteis: sdNum(pv0, "operacao.diasUteis"), horasTurno: sdNum(pv0, "operacao.horasTurno"), horasNoturnas: sdNum(pv0, "operacao.horasNoturnas"), diasCorridos: sdNum(pv0, "operacao.diasCorridos") });
  } catch (e) { if (r.vivos) erros.param = (e as Error).message; }
  const vol = resumoVolumetria(efetivo, sites);
  const comercial = gates.janela === "Comercial", h24 = gates.janela === "24x7";
  const apoioDiurno = !cap ? undefined : h24
    ? `Coberto primeiro pelos turnos diurnos da escala 12x36 (${nInt(cap.diurnaPosto)} chamados/mês por posto). O que sobrar vira reforço 8x5.`
    : `Dividido pela capacidade de ${nInt(cap.porFTE)} chamados/mês por FTE em jornada 8x5.`;
  const apoioNoturno = h24 ? (cap ? `Dimensiona a escala 12x36. Cada posto cobre ${nInt(cap.noturnaPosto)} chamados/mês de madrugada.` : undefined)
    : "Absorvido pelo time 8x5 do horário comercial: fica na fila até abrir e custa o mesmo por chamado que o volume diurno.";
  const AVISO_COMERCIAL = "⚠ Fora do escopo: a janela Comercial não cobre madrugada. Este volume não é atendido nem custeado. Para incluí-lo, mude a janela para Estendida ou 24x7.";
  const pctN2 = Math.round(gates.percEscalonamentoN2 * 100 * 100) / 100;
  const ver = (k: string) => (tentou ? erros[k] : undefined);

  const gravar = async (comoNova: boolean) => {
    setTentou(true);
    const msgs = Object.values(erros);
    if (msgs.length) return toast.error(msgs[0]);
    setSalvando(true);
    try {
      // Gates brutos: a cotação reabre como foi montada e os avisos de descarte continuam visíveis.
      const payload = payloadCongeladoSd({ gates, sites, config }, r, user?.email ?? user?.id ?? "", comoNova ? 0 : atual.snapshot?.versao ?? 0);
      const res = await cot.salvar(comoNova ? null : atual.id, atual.nome.trim(), atual.cliente.trim(), payload, atual);
      setAtual({ ...atual, id: res.id, codigo: res.codigo ?? atual.codigo, snapshot: payload.snapshot });
      toast.success(comoNova ? `Nova cotação ${res.codigo ?? ""} salva` : "Cotação salva");
    } catch (e) { toast.error((e as Error).message); } finally { setSalvando(false); }
  };
  const nova = () => {
    if (!confirm("Começar uma nova cotação? O que já foi salvo continua em Cotações.")) return;
    setGates(GATES_PADRAO); setConfig(CONFIG_SD_PADRAO); setSites([]); setAtual(COTACAO_SD_VAZIA); setTentou(false);
  };
  const Btn = ({ onClick, icon: Icon, children, variant = "default" as const }: { onClick: () => void; icon: typeof Save; children: React.ReactNode; variant?: "default" | "outline" }) => {
    const b = <Button size="sm" variant={variant} onClick={onClick} disabled={!podeSalvar || salvando}><Icon className="h-4 w-4 mr-1" />{children}</Button>;
    if (podeSalvar) return b;
    return <Tooltip><TooltipTrigger asChild><span tabIndex={0}>{b}</span></TooltipTrigger><TooltipContent>{SEM_PERMISSAO}</TooltipContent></Tooltip>;
  };

  return (
    <TooltipProvider>
      <div className="space-y-4">
        <header className="border-b pb-4 space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-[11px] rounded-sm bg-muted px-2 py-1 shrink-0">{atual.codigo || "Nova cotação"}</span>
            <div className="min-w-0 flex-1 basis-48 space-y-1">
              <h1 className="text-lg font-semibold break-words">{atual.cliente || "Configurador"} <span className="text-sm font-normal text-muted-foreground">{atual.nome}</span></h1>
              <p className="text-xs text-muted-foreground break-words">GC: {atual.gerenteConta || "—"} · BU: {atual.especialistaBU || "—"} · SF: {atual.salesforce || "—"}</p>
            </div>
            <Sheet>
              <SheetTrigger asChild><Button size="sm" variant="outline"><Pencil className="h-4 w-4 mr-1" />Dados da cotação</Button></SheetTrigger>
              <SheetContent className="overflow-y-auto w-full sm:max-w-md">
                <SheetHeader><SheetTitle>Dados da cotação</SheetTitle><SheetDescription>Identificação comercial</SheetDescription></SheetHeader>
            <div className="grid gap-3 pt-6">
              <Campo label="Nome da cotação" erro={ver("nome")}><Input value={atual.nome} onChange={(e) => setA({ nome: e.target.value })} /></Campo>
              <Campo label="Cliente" erro={ver("cliente")}><Input value={atual.cliente} onChange={(e) => setA({ cliente: e.target.value })} /></Campo>
              <Campo label="Gerente de Conta"><Input value={atual.gerenteConta ?? ""} onChange={(e) => setA({ gerenteConta: e.target.value })} /></Campo>
              <Campo label="Especialista da BU"><Input value={atual.especialistaBU ?? ""} onChange={(e) => setA({ especialistaBU: e.target.value })} /></Campo>
              <Campo label="No. Oportunidade Sales Force"><Input value={atual.salesforce ?? ""} onChange={(e) => setA({ salesforce: e.target.value })} /></Campo>
              <Campo label="Arquiteto BU"><Input value={atual.arquitetoBU ?? ""} onChange={(e) => setA({ arquitetoBU: e.target.value })} /></Campo>
            </div>

              </SheetContent>
            </Sheet>
            <Btn onClick={() => gravar(false)} icon={Save}>Salvar</Btn>
            <Btn onClick={() => gravar(true)} icon={Copy} variant="outline">Salvar como nova</Btn>
            <Button size="sm" variant="outline" onClick={nova}><FilePlus2 className="h-4 w-4 mr-1" />Nova cotação</Button>
          </div>
          {tentou && Object.values(erros).length > 0 && <div role="alert" className="text-xs text-destructive space-y-1">{Object.values(erros).map((erro) => <p key={erro}>{erro}</p>)}</div>}
        </header>

        <AlertasSd r={r} gates={gates} sites={sites} />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Perfil do atendimento</CardTitle></CardHeader>
              <CardContent className="grid gap-4">
                <Campo label="Gate 1 — Modalidade"><Sel label="Gate 1 — Modalidade" value={m} onChange={(v) => set({ modalidade: v })} opcoes={[["Remoto", "Remoto"], ["Presencial", "Presencial"], ["Hibrido", "Híbrido"]]} /></Campo>
                {remoto ? (
                  <Campo label="Gate 1B — Exclusividade do time" apoio="Time dedicado tem fila exclusiva do cliente — o dimensionamento passa a respeitar o piso de Erlang C e não há diluição de pico entre clientes.">
                    <Sel label="Gate 1B — Exclusividade do time" value={gates.exclusividade} onChange={(v) => set({ exclusividade: v })} opcoes={[["Compartilhado", "Compartilhado"], ["Dedicado", "Dedicado"]]} />
                  </Campo>
                ) : (
                  <CampoTravado label="Gate 1B — Exclusividade do time" motivo="Presencial e Híbrido são dedicados por construção.">
                    <Sel label="Gate 1B — Exclusividade do time" value="Dedicado" onChange={() => {}} disabled opcoes={[["Compartilhado", "Compartilhado"], ["Dedicado", "Dedicado"]]} />
                  </CampoTravado>
                )}
                <Campo label="Gate 2 — Tipo de ITSM"><Sel label="Gate 2 — Tipo de ITSM" value={gates.itsm} onChange={(v) => set({ itsm: v })} opcoes={[["Selbetti", "Selbetti"], ["Cliente integrado", "Cliente integrado"], ["Cliente sem integracao", "Cliente sem integração"]]} /></Campo>
                <Campo label="Gate 3 — Janela de cobertura" apoio="Comercial não cobre madrugada · Estendida absorve a madrugada no mesmo time 8x5 · 24x7 abre escala 12x36.">
                  <Sel label="Gate 3 — Janela de cobertura" value={gates.janela} onChange={(v) => set({ janela: v })} opcoes={[["Comercial", "Comercial"], ["Estendida", "Estendida"], ["24x7", "24x7"]]} />
                </Campo>
                <Campo label="Gate — Tipo de operação" apoio="Define o % do volume concentrado na hora de pico, usado pelo Erlang C. O AHT é o mesmo nos três perfis hoje.">
                  <Sel label="Gate — Tipo de operação" value={gates.tipoOperacao} onChange={(v) => set({ tipoOperacao: v })} opcoes={[["Varejo", "Varejo"], ["Industria", "Indústria"], ["Servicos", "Serviços"]]} />
                </Campo>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Volumetria de chamados remotos</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="rounded-md bg-muted/50 p-2 text-xs space-y-0.5" data-testid="sd-resumo-volumetria">
                  <p><span className="font-semibold">Total do contrato: {nInt(vol.total)} chamados/mês</span>{cap && <span className="text-muted-foreground"> · capacidade de {nInt(cap.porFTE)}/mês por FTE</span>}</p>
                  <p className="text-muted-foreground">Remoto {nInt(vol.remoto)}{efetivo.presencialAtivo && <> · <Link to={`${SD_BASE}/sites`} className="text-primary hover:underline">Campo {nInt(vol.campo)} em {vol.sitesComVolume} site{vol.sitesComVolume === 1 ? "" : "s"} →</Link></>}</p>
                  {vol.madrugadaFora > 0 && <p className="text-amber-700 dark:text-amber-400">{nInt(vol.madrugadaFora)} chamados de madrugada estão fora deste total.</p>}
                </div>
                <div className="grid gap-4">
                  {presencial ? (
                    <CampoTravado label={`Gate 4 — Chamados remotos/mês · ${rot?.diurno ?? "diurno"}`} motivo="Presencial puro: todo o volume é cadastrado em Sites.">
                      <Input type="number" disabled value={efetivo.volumeDiurno} readOnly />
                    </CampoTravado>
                  ) : (
                    <Campo label={`Gate 4 — Chamados remotos/mês · ${rot?.diurno ?? "diurno"}`} apoio={apoioDiurno}>
                      <Input type="number" min={0} step={1} value={gates.volumeDiurno} onChange={(e) => set({ volumeDiurno: inteiro(e.target.value) })} />
                    </Campo>
                  )}
                  {presencial || comercial ? (
                    <CampoTravado label={`Gate 4 — Chamados remotos/mês · ${rot?.noturno ?? "noturno"}`} tom={presencial ? "neutro" : "aviso"}
                      motivo={presencial ? "Presencial puro: todo o volume é cadastrado em Sites." : AVISO_COMERCIAL}>
                      {/* Comercial: o valor digitado fica guardado no state e volta se a janela mudar. */}
                      <Input type="number" disabled readOnly value={presencial ? efetivo.volumeNoturno : gates.volumeNoturno} className="text-muted-foreground" />
                    </CampoTravado>
                  ) : (
                    <Campo label={`Gate 4 — Chamados remotos/mês · ${rot?.noturno ?? "noturno"}`} apoio={apoioNoturno}>
                      <Input type="number" min={0} step={1} value={gates.volumeNoturno} onChange={(e) => set({ volumeNoturno: inteiro(e.target.value) })} />
                    </Campo>
                  )}
                  <Campo label="Gate 5 — % dos chamados escalonados para N2"
                    apoio={`${pctN2.toLocaleString("pt-BR")}% de ${nInt(vol.baseN2)} = ${nInt(vol.chamadosN2)} chamados/mês no pool N2. A base é o volume total do contrato, remoto mais campo.`}>
                    {/* Tela em %, state em fração: o motor faz volume × fração. */}
                    <Input type="number" min={0} max={100} step={0.5} value={pctN2}
                      onChange={(e) => set({ percEscalonamentoN2: Math.min(100, Math.max(0, Number(e.target.value) || 0)) / 100 })} />
                  </Campo>
                </div>
                <p className="text-[11px] text-muted-foreground">O volume que exige técnico no local é cadastrado em Sites, é volume próprio e se soma a este — os dois nunca se conferem entre si.</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Módulos</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between gap-3"><Label htmlFor="sd-rotinas">Gate 8B — Rotinas preventivas</Label><Switch id="sd-rotinas" checked={gates.rotinasAtivo} onCheckedChange={(v) => set({ rotinasAtivo: v })} /></div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-3"><Label htmlFor="sd-presencial">Gate 9 — Atendimento presencial</Label>
                    <Switch id="sd-presencial" checked={efetivo.presencialAtivo} disabled={m !== "Hibrido"} onCheckedChange={(v) => set({ presencialAtivo: v })} /></div>
                  {m !== "Hibrido" && <p className="text-[11px] text-muted-foreground">{presencial ? "Obrigatório em modalidade Presencial." : "Atendimento presencial em contrato remoto entra como visitas agendadas."}</p>}
                  {efetivo.presencialAtivo && <Link to={`${SD_BASE}/sites`} className="inline-flex items-center gap-1 text-xs text-primary hover:underline"><MapPin className="h-3.5 w-3.5" /> Sites ({sites.length} cadastrado{sites.length === 1 ? "" : "s"})</Link>}
                </div>
                <Campo label="Gate — Ativos de microinformática gerenciados (endpoints)" apoio="Ferramenta de gestão do ativo: viabiliza o acesso remoto e o inventário automatizado. Precificada por faixas marginais sobre a quantidade, independente do volume de chamados.">
                  <Input type="number" min={0} step={1} value={gates.volumeEndpoints} onChange={(e) => set({ volumeEndpoints: inteiro(e.target.value) })} />
                </Campo>
                <Campo label="Gate — Visitas presenciais agendadas/mês" apoio="Visita agendada é complemento do atendimento remoto e não depende do Gate 9 nem de site cadastrado.">
                  <Input type="number" min={0} step={1} value={gates.visitasMes} onChange={(e) => set({ visitasMes: inteiro(e.target.value) })} />
                </Campo>
              </CardContent>
            </Card>
        </div>

        {r.calc && <PainelOperacional calc={r.calc} gates={gates} params={r.vivos.params} />}
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          {r.calc ? <ComposicaoTime calc={r.calc} gates={gates} params={r.vivos.params} /> : <div />}
          <div className="space-y-3 min-w-0 self-start">
            <Card className="border-2">
              <CardContent className="pt-5 space-y-3 text-sm">
                <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">Composição do valor total</p>
                <div className="grid grid-cols-2 gap-2">
                  <Mini icon={Wallet} l="Custo total" v={brl(r.custoTotal)} />
                  <Mini icon={Tag} l="Preço de venda" v={brl(r.precoVenda)} />
                  <Mini icon={Percent} l="Rentabilidade" v={pct2(r.margem)} />
                  <Mini icon={TrendingUp} l="Lucro" v={brl(lucro)} />
                </div>
                <div className="space-y-1 text-xs">
                  {r.blocos.length ? r.blocos.map((bl) => <LinhaR key={bl.id} l={bl.label} v={brl(bl.custo)} />)
                    : <p className="text-muted-foreground">Sem custo calculado.</p>}
                  <LinhaR l="Σ encargos sobre venda" v={pct2(sigma)} />
                </div>
                <div className="flex justify-between items-baseline border-t pt-3"><span className="font-semibold">Valor Total de Venda</span><span className="text-2xl font-bold tabular-nums">{brl(r.precoVenda)}</span></div>
                {parcelas.length > 0 && <PrecoClienteDetalhado parcelas={parcelas} />}
                {parcelas.length > 0 && <PrecoReformaInfo parcelas={parcelas} />}
                <div className="rounded-md bg-muted/50 p-2 text-[11px] text-muted-foreground space-y-0.5">
                  <p>Município {config.municipio} · rentabilidade alvo {pct2(r.margem)}</p>
                  <p>Comissão {pct2(b.comissaoPerc)} · IR/CSLL {pct2(b.irpjCsllPerc)} · <Link to={`${SD_BASE}/financeiro/impostos`} className="text-primary hover:underline">Alterar condições</Link></p>
                  {!produto && <p className="text-warning">Sem produto fiscal escolhido: impostos ainda não detalhados.</p>}
                </div>
                <Link to={`${SD_BASE}/financeiro`} className="text-xs text-primary hover:underline">Ver Resultado da Operação completo</Link>
                {approval.requiresApproval && <ApprovalBadge approval={approval} canRequest={!!atual.id} disabledReason={!atual.id ? "Salve a cotação primeiro" : undefined} />}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}

function Mini({ icon: I, l, v }: { icon: LucideIcon; l: string; v: string }) {
  return <div className="rounded-md border p-2"><p className="text-[11px] text-muted-foreground flex items-center gap-1"><I className="h-3 w-3" /> {l}</p><p className="font-semibold tabular-nums">{v}</p></div>;
}
function LinhaR({ l, v }: { l: string; v: string }) {
  return <div className="flex justify-between gap-2"><span className="text-muted-foreground">{l}</span><span className="tabular-nums">{v}</span></div>;
}
