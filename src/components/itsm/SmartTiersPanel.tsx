import { invEscopo, escopoEssencialAtivo, limitesHorasN3Operation, type EscopoGestao } from "@/lib/ambienteSelbetti";
import Can from "@/components/auth/Can";
import NovaPrecificacaoButton from "@/components/NovaPrecificacaoButton";
import PrecoClienteDetalhado from "@/components/PrecoClienteDetalhado";
import { horasN3DaRotina } from "@/lib/rotinasHoras";
import { useCatalogoDaCotacao } from "@/hooks/useCatalogoDaCotacao";
import { AjustesRotinaContext, AjusteRotinaBotao, ResumoAjustesRotinas } from "@/components/itsm/AjustesRotinaCotacao";
import { mesesDoPrazo } from "@/lib/prazoContrato";
import PrecoReformaInfo from "@/components/PrecoReformaInfo";
import { computeCustoObservabilidadeNiveis, obsEfetivos, obsHorasLimites } from "@/lib/custoObservabilidadeNiveis";
import { useCallback } from "react";
import { Link } from "react-router-dom";
import { NIVEL_INFO, NIVEIS_BASE, PISO_NIVEL_POR_CAMADA, nivelAbaixoDoPiso, type NivelObservabilidade } from "@/lib/custoObservabilidadeNiveis";
import { Switch } from "@/components/ui/switch";
import { isPresetActive } from "@/lib/activePreset";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Activity, Zap, Gauge, Building2, MapPin, ListChecks, Medal, Award, Trophy, Gem, Workflow } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useITSMContext } from "@/contexts/ITSMContext";
import { computeTierPricing, gerencialBucket } from "@/lib/tierPricing";
import { computeN3Distribution } from "@/lib/n3Distribution";
import { usePricingApproval } from "@/hooks/usePricingApproval";
import ApprovalBadge from "@/components/approval/ApprovalBadge";
import { formatBRL, formatNumber } from "@/hooks/useITSMCalculator";
import type { ITSMState } from "@/hooks/useITSMCalculator";
import { usePersistentState } from "@/hooks/usePersistentState";
import { useRotinasSelecao } from "@/hooks/useRotinasSelecao";
import {
  ROTINAS_DEFAULT,
  rotinaMultiplicador,
  COMPLEX_FLAG_KEYS,
  normalizeLegacyRotina,
  type ComplexFlags,
  type Rotina,
} from "@/data/rotinas";
import {
  GMUDS_DEFAULT,
  bucketGmuds,
  computeGmud,
  type Gmud,
  type GmudComputed,
} from "@/data/gmuds";
import { GitBranch } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Sliders } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  APPLIED_PROFILE_CHANGED_EVENT,
  fetchAppliedProfileFromDb,
  getAppliedProfile,
  type AppliedProfileInfo,
} from "@/lib/appliedProfile";

function useAppliedProfileBadge(): AppliedProfileInfo | null {
  const [info, setInfo] = useState<AppliedProfileInfo | null>(() => getAppliedProfile("smart-ito"));
  useEffect(() => {
    const handler = () => setInfo(getAppliedProfile("smart-ito"));
    window.addEventListener(APPLIED_PROFILE_CHANGED_EVENT, handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener(APPLIED_PROFILE_CHANGED_EVENT, handler);
      window.removeEventListener("storage", handler);
    };
  }, []);
  // Se localStorage estiver vazio (ex.: outro dispositivo), lê do banco
  // qual foi o último perfil aplicado por este usuário.
  useEffect(() => {
    if (info) return;
    let cancelled = false;
    (async () => {
      const remote = await fetchAppliedProfileFromDb("smart-ito");
      if (!cancelled && remote) setInfo(remote);
    })();
    return () => { cancelled = true; };
  }, [info]);
  return info;
}

function AppliedProfilePill() {
  const info = useAppliedProfileBadge();
  if (!info) return null;
  return (
    <div
      className="flex min-h-10 w-full min-w-0 items-center justify-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs text-muted-foreground"
      title="Perfil de parâmetros aplicado"
    >
      <Sliders className="h-3.5 w-3.5 shrink-0" />
      <span className="shrink-0 font-semibold text-foreground">Perfil ativo:</span>
      <span className="min-w-0 break-words font-semibold text-foreground">{info.name}</span>
    </div>
  );
}

// Normaliza rotinas de Sistema Operacional (Linux/Windows) para tratá-las como
// unitárias por ambiente, independente da oferta (Operation/Performance) ou
// complexidade (Padrão/Complexo). Gateia pelo inventário de Servidores.
function normalizeOsRotina(r: Rotina): Rotina {
  const normalized = normalizeLegacyRotina(r);
  const grupo = normalized.grupo.toLowerCase();
  const isOs = grupo.includes("sistema operacional");
  if (!isOs) return normalized;
  return { ...normalized, ativo: "Servidor", unidade: "Servidor (Ambiente)", abrangencia: "Ambiente" };
}

// Input numérico que aceita frações (ex.: 0,8 / 0.5) preservando o que o
// usuário digita até que o valor seja válido.
function FractionInput({
  value,
  onChange,
  className,
}: {
  value: number;
  onChange: (v: number) => void;
  className?: string;
}) {
  const [raw, setRaw] = useState<string>(value === 0 ? "" : String(value).replace(".", ","));
  return (
    <Input
      type="text"
      inputMode="decimal"
      value={raw}
      onChange={(e) => {
        const s = e.target.value;
        // Permite vazio, dígitos e vírgula/ponto durante digitação
        if (!/^[0-9]*[.,]?[0-9]*$/.test(s)) return;
        setRaw(s);
        const parsed = parseFloat(s.replace(",", "."));
        onChange(Number.isFinite(parsed) ? parsed : 0);
      }}
      onBlur={() => {
        if (raw === "" || raw === "," || raw === ".") setRaw("");
        else setRaw(String(parseFloat(raw.replace(",", "."))).replace(".", ","));
      }}
      className={className}
    />
  );
}

function ModeloObservabilidadeSelector() {
  const { state, update } = useITSMContext();
  const atual = state.modeloObservabilidade ?? "classico";
  const opts = [
    { id: "classico" as const, titulo: "Monitoramento clássico", desc: "Precificação por ponderação de ativos e faixas de volume. Modelo atual, usado nas precificações existentes." },
    { id: "niveis" as const, titulo: "Observabilidade em níveis (M1–M4)", desc: "Acrescenta nível de profundidade contratado e carga de coleta do ambiente (NVPS). Modelo novo." },
  ];
  const escolher = (id: "classico" | "niveis") => {
    if (id === atual) return;
    update("modeloObservabilidade", id);
    toast.info("O valor do monitoramento será recalculado por outra metodologia. Os dados do outro modelo foram preservados.");
  };
  return (
    <div className="space-y-2">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Modelo de observabilidade</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {opts.map((o) => (
          <button key={o.id} type="button" onClick={() => escolher(o.id)}
            className={`rounded-lg border p-3 text-left transition ${atual === o.id ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/50"}`}>
            <p className="text-xs font-semibold text-foreground">{o.titulo}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">{o.desc}</p>
          </button>
        ))}
      </div>
      {atual === "niveis" && (
        <p className="text-[11px] text-muted-foreground">
          Escolha o nível contratado nos quadros do Smart Monitor e Smart Flow. Limites dos sliders e custos unitários em{" "}
          <Link to="/niveis-observabilidade" className="text-primary hover:underline">Níveis de Observabilidade</Link>.
        </p>
      )}
    </div>
  );
}

const TIERS: {
  id: keyof ITSMState;
  label: string;
  icon: any;
  desc: string;
  available: boolean;
  alias: string;
  aliasIcon: any;
  aliasClass: string;
  selectedClass?: string;
}[] = [
  { id: "tierMonitor",     label: "Smart Monitor",     icon: Activity,   desc: "Monitoramento de ativos (Servidores, Rede, Firewall), direcionamento de chamados e atendimento N3 Opcional.",                   available: true,  alias: "Bronze",  aliasIcon: Medal,  aliasClass: "bg-gradient-to-r from-amber-600 to-orange-700 text-white",  selectedClass: "border-amber-400 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-800" },
  { id: "tierFlow",        label: "Smart Flow",        icon: Workflow,   desc: "Monitoramento integrado ao ITSM e execução das tarefas N1 documentadas pelo cliente (rotinas de até ~15 min), horas de automação e N3 opcionais.", available: true, alias: "Steel",   aliasIcon: Workflow, aliasClass: "bg-gradient-to-r from-sky-600 to-cyan-700 text-white",       selectedClass: "border-sky-400 bg-sky-50/70 dark:bg-sky-950/30 dark:border-sky-800" },
    { id: "tierOperation",   label: "Smart Operation",   icon: Zap,        desc: "Gestão de TI com N1/N2 e N3 em horas - rotinas preventivas básicas",             available: true,  alias: "Silver",  aliasIcon: Award,  aliasClass: "bg-gradient-to-r from-slate-400 to-zinc-500 text-white",     selectedClass: "border-slate-400 bg-slate-100/80 dark:bg-slate-800/40 dark:border-slate-600" },
   { id: "tierPerformance", label: "Smart Performance", icon: Gauge,      desc: "Rotinas preventivas e de complexidade · exige Smart Monitor + Operation", available: true, alias: "Gold",    aliasIcon: Trophy, aliasClass: "bg-gradient-to-r from-yellow-500 to-amber-600 text-yellow-950",  selectedClass: "border-yellow-400 bg-yellow-50/70 dark:bg-yellow-950/30 dark:border-yellow-800" },
  { id: "tierEnterprise",  label: "Smart Enterprise",  icon: Building2,  desc: "Em breve",                                                                available: false, alias: "Diamond", aliasIcon: Gem,    aliasClass: "bg-gradient-to-r from-cyan-400 to-sky-600 text-white" },
];

export default function SmartTiersPanel() {
  const { results, state, update, activePreset, extrasOperacionais } = useITSMContext();
  const sm = results.smartMonitor;
  const sfl = results.smartFlow;
  const obsNiveis = state.modeloObservabilidade === "niveis";
  // Totalizadores canônicos por camada (mesma fonte usada em Proposição,
  // Resumo de Cotação e Apresentação).
  const tierPricing = useMemo(
    () => computeTierPricing(state, results, extrasOperacionais),
    [state, results, extrasOperacionais],
  );
  const fatorVenda = tierPricing.fatorVenda;
  const toSell = (c: number) => c * fatorVenda;
  // === Observabilidade em níveis: sliders de horas e proxies (mesmo formato do clássico) ===
  const { min: obsHMin, max: obsHMax } = obsHorasLimites(state);
  const obsPMin = Math.max(0, state.obsQtdProxiesMin ?? 0);
  const obsPMax = Math.max(obsPMin + 1, state.obsQtdProxiesMax ?? 20);
  const { horas: obsHoras, proxies: obsProx } = obsEfetivos(state);
  const obsCustoHora = state.obsCustoHora ?? 90;
  const obsCustoProxy = state.obsCustoProxy ?? 35;
  const obsCalcView = useMemo(() => obsNiveis ? computeCustoObservabilidadeNiveis({
    inv: { qtdServidores: state.qtdServidores || 0, qtdBancosDados: state.qtdBancosDados || 0, qtdSistemas: state.qtdSistemas || 0, qtdAtivosRede: state.qtdAtivosRede || 0 },
    nivel: state.nivelObservabilidade ?? "M2",
    pesos: state.obsPesos, nvpsPorAtivo: state.obsNvpsPorAtivo, faixas: state.obsFaixas,
    niveis: state.obsNiveis, portes: state.obsPortes, nvpsMedido: state.obsNvpsMedido ?? 0,
  }) : null, [obsNiveis, state]);
  const obsNivelSelect = (camada: "Monitor" | "Flow") => {
    const nv = state.nivelObservabilidade ?? "M2";
    const dom = state.tierEnterprise ? "Enterprise" : state.tierPerformance ? "Performance" : state.tierOperation ? "Operation" : state.tierFlow ? "Flow" : camada;
    const piso = PISO_NIVEL_POR_CAMADA[dom];
    const abaixo = nivelAbaixoDoPiso(nv, piso);
    // M4 como base só existe em cotações antigas: o preço fica como está.
    const baseLegada = nv === "M4";
    const travado = baseLegada && isPresetActive();
    const idM4 = `obs-m4-apm-${camada}`;
    return (
      <div className="rounded-lg border bg-background px-3 py-2 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-[11px] font-semibold text-foreground">Nível de observabilidade (base)</Label>
          <Select value={nv} disabled={travado} onValueChange={(v) => update("nivelObservabilidade", v as NivelObservabilidade)}>
            <SelectTrigger className="h-8 w-[300px] text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {NIVEIS_BASE.map((n) => (
                <SelectItem key={n} value={n} className="text-xs">
                  {n} · {NIVEL_INFO[n].titulo}
                </SelectItem>
              ))}
              {baseLegada && (
                <SelectItem value="M4" disabled className="text-xs">M4 (legado — base sem monitoramento por UM)</SelectItem>
              )}
            </SelectContent>
          </Select>
        </div>
        <p className="text-[10px] text-muted-foreground">"{NIVEL_INFO[nv].pergunta}"</p>
        {baseLegada && (
          <p role="status" className="rounded border border-destructive/40 bg-destructive/5 px-2 py-1 text-[10px] text-foreground">
            Esta cotação usa M4 como nível de base, regra anterior. Ao salvar como nova, escolha a base (M1–M3) e marque M4 como adicional.
          </p>
        )}
        <div className="flex items-start justify-between gap-3 border-t pt-1.5">
          <div className="space-y-0.5">
            <Label htmlFor={idM4} className="text-[11px] font-semibold text-foreground">M4 · Observabilidade Avançada & APM (adicional)</Label>
            <p className="text-[10px] text-muted-foreground">
              Transversal: disponível em qualquer camada. Precificado à parte, fora do valor por UM. Não altera o custo de monitoramento da base.
            </p>
          </div>
          <Switch id={idM4} checked={!!state.obsM4Apm} onCheckedChange={(v) => update("obsM4Apm", v)} />
        </div>
        {obsCalcView && (
          <div className="grid grid-cols-3 gap-2 pt-1 border-t">
            <div><p className="text-[10px] text-muted-foreground">NVPS {obsCalcView.nvpsOrigem === "medido" ? "medido" : "calculado"}</p><p className="text-xs font-semibold">{formatNumber(obsCalcView.nvpsPrevisto)} · {obsCalcView.porte.nome}</p></div>
            <div><p className="text-[10px] text-muted-foreground">UM total</p><p className="text-xs font-semibold">{formatNumber(obsCalcView.umTotal)}</p></div>
            <div><p className="text-[10px] text-muted-foreground">Preço médio / UM</p><p className="text-xs font-semibold">{formatBRL(toSell(obsCalcView.custoMedioPorUM))}</p></div>
          </div>
        )}
        {abaixo && <p className="text-[10px] font-medium text-destructive">Abaixo do piso mínimo ({piso}) para Smart {dom}.</p>}
      </div>
    );
  };
  const obsHorasCard = (disabled: boolean) => (
    <div className={`rounded border px-2 py-1.5 space-y-1.5 ${disabled ? "opacity-50 bg-muted/30" : "bg-background"}`}>
      <div className="flex items-center justify-between">
        <Label className="text-[11px] text-muted-foreground">Automação / Manutenção ({formatBRL(toSell(obsCustoHora))}/h)</Label>
        <span className="text-xs font-semibold">{formatNumber(obsHoras)}h · {formatBRL(toSell(obsHoras * obsCustoHora))}</span>
      </div>
      <Slider value={[obsHoras]} onValueChange={([v]) => update("obsHorasManutencao", v)} min={obsHMin} max={obsHMax} step={1} disabled={disabled} />
    </div>
  );
  const obsProxiesCard = (disabled: boolean) => (
    <div className={`rounded border px-2 py-1.5 space-y-1.5 ${disabled ? "opacity-50 bg-muted/30" : "bg-background"}`}>
      <div className="flex items-center justify-between">
        <Label className="text-[11px] text-muted-foreground">Proxys ({formatBRL(toSell(obsCustoProxy))}/proxy)</Label>
        <span className="text-xs font-semibold">{obsProx} · {formatBRL(toSell(obsProx * obsCustoProxy))}</span>
      </div>
      <Slider value={[obsProx]} onValueChange={([v]) => update("obsQtdProxies", v)} min={obsPMin} max={obsPMax} step={1} disabled={disabled} />
    </div>
  );

  const catCot = useCatalogoDaCotacao();
  const rotinas = catCot.rotinas;
  const ajustesRotinaCtx = useMemo(
    () => ({ porId: new Map(catCot.rotinas.map((x) => [x.id, x])), ajustes: catCot.ajustes, ajustarRotina: catCot.ajustarRotina }),
    [catCot.rotinas, catCot.ajustes, catCot.ajustarRotina],
  );
  const gmudsOffSet = useMemo(() => new Set(catCot.ajustes.gmudsOff), [catCot.ajustes.gmudsOff]);
  const normalizedRotinas = useMemo(() => rotinas.map(normalizeLegacyRotina), [rotinas]);
  // Seleção manual: quais rotinas do catálogo entram nesta precificação.
  const { offSet: rotinasOffSet, isOff: rotinaOff, toggle: toggleRotina, setOff: setRotinasOff } = useRotinasSelecao();
  // Ativa/desativa em lote todas as rotinas de um quadro.
  const toggleRotinasEmLote = useCallback(
    (ids: string[], ativar: boolean) => {
      setRotinasOff((prev) => {
        const set = new Set(prev ?? []);
        for (const id of ids) {
          if (ativar) set.delete(id);
          else set.add(id);
        }
        return Array.from(set);
      });
    },
    [setRotinasOff],
  );
  // Lista completa do catálogo; GMUDs desligadas aparecem riscadas e saem do total.
  const gmuds = catCot.gmudsCatalogo;
  // Distribuição das horas N3 / Automação entre TAM / Owner / Livre.
  // Persistimos o VOLUME de horas (absoluto) — ao alterar o total N3, o volume
  // alocado a TAM/Owner é preservado (o % é recalculado). O % permanece só como
  // visualização derivada.
  const horasTotaisN3 = state.horasN3Mensais || 0;
  const [n3AllocHoras, setN3AllocHoras] = usePersistentState<[number, number]>(
    "gestao-ti:smartPerf:n3AllocHoras",
    [0, 0],
  );
  // Migração one-shot: se ainda não há alocação em horas mas existe a antiga
  // distribuição percentual, converte usando o total N3 corrente.
  useEffect(() => {
    try {
      if (typeof window === "undefined") return;
      const hasNew = window.localStorage.getItem("gestao-ti:smartPerf:n3AllocHoras");
      const legacy = window.localStorage.getItem("gestao-ti:smartPerf:n3Cortes");
      if (!hasNew && legacy && horasTotaisN3 > 0) {
        const parsed = JSON.parse(legacy);
        if (Array.isArray(parsed) && parsed.length === 2) {
          const [t, o] = parsed as [number, number];
          const tamH = Math.round((horasTotaisN3 * (t || 0)) / 100);
          const ownerH = Math.round((horasTotaisN3 * Math.max(0, (o || 0) - (t || 0))) / 100);
          setN3AllocHoras([tamH, ownerH]);
        }
      }
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const rawTam = Math.max(0, n3AllocHoras[0] || 0);
  const rawOwner = Math.max(0, n3AllocHoras[1] || 0);
  const horasTam = Math.min(rawTam, horasTotaisN3);
  const horasOwner = Math.min(rawOwner, Math.max(0, horasTotaisN3 - horasTam));
  const pctTam = horasTotaisN3 > 0 ? (horasTam / horasTotaisN3) * 100 : 0;
  const pctOwner = horasTotaisN3 > 0 ? (horasOwner / horasTotaisN3) * 100 : 0;
  const pctLivre = Math.max(0, 100 - pctTam - pctOwner);
  const setHorasTam = (value: number) => {
    const v = Math.max(0, Math.min(horasTotaisN3 - horasOwner, Math.round(value)));
    setN3AllocHoras([v, horasOwner]);
  };
  const setHorasOwner = (value: number) => {
    const v = Math.max(0, Math.min(horasTotaisN3 - horasTam, Math.round(value)));
    setN3AllocHoras([horasTam, v]);
  };
  // Horas consumidas pelo atendimento de chamados N3 (do funil)
  const horasChamadosN3 = results.horasAtendimentoN3 || 0;
  const pctChamadosN3 = horasTotaisN3 > 0 ? (horasChamadosN3 / horasTotaisN3) * 100 : 0;

  // Horas de Melhoria (subdivide o resíduo "Horas Técnicas" sem alterar custos)
  const [horasMelhoriaOp, setHorasMelhoriaOp] = usePersistentState<number>(
    "gestao-ti:smartOp:horasMelhoria",
    0,
  );
  const [horasMelhoriaPerf, setHorasMelhoriaPerf] = usePersistentState<number>(
    "gestao-ti:smartPerf:horasMelhoria",
    0,
  );

  // Quando uma camada é ativada, garante que os campos controlados por slider
  // partam imediatamente do valor mínimo configurado (em vez de permanecerem
  // em 0 — o que faz o cálculo ignorar o mínimo até o usuário mover o slider).
  useEffect(() => {
    if (!state.tierMonitor) return;
    if ((state.horasN3MonitorManut || 0) < (state.horasN3MonitorManutMin || 0)) {
      update("horasN3MonitorManut", state.horasN3MonitorManutMin as any);
    } else if (state.horasN3MonitorManutMax != null && (state.horasN3MonitorManut || 0) > state.horasN3MonitorManutMax) {
      update("horasN3MonitorManut", state.horasN3MonitorManutMax as any);
    }
    if ((state.horasN3Monitor || 0) < (state.horasN3MonitorMin || 0)) {
      update("horasN3Monitor", state.horasN3MonitorMin as any);
    } else if (state.horasN3MonitorMax != null && (state.horasN3Monitor || 0) > state.horasN3MonitorMax) {
      update("horasN3Monitor", state.horasN3MonitorMax as any);
    }
    if ((state.qtdProxysMonitor || 0) < 1) {
      update("qtdProxysMonitor", 1 as any);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.tierMonitor, state.horasN3MonitorManutMin, state.horasN3MonitorMin, state.horasN3MonitorManutMax, state.horasN3MonitorMax]);

  useEffect(() => {
    if (!state.tierFlow) return;
    if ((state.horasN3FlowManut || 0) < (state.horasN3FlowManutMin || 0)) {
      update("horasN3FlowManut", state.horasN3FlowManutMin as any);
    } else if (state.horasN3FlowManutMax != null && (state.horasN3FlowManut || 0) > state.horasN3FlowManutMax) {
      update("horasN3FlowManut", state.horasN3FlowManutMax as any);
    }
    if ((state.horasN3Flow || 0) < (state.horasN3FlowMin || 0)) {
      update("horasN3Flow", state.horasN3FlowMin as any);
    } else if (state.horasN3FlowMax != null && (state.horasN3Flow || 0) > state.horasN3FlowMax) {
      update("horasN3Flow", state.horasN3FlowMax as any);
    }
    if ((state.qtdProxysFlow || 0) < 1) {
      update("qtdProxysFlow", 1 as any);
    } else if ((state.qtdProxysFlow || 0) > Math.max(1, state.qtdProxysMonitorMax || 1)) {
      update("qtdProxysFlow", Math.max(1, state.qtdProxysMonitorMax || 1) as any);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.tierFlow, state.horasN3FlowManutMin, state.horasN3FlowMin, state.horasN3FlowManutMax, state.horasN3FlowMax, state.qtdProxysMonitorMax]);

  // Escopo Essencial (ambiente Selbetti + Operation): teto de camadas e faixa própria de horas N3.
  const essencialAtivo = escopoEssencialAtivo(state);
  const limN3Op = limitesHorasN3Operation(state);
  useEffect(() => {
    if (!state.tierOperation || state.tierPerformance) return;
    const h = state.horasN3Mensais || 0;
    if (h < (limN3Op.min || 0)) update("horasN3Mensais", limN3Op.min as any);
    // O máximo só é imposto no Essencial; no Completa vale a regra de sempre.
    else if (essencialAtivo && h > limN3Op.max) update("horasN3Mensais", limN3Op.max as any);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.tierOperation, state.tierPerformance, limN3Op.min, limN3Op.max, essencialAtivo]);
  const escolherEscopo = (v: EscopoGestao) => {
    update("escopoGestao", v);
    const lim = limitesHorasN3Operation({ ...state, escopoGestao: v });
    const h = state.horasN3Mensais || 0;
    if (v === "essencial") {
      // Teto do Essencial: Performance e Enterprise saem (e não voltam sozinhos).
      if (state.tierPerformance) update("tierPerformance", false as any);
      if (state.tierEnterprise) update("tierEnterprise", false as any);
    }
    const alvo = Math.min(lim.max, Math.max(lim.min, h));
    if (alvo !== h) update("horasN3Mensais", alvo as any);
  };

  useEffect(() => {
    if (!state.tierPerformance) return;
    if ((state.horasN3Mensais || 0) < (state.horasN3PerformanceMin || 0)) {
      update("horasN3Mensais", state.horasN3PerformanceMin as any);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.tierPerformance, state.horasN3PerformanceMin]);

  const inv = {
    qtdServidores: state.qtdServidores,
    qtdAtivosRede: state.qtdAtivosRede,
    qtdBancosDados: state.qtdBancosDados,
    qtdSistemas: state.qtdSistemas,
    qtdAmbientesCloud: state.qtdAmbientesCloud ?? 0,
    ...invEscopo(state),
  };
  const complexFlags: ComplexFlags = {
    complexVirtualizacaoCluster: state.complexVirtualizacaoCluster,
    complexBancoDadosHA: state.complexBancoDadosHA,
    complexFirewallHA: state.complexFirewallHA,
    complexMultiSites: state.complexMultiSites,
    complexSiteBackup: state.complexSiteBackup,
    complexHibridoCloudOnPrem: state.complexHibridoCloudOnPrem,
    complexOperacao24x7: state.complexOperacao24x7,
    complexErpMercado: state.complexErpMercado,
  };
  const algumComplexAtivo = COMPLEX_FLAG_KEYS.some((k) => complexFlags[k]);

  const hasInfraInventory =
    (inv.qtdServidores || 0) + (inv.qtdAtivosRede || 0) +
    (inv.qtdBancosDados || 0) + (inv.qtdSistemas || 0) > 0;

  // Custo médio por chamado de rotina ponderado pela escala de rotinas
  // (independente do funil de chamados de usuários/infra).
  const custoChN3Mix = state.tempoMedioChamadoN3 * state.valorHoraN3;
  const somaRotina = (state.percRotinaN1 + state.percRotinaN2 + state.percRotinaN3) || 100;
  const wRotN1 = state.percRotinaN1 / somaRotina;
  const wRotN2 = state.percRotinaN2 / somaRotina;
  const wRotN3 = state.percRotinaN3 / somaRotina;
  const custoPorChamadoMix =
    wRotN1 * results.custoPorChamadoN1 +
    wRotN2 * results.custoPorChamadoN2 +
    wRotN3 * custoChN3Mix;

  // Última camada ativa (ordem Monitor → Flow → Operation → Performance → Enterprise).
  // O quadro de "Rotinas Gerenciais Selbetti" (oferta "Todos") é exibido
  // apenas na camada dominante — mas seu custo é cobrado em separado e NÃO
  // consome as horas selecionadas pelos sliders.
  const dominantTierKey: "Monitor" | "Flow" | "Operation" | "Performance" | "Enterprise" | null =
    state.tierEnterprise ? "Enterprise"
    : state.tierPerformance ? "Performance"
    : state.tierOperation ? "Operation"
    : state.tierFlow ? "Flow"
    : state.tierMonitor ? "Monitor"
    : null;

  const rotinasOperation = useMemo(() => {
    const items = normalizedRotinas
      .filter((r) => r.oferta === "Operation" && !r.gerencial)
      .map((r) => {
        const rotina = normalizeOsRotina(r);
        const mult = rotinaMultiplicador(rotina, inv, complexFlags);
        const demanda = r.chamadosMes * mult;
        const cac = r.cac * mult;
        const fatorAuto = r.automacao
          ? Math.max(0, Math.min(100, state.percCustoRotinaAutomatizada ?? 100)) / 100
          : 1;
        const usaHoras = !!(r.horasExecucao && r.horasExecucao > 0);
        // Horas cheias consumidas do pacote; automação reduz só o custo.
        const horasMes = horasN3DaRotina(r, demanda);
        const custo = usaHoras
          ? demanda * (r.horasExecucao || 0) * fatorAuto * state.valorHoraN3
          : demanda * custoPorChamadoMix * fatorAuto;
        const venda = toSell(custo);
        return { id: r.id, grupo: r.grupo, rotina: r.rotina, automacao: r.automacao, off: rotinaOff(r.id), demanda, horasMes, cac, custo, venda };
      })
      .filter((i) => i.demanda > 0)
      .sort((a, b) => a.grupo.localeCompare(b.grupo, "pt-BR") || a.rotina.localeCompare(b.rotina, "pt-BR"));

    const totals = items.reduce(
      (acc, i) => {
        if (i.off) return acc;
        acc.demanda += i.demanda;
        acc.horasMes += i.horasMes;
        acc.cac += i.cac;
        acc.custo += i.custo;
        acc.venda += i.venda;
        return acc;
      },
      { demanda: 0, horasMes: 0, cac: 0, custo: 0, venda: 0 },
    );
    return { items, totals };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [normalizedRotinas, state, results, fatorVenda, rotinasOffSet]);

  const buildPerformance = (complexidade: "Padrão" | "Complexo") => {
    const isComplex = complexidade === "Complexo";
    const items = normalizedRotinas
      .filter((r) => r.oferta === "Performance" && !r.gerencial && (r.complexidade ?? "Padrão") === complexidade)
      .map((r) => {
        const rotina = normalizeOsRotina(r);
        const mult = rotinaMultiplicador(rotina, inv, complexFlags);
        const demanda = r.chamadosMes * mult;
        const cac = r.cac * mult;
        const fatorAuto = r.automacao
          ? Math.max(0, Math.min(100, state.percCustoRotinaAutomatizada ?? 100)) / 100
          : 1;
        const usaHoras = !!(r.horasExecucao && r.horasExecucao > 0);
        const horas = r.horasExecucao ?? 0;
        const horasMes = horasN3DaRotina(r, demanda);
        const custo = usaHoras
          ? demanda * horas * state.valorHoraN3 * fatorAuto
          : demanda * custoPorChamadoMix * fatorAuto;
        const venda = toSell(custo);
        return { id: r.id, grupo: r.grupo, rotina: r.rotina, automacao: r.automacao, off: rotinaOff(r.id), demanda, horas, horasMes, cac, custo, venda };
      })
      .filter((i) => i.demanda > 0)
      .sort((a, b) => a.grupo.localeCompare(b.grupo, "pt-BR") || a.rotina.localeCompare(b.rotina, "pt-BR"));
    const totals = items.reduce(
      (acc, i) => {
        if (i.off) return acc;
        acc.demanda += i.demanda;
        acc.horasMes += i.horasMes;
        acc.cac += i.cac;
        acc.custo += i.custo;
        acc.venda += i.venda;
        return acc;
      },
      { demanda: 0, horasMes: 0, cac: 0, custo: 0, venda: 0 },
    );
    return { items, totals, isComplex };
  };

  const rotinasPerfPadrao = useMemo(
    () => buildPerformance("Padrão"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedRotinas, state, results, fatorVenda, rotinasOffSet],
  );
  const rotinasPerfComplexo = useMemo(
    () => buildPerformance("Complexo"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedRotinas, state, results, fatorVenda, rotinasOffSet],
  );

  // Builder genérico para rotinas vinculadas a uma camada específica
  // (Monitor / Flow / Enterprise) — apenas rotinas técnicas preventivas.
  const buildLayerRotinas = (camada: "Monitor" | "Flow" | "Enterprise") => {
    const items = normalizedRotinas
      .filter((r) => r.oferta === camada && !r.gerencial)
      .map((r) => {
        const rotina = normalizeOsRotina(r);
        const mult = rotinaMultiplicador(rotina, inv, complexFlags);
        const demanda = r.chamadosMes * mult;
        const fatorAuto = r.automacao
          ? Math.max(0, Math.min(100, state.percCustoRotinaAutomatizada ?? 100)) / 100
          : 1;
        const custo = r.horasExecucao && r.horasExecucao > 0
          ? demanda * r.horasExecucao * state.valorHoraN3 * fatorAuto
          : demanda * custoPorChamadoMix * fatorAuto;
        const venda = toSell(custo);
        return { id: r.id, grupo: r.grupo, rotina: r.rotina, automacao: r.automacao, off: rotinaOff(r.id), demanda, custo, venda };
      })
      .filter((i) => i.demanda > 0)
      .sort((a, b) => a.grupo.localeCompare(b.grupo, "pt-BR") || a.rotina.localeCompare(b.rotina, "pt-BR"));
    const totals = items.reduce(
      (acc, i) => {
        if (i.off) return acc;
        acc.demanda += i.demanda;
        acc.custo += i.custo;
        acc.venda += i.venda;
        return acc;
      },
      { demanda: 0, custo: 0, venda: 0 },
    );
    return { items, totals };
  };
  const rotinasMonitor = useMemo(
    () => buildLayerRotinas("Monitor"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedRotinas, state, results, fatorVenda, rotinasOffSet],
  );
  const rotinasFlow = useMemo(
    () => buildLayerRotinas("Flow"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedRotinas, state, results, fatorVenda, rotinasOffSet],
  );

  // Rotinas Gerenciais Selbetti — precificadas em separado
  // e exibidas apenas na camada dominante. Não consomem as horas dos sliders.
  const rotinasGerenciais = useMemo(() => {
    const items = normalizedRotinas
      .filter((r) => r.gerencial)
      .map((r) => {
        const rotina = normalizeOsRotina(r);
        const mult = rotinaMultiplicador(rotina, inv, complexFlags);
        const demanda = r.chamadosMes * mult;
        const fatorAuto = r.automacao
          ? Math.max(0, Math.min(100, state.percCustoRotinaAutomatizada ?? 100)) / 100
          : 1;
        const horas = r.horasExecucao ?? 1;
        const custo = demanda * horas * state.valorHoraN3 * fatorAuto;
        const venda = toSell(custo);
        return { id: r.id, grupo: r.grupo, rotina: r.rotina, oferta: r.oferta, automacao: r.automacao, off: rotinaOff(r.id), demanda, custo, venda };
      })
      .filter((i) => i.demanda > 0)
      .sort((a, b) => a.grupo.localeCompare(b.grupo, "pt-BR") || a.rotina.localeCompare(b.rotina, "pt-BR"));
    const totals = items.reduce(
      (acc, i) => {
        if (i.off) return acc;
        acc.demanda += i.demanda;
        acc.custo += i.custo;
        acc.venda += i.venda;
        return acc;
      },
      { demanda: 0, custo: 0, venda: 0 },
    );
    return { items, totals };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [normalizedRotinas, state, results, fatorVenda, rotinasOffSet]);
  // Gerenciais agora são atribuídas à oferta vinculada de cada rotina,
  // não mais somadas todas na camada dominante.
  const gerenciaisEmCamada = (camada: "Monitor" | "Flow" | "Operation" | "Performance" | "Enterprise") => {
    // Bucket cumulativo (mesma regra dos relatórios): a gerencial é cobrada
    // na camada ativa mais baixa cuja ordem >= à oferta vinculada.
    const items = rotinasGerenciais.items.filter(
      (i) => gerencialBucket(state, (i.oferta as any) ?? "Operation") === camada,
    );
    const totals = items.reduce(
      (acc, i) => {
        if (i.off) return acc;
        acc.demanda += i.demanda;
        acc.custo += i.custo;
        acc.venda += i.venda;
        return acc;
      },
      { demanda: 0, custo: 0, venda: 0 },
    );
    return { items, totals };
  };
  const gerenciaisVendaIn = (camada: "Monitor" | "Flow" | "Operation" | "Performance" | "Enterprise") =>
    gerenciaisEmCamada(camada).totals.venda;

  // Horas equivalentes consumidas pelas rotinas em cada camada
  const horasRotinasMonitor = state.valorHoraN3 > 0 ? rotinasMonitor.totals.custo / state.valorHoraN3 : 0;
  const horasRotinasFlow = state.valorHoraN3 > 0 ? rotinasFlow.totals.custo / state.valorHoraN3 : 0;

  // Rotinas Performance consomem horas do pool N3 contratado (slider).
  // Convertemos o custo em horas equivalentes e abatemos do "Horas Técnicas".
  // Inclui também as rotinas de Operation (mesmo princípio: absorvidas pelo pool N3).
  const horasRotinasOperationN3 = state.valorHoraN3 > 0
    ? rotinasOperation.totals.custo / state.valorHoraN3
    : 0;
  const horasRotinasPerformanceN3 = state.valorHoraN3 > 0
    ? (rotinasPerfPadrao.totals.custo + rotinasPerfComplexo.totals.custo) / state.valorHoraN3
    : 0;
  const horasRotinasN3 = horasRotinasOperationN3 + horasRotinasPerformanceN3;
  // Regra: as horas N3 contratadas são consumidas, na ordem:
  // 1) Chamados  2) TAM  3) Owner  4) Rotinas Técnicas (Operation + Performance)
  // O que sobrar fica em "Horas Técnicas" (livre).
  const pctRotinasN3 = horasTotaisN3 > 0 ? (horasRotinasN3 / horasTotaisN3) * 100 : 0;
  const horasLivre = Math.max(0, horasTotaisN3 - horasChamadosN3 - horasTam - horasOwner - horasRotinasN3);
  const pctLivreReal = horasTotaisN3 > 0 ? (horasLivre / horasTotaisN3) * 100 : 0;
  const livreEstourado = horasChamadosN3 + horasTam + horasOwner + horasRotinasN3 > horasTotaisN3;

  // Mesma distribuição, mas para o pool N3 do Smart Operation (quando Performance está desativado).
  const horasLivreOperation = Math.max(0, horasTotaisN3 - horasChamadosN3 - horasRotinasOperationN3);
  const pctChamadosN3Op = horasTotaisN3 > 0 ? (horasChamadosN3 / horasTotaisN3) * 100 : 0;
  const pctRotinasN3Op = horasTotaisN3 > 0 ? (horasRotinasOperationN3 / horasTotaisN3) * 100 : 0;
  const pctLivreOperation = horasTotaisN3 > 0 ? (horasLivreOperation / horasTotaisN3) * 100 : 0;
  const livreOperationEstourado = horasChamadosN3 + horasRotinasOperationN3 > horasTotaisN3;

  // Subdivisão do resíduo entre "Horas de Melhoria" (configurável) e "Horas Técnicas" (sobra final).
  // Operation: prioridade Chamados → Rotinas → Melhoria → Técnicas
  const melhoriaOpHardMax = Math.max(0, Math.min(horasLivreOperation, state.horasMelhoriaOpMax ?? horasLivreOperation));
  const melhoriaOpHardMin = Math.max(0, Math.min(melhoriaOpHardMax, state.horasMelhoriaOpMin ?? 0));
  const horasMelhoriaOpClamped = Math.max(melhoriaOpHardMin, Math.min(melhoriaOpHardMax, Math.round(horasMelhoriaOp || 0)));
  const horasTecnicasOperation = Math.max(0, horasLivreOperation - horasMelhoriaOpClamped);
  const pctMelhoriaOp = horasTotaisN3 > 0 ? (horasMelhoriaOpClamped / horasTotaisN3) * 100 : 0;
  const pctTecnicasOp = horasTotaisN3 > 0 ? (horasTecnicasOperation / horasTotaisN3) * 100 : 0;

  // Performance: prioridade Chamados → Rotinas → TAM → Owner → Melhoria → Técnicas
  const melhoriaPerfHardMax = Math.max(0, Math.min(horasLivre, state.horasMelhoriaPerfMax ?? horasLivre));
  const melhoriaPerfHardMin = Math.max(0, Math.min(melhoriaPerfHardMax, state.horasMelhoriaPerfMin ?? 0));
  const horasMelhoriaPerfClamped = Math.max(melhoriaPerfHardMin, Math.min(melhoriaPerfHardMax, Math.round(horasMelhoriaPerf || 0)));
  const horasTecnicasPerf = Math.max(0, horasLivre - horasMelhoriaPerfClamped);
  const pctMelhoriaPerf = horasTotaisN3 > 0 ? (horasMelhoriaPerfClamped / horasTotaisN3) * 100 : 0;
  const pctTecnicasPerf = horasTotaisN3 > 0 ? (horasTecnicasPerf / horasTotaisN3) * 100 : 0;

  // Re-clampa horas de Melhoria quando a sobra muda (evita slider em valor inválido).
  useEffect(() => {
    if ((horasMelhoriaOp || 0) > melhoriaOpHardMax) {
      setHorasMelhoriaOp(melhoriaOpHardMax);
    } else if ((horasMelhoriaOp || 0) < melhoriaOpHardMin) {
      setHorasMelhoriaOp(melhoriaOpHardMin);
    }
  }, [melhoriaOpHardMin, melhoriaOpHardMax]);
  useEffect(() => {
    if ((horasMelhoriaPerf || 0) > melhoriaPerfHardMax) {
      setHorasMelhoriaPerf(melhoriaPerfHardMax);
    } else if ((horasMelhoriaPerf || 0) < melhoriaPerfHardMin) {
      setHorasMelhoriaPerf(melhoriaPerfHardMin);
    }
  }, [melhoriaPerfHardMin, melhoriaPerfHardMax]);


  const smMonitVenda = toSell(sm.custoMonitoramento);
  const smN3Venda = toSell(sm.custoN3);
  const smN3ManutVenda = toSell(sm.custoN3Manut);
  const smAtendentesVenda = toSell(sm.custoAtendentes);
  const smProxysVenda = toSell(sm.custoProxys);
  const smTotalVenda = tierPricing.venda.monitor + gerenciaisVendaIn("Monitor");
  // Smart Flow — venda
  const sflMonitVenda = toSell(sfl.custoMonitoramento);
  const sflN1Venda = toSell(sfl.custoN1Alocado);
  const sflN3Venda = toSell(sfl.custoN3);
  const sflN3ManutVenda = toSell(sfl.custoN3Manut);
  const sflProxysVenda = toSell(sfl.custoProxys);
  const sflTotalVenda = tierPricing.venda.flow + gerenciaisVendaIn("Flow");
  const operacaoCustoTotal = results.custoN1 + results.custoN2 + results.custoN3;

  // === GMUDs por camada ===
  const gmudInput = {
    custoPorChamadoN2: results.custoPorChamadoN2,
    tempoMedioChamadoN3: state.tempoMedioChamadoN3,
    valorHoraN3: state.valorHoraN3,
    percN2: state.percGmudN2 ?? 70,
    percN3: state.percGmudN3 ?? 30,
  };
  const gmudBuckets = useMemo(() => bucketGmuds(gmuds, { escopoEssencial: escopoEssencialAtivo(state) }), [gmuds, state]);
  const gmudOperation = useMemo(() => {
    const items = gmudBuckets.operation.map((g) => computeGmud(g, gmudInput));
    const totals = items.reduce(
      (acc, i) => {
        if (gmudsOffSet.has(i.id)) return acc;
        acc.chamados += i.chamadosMes;
        acc.horasN3 += i.horasN3;
        acc.custo += i.custo;
        return acc;
      },
      { chamados: 0, horasN3: 0, custo: 0 },
    );
    return { items, totals, venda: toSell(totals.custo) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gmudBuckets, results.custoPorChamadoN2, state.tempoMedioChamadoN3, state.valorHoraN3, state.percGmudN2, state.percGmudN3, fatorVenda, gmudsOffSet]);
  const gmudPerformance = useMemo(() => {
    const items = gmudBuckets.performance.map((g) => computeGmud(g, gmudInput));
    const totals = items.reduce(
      (acc, i) => {
        if (gmudsOffSet.has(i.id)) return acc;
        acc.chamados += i.chamadosMes;
        acc.horasN3 += i.horasN3;
        acc.custo += i.custo;
        return acc;
      },
      { chamados: 0, horasN3: 0, custo: 0 },
    );
    return { items, totals, venda: toSell(totals.custo) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gmudBuckets, results.custoPorChamadoN2, state.tempoMedioChamadoN3, state.valorHoraN3, state.percGmudN2, state.percGmudN3, fatorVenda, gmudsOffSet]);

  const smOperationVenda = state.tierOperation
    ? tierPricing.venda.operation + gerenciaisVendaIn("Operation")
    : 0;
  const smPerformanceVenda = state.tierPerformance
    ? tierPricing.venda.performance + gerenciaisVendaIn("Performance")
    : 0;
  // Soma canônica: idêntica a `results.precoVendaMensal`.
  const totalSelecionado =
    (state.tierMonitor ? smTotalVenda : 0) + (state.tierFlow ? sflTotalVenda : 0) + smOperationVenda + smPerformanceVenda;

  // ===== Metadados comerciais (para incluir no e-mail/página de aprovação) =====
  const [commercial, setCommercial] = useState<{
    client_name: string | null; quote_code: string | null; salesforce_code: string | null;
    account_manager: string | null; bu_specialist: string | null; bu_architect: string | null;
    contract_term: string | null; name: string | null;
  } | null>(null);
  useEffect(() => {
    let cancel = false;
    (async () => {
      if (!activePreset.activeId) { setCommercial(null); return; }
      const { data } = await supabase
        .from("pricing_presets")
        .select("name, client_name, quote_code, salesforce_code, account_manager, bu_specialist, bu_architect, contract_term")
        .eq("id", activePreset.activeId)
        .maybeSingle();
      if (!cancel) setCommercial((data as any) ?? null);
    })();
    return () => { cancel = true; };
  }, [activePreset.activeId]);

  const meses = mesesDoPrazo(commercial?.contract_term);
  const camadasAtivas = [
    state.tierMonitor && !state.tierFlow ? "Smart Monitor" : null,
    state.tierFlow ? "Smart Flow" : null,
    state.tierOperation ? "Smart Operation" : null,
    state.tierPerformance ? "Smart Performance" : null,
  ].filter(Boolean) as string[];
  const custoTotalMensal =
    (state.tierMonitor ? (sm?.total || 0) : 0) +
    (state.tierFlow ? (sfl?.total || 0) : 0) +
    (state.tierOperation ? (results.custoN1 + results.custoN2 + (state.tierPerformance ? 0 : results.custoN3)) : 0) +
    (state.tierPerformance ? results.custoN3 : 0);

  const approvalSummary = useMemo(() => ({
    cliente: commercial?.client_name ?? null,
    quote_code: commercial?.quote_code ?? null,
    salesforce_code: commercial?.salesforce_code ?? null,
    account_manager: commercial?.account_manager ?? null,
    bu_specialist: commercial?.bu_specialist ?? null,
    bu_architect: commercial?.bu_architect ?? null,
    contract_term: commercial?.contract_term ?? null,
    preset_name: commercial?.name ?? null,
    offering: "Smart ITO",
    camadas_ativas: camadasAtivas,
    preco_mensal: Number(totalSelecionado.toFixed(2)),
    custo_total: Number(custoTotalMensal.toFixed(2)),
    rentabilidade_pct: Number((state.lucroPerc ?? 0).toFixed(2)),
    rentabilidade_valor: Number((totalSelecionado * ((state.lucroPerc ?? 0) / 100)).toFixed(2)),
    comissao_pct: Number((state.comissaoPerc ?? 0).toFixed(2)),
    impostos_pct: Number(((state.pisPerc || 0) + (state.cofinsPerc || 0) + (state.issPerc || 0) + (state.irpjCsllPerc || 0)).toFixed(2)),
    meses,
    investimento_total: meses == null ? null : Number((totalSelecionado * meses).toFixed(2)),
  }), [commercial, camadasAtivas.join("|"), totalSelecionado, custoTotalMensal, state.lucroPerc, state.comissaoPerc, state.pisPerc, state.cofinsPerc, state.issPerc, state.irpjCsllPerc, meses]);

  const approval = usePricingApproval({
    offering: "smart-ito",
    targetType: "pricing_preset",
    targetId: activePreset.activeId ?? null,
    rentPct: Number(state.lucroPerc ?? 0),
    summary: approvalSummary,
  });

  // Camada mais alta ativa = dominante visual nos quadros de composição
  const dominantTier =
    state.tierEnterprise ? "tierEnterprise"
    : state.tierPerformance ? "tierPerformance"
    : state.tierOperation ? "tierOperation"
    : state.tierFlow ? "tierFlow"
    : state.tierMonitor ? "tierMonitor"
    : null;
  const dominantRing = (id: string) =>
    dominantTier === id ? "ring-2 ring-offset-2 ring-offset-background ring-current/40 shadow-lg" : "";

  // Em camadas superiores (Operation/Performance/Enterprise), os recursos
  // avulsos do Smart Monitor (horas N3 / Automação e atendentes no ITSM) são absorvidos
  // pela camada superior — desabilitamos os sliders e zeramos os valores.
  const monitorAdvanced = state.tierFlow || state.tierOperation || state.tierPerformance || state.tierEnterprise;
  const flowAdvanced = state.tierOperation || state.tierPerformance || state.tierEnterprise;
  useEffect(() => {
    if (!monitorAdvanced) return;
    if ((state.horasN3MonitorManut || 0) !== 0) update("horasN3MonitorManut", 0);
    if ((state.horasN3Monitor || 0) !== 0) update("horasN3Monitor", 0);
  }, [monitorAdvanced, state.horasN3MonitorManut, state.horasN3Monitor]);
  useEffect(() => {
    if (!flowAdvanced) return;
    if ((state.horasN3FlowManut || 0) !== 0) update("horasN3FlowManut", 0);
    if ((state.horasN3Flow || 0) !== 0) update("horasN3Flow", 0);
  }, [flowAdvanced, state.horasN3FlowManut, state.horasN3Flow]);

  return (
    <AjustesRotinaContext.Provider value={ajustesRotinaCtx}>
    <Card>
      <CardHeader className="pb-3">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(180px,auto)_minmax(0,1fr)_auto] lg:items-center">
          <CardTitle className="text-sm font-semibold">Camadas de Oferta</CardTitle>
          <div className="min-w-0">
            <AppliedProfilePill />
          </div>
          <Can permission="pricing.save_preset"><NovaPrecificacaoButton /></Can>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2 md:items-stretch [&>*]:min-w-0 [&>*>div]:w-full [&>*>div]:justify-center">
          <div
            className="flex h-10 w-full min-w-0 items-center justify-center gap-x-2 overflow-hidden rounded-lg border border-primary/30 bg-primary/5 px-3 py-0 text-xs"
            title="Rentabilidade aplicada"
          >
            <Label htmlFor="tiers-rent" className="m-0 shrink-0 text-xs font-semibold text-foreground">
              Rentabilidade:
            </Label>
            <Input
              id="tiers-rent"
              type="number"
              step={0.01}
              min={0}
              max={100}
              value={state.lucroPerc ?? 0}
              onChange={(e) => update("lucroPerc", parseFloat(e.target.value) || 0)}
              className="h-6 w-16 shrink-0 px-2 text-right text-xs tabular-nums"
            />
            <span className="shrink-0 font-semibold text-foreground">%</span>
            <span className="min-w-0 break-words border-l border-border/60 pl-2 text-muted-foreground">
              Com.: <span className="font-semibold text-primary tabular-nums">{(state.comissaoPerc ?? 0).toFixed(2)}%</span>
            </span>
          </div>
          <ApprovalBadge
            approval={approval}
            canRequest={!!activePreset.activeId}
            disabledReason={!activePreset.activeId ? "Salve a precificação primeiro" : undefined}
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <ModeloObservabilidadeSelector />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {TIERS.map((t) => {
            const Icon = t.icon;
            const isSel = !!state[t.id];
            // Bloqueios de dependência:
            // Cadeia de dependência: Monitor ← Flow ← Operation ← Performance
            // Uma camada fica bloqueada quando qualquer camada superior estiver ativa.
            const lockedDep =
              (t.id === "tierMonitor" && (state.tierFlow || state.tierOperation || state.tierPerformance)) ||
              (t.id === "tierFlow" && (state.tierOperation || state.tierPerformance)) ||
              (t.id === "tierOperation" && state.tierPerformance);
            const foraDoEssencial = essencialAtivo && (t.id === "tierPerformance" || t.id === "tierEnterprise");
            const locked = lockedDep || foraDoEssencial;
            return (
              <label
                key={t.id}
                title={foraDoEssencial ? "Indisponível no escopo Essencial. Use o escopo Completa." : undefined}
                className={`flex items-start gap-3 rounded-lg border p-3 transition-colors ${
                  t.available && !locked ? "cursor-pointer hover:bg-muted/40" : "opacity-70 cursor-not-allowed"
                } ${isSel ? (t.selectedClass ?? "border-primary bg-primary/5") : ""}`}
              >
                <Checkbox
                  checked={isSel}
                  disabled={!t.available || locked}
                  onCheckedChange={() => {
                    if (!t.available || locked) return;
                    const next = !isSel;
                    update(t.id, next as any);
                    // Smart Flow exige Smart Monitor ativo
                    if (t.id === "tierFlow" && next && !state.tierMonitor) {
                      update("tierMonitor", true as any);
                    }
                    // Smart Operation exige Smart Monitor + Smart Flow ativos
                    if (t.id === "tierOperation" && next) {
                      if (!state.tierMonitor) update("tierMonitor", true as any);
                      if (!state.tierFlow) update("tierFlow", true as any);
                    }
                    // Smart Performance exige Smart Monitor + Flow + Operation ativos
                    if (t.id === "tierPerformance" && next) {
                      // Essencial tem teto no Operation: com Performance, o escopo volta a Completa.
                      if (state.escopoGestao === "essencial") update("escopoGestao", "completa");
                      if (!state.tierMonitor) update("tierMonitor", true as any);
                      if (!state.tierFlow) update("tierFlow", true as any);
                      if (!state.tierOperation) update("tierOperation", true as any);
                      // Faixa de horas N3 / Automação conforme limites de Performance
                      if ((state.horasN3Mensais || 0) < state.horasN3PerformanceMin) update("horasN3Mensais", state.horasN3PerformanceMin as any);
                      if ((state.horasN3Mensais || 0) > state.horasN3PerformanceMax) update("horasN3Mensais", state.horasN3PerformanceMax as any);
                    }
                    // Ao desativar Performance, devolver faixa Operation
                    if (t.id === "tierPerformance" && !next) {
                      if ((state.horasN3Mensais || 0) > state.horasN3OperationMax) update("horasN3Mensais", state.horasN3OperationMax as any);
                      if ((state.horasN3Mensais || 0) < state.horasN3OperationMin) update("horasN3Mensais", state.horasN3OperationMin as any);
                    }
                  }}
                  className="mt-0.5"
                />
                <Icon className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold">{t.label}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {t.desc}
                    {locked && t.id === "tierMonitor" && " · obrigatório com Smart Flow"}
                    {locked && t.id === "tierFlow" && " · obrigatório com Smart Operation"}
                    {locked && t.id === "tierOperation" && " · obrigatório com Smart Performance"}
                    {foraDoEssencial && " · Indisponível no escopo Essencial. Use o escopo Completa."}
                  </p>
                </div>
                {t.alias && (() => {
                  const AliasIcon = t.aliasIcon;
                  return (
                    <div className={`ml-auto shrink-0 self-start inline-flex items-center gap-1 rounded-full px-2 py-0.5 shadow-sm ${isSel ? t.aliasClass : "bg-muted text-muted-foreground"}`}>
                      <AliasIcon className="h-3 w-3" strokeWidth={2.5} />
                      <span className="text-[9px] font-extrabold uppercase tracking-[0.18em]">{t.alias}</span>
                    </div>
                  );
                })()}
              </label>
            );
          })}
        </div>

        {state.tierMonitor && (
          <div className={`rounded-lg border border-amber-300 bg-amber-50/60 dark:bg-amber-950/20 dark:border-amber-800 p-4 space-y-3 ${dominantRing("tierMonitor")}`}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-foreground inline-flex items-center gap-2">
                Composição — Smart Monitor
                <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-600 to-orange-700 text-white px-2 py-0.5 shadow-sm">
                  <Medal className="h-3 w-3" strokeWidth={2.5} />
                  <span className="text-[9px] font-extrabold uppercase tracking-[0.18em]">Bronze</span>
                </span>
              </p>
              <span className="text-[11px] text-muted-foreground">
                {formatNumber(sm.ativos)} ativos · {formatNumber(sm.chamadosAtivos, 1)} ch/mês
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 text-xs">
              <div className={`flex justify-between rounded border px-2 py-1.5 ${monitorAdvanced ? "opacity-50 bg-muted/30" : "bg-background"}`}>
                <span className="text-muted-foreground">Monitoramento por ativo</span>
                <span className="font-semibold">{formatBRL(smMonitVenda)}</span>
              </div>
            </div>

            {!monitorAdvanced && (
              <div className="rounded border bg-background px-2 py-1.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-[11px] text-muted-foreground whitespace-nowrap">
                    ITSM a ser integrado
                  </Label>
                  <Select
                    value={state.itsmFlowSelected || ""}
                    onValueChange={(v) => update("itsmFlowSelected", v)}
                  >
                    <SelectTrigger className="h-7 text-xs w-[220px]">
                      <SelectValue placeholder="Selecione um ITSM" />
                    </SelectTrigger>
                    <SelectContent>
                      {(state.itsmFlowList ?? [])
                        .map((s) => s.trim())
                        .filter((s) => s.length > 0)
                        .map((itsm) => (
                        <SelectItem key={itsm} value={itsm} className="text-xs">
                          {itsm}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <p className="text-[10px] text-muted-foreground italic">
                  Lista configurada em Métricas e Parâmetros → Smart Monitor.
                </p>
              </div>
            )}
            {!monitorAdvanced && (
              <div className="rounded border bg-background px-2 py-2 space-y-1.5">
                <Label className="text-[11px] text-muted-foreground font-semibold">
                  Fonte da demanda de chamados
                </Label>
                <RadioGroup
                  value={state.demandSource ?? "inventario"}
                  onValueChange={(v) => update("demandSource", v as ITSMState["demandSource"])}
                  className="gap-1.5"
                >
                  <label className="flex items-start gap-2 cursor-pointer">
                    <RadioGroupItem value="inventario" id="ds-monitor-inv" className="mt-0.5" />
                    <span className="text-[11px] leading-tight">
                      <span className="font-semibold">Calculada pelo inventário</span>
                      <span className="text-muted-foreground"> — usa taxas × quantidades cadastradas.</span>
                    </span>
                  </label>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <RadioGroupItem value="manual" id="ds-monitor-manual" className="mt-0.5" />
                    <span className="text-[11px] leading-tight">
                      <span className="font-semibold">Volume informado</span>
                      <span className="text-muted-foreground">
                        {" "}— volume informado a ser considerado como demanda conforme campo abaixo.
                      </span>
                    </span>
                  </label>
                </RadioGroup>
                {(state.demandSource === "manual") && (
                  <div className="flex items-center gap-2 rounded border bg-muted/30 px-2 py-1.5">
                    <Label htmlFor="vol-manual-monitor" className="text-[10px] text-muted-foreground flex-1">
                      Chamados a serem considerados no mês
                    </Label>
                    <Input
                      id="vol-manual-monitor"
                      type="number"
                      min={0}
                      value={state.volumeChamadosAtivosManual || 0}
                      onChange={(e) => update("volumeChamadosAtivosManual", parseFloat(e.target.value) || 0)}
                      className="h-7 w-28 text-xs"
                    />
                  </div>
                )}
              </div>
            )}
            {obsNiveis && obsNivelSelect("Monitor")}
            {/* Grupo: Horas N3 / Automação */}
            <div className="rounded-lg border border-amber-200/70 dark:border-amber-900/50 bg-amber-100/30 dark:bg-amber-950/10 p-2 space-y-2">
              <div className="flex items-center justify-between px-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  Horas N3 / Automação
                </p>
                {monitorAdvanced && (
                  <span className="text-[10px] text-muted-foreground italic">
                    desativado pela camada superior
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {obsNiveis && obsHorasCard(monitorAdvanced)}
                <div className={`${obsNiveis ? "hidden " : ""}rounded border px-2 py-1.5 space-y-1.5 ${monitorAdvanced ? "opacity-50 bg-muted/30" : "bg-background"}`}>
                  <div className="flex items-center justify-between">
                    <Label className="text-[11px] text-muted-foreground">
                      Automação / Manutenção ({formatBRL(toSell(state.valorHoraN3))}/h)
                    </Label>
                    <span className="text-xs font-semibold">
                      {formatNumber(state.horasN3MonitorManut)}h · {formatBRL(smN3ManutVenda)}
                    </span>
                  </div>
                  <Slider
                    value={[Math.min(state.horasN3MonitorManutMax, Math.max(state.horasN3MonitorManutMin, state.horasN3MonitorManut || 0))]}
                    onValueChange={([v]) => update("horasN3MonitorManut", v)}
                    min={state.horasN3MonitorManutMin}
                    max={state.horasN3MonitorManutMax}
                    step={1}
                    disabled={monitorAdvanced}
                  />
                  {!monitorAdvanced && rotinasMonitor.items.length > 0 && (() => {
                    const purchased = state.horasN3MonitorManut || 0;
                    const used = horasRotinasMonitor;
                    const overflow = used > purchased;
                    const pct = purchased > 0 ? Math.min(100, (used / purchased) * 100) : 0;
                    return (
                      <div className="space-y-1 pt-1">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="text-muted-foreground">
                            Consumido por Rotinas Técnicas Preventivas — Smart Monitor ({rotinasMonitor.items.length})
                          </span>
                          <span className={overflow ? "font-semibold text-destructive" : "font-semibold"}>
                            {formatNumber(used, 1)}h / {formatNumber(purchased)}h
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full border bg-muted overflow-hidden">
                          <div
                            className={overflow ? "bg-destructive h-full" : "bg-sky-500 h-full"}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        {overflow && (
                          <p className="text-[10px] text-destructive">Horas insuficientes — aumente o slider.</p>
                        )}
                      </div>
                    );
                  })()}
                </div>
                <div className={`rounded border px-2 py-1.5 space-y-1.5 ${monitorAdvanced ? "opacity-50 bg-muted/30" : "bg-background"}`}>
                  <div className="flex items-center justify-between">
                    <Label className="text-[11px] text-muted-foreground">
                      Acionamento N3 ({formatBRL(toSell(state.valorHoraN3))}/h)
                    </Label>
                    <span className="text-xs font-semibold">
                      {formatNumber(state.horasN3Monitor)}h · {formatBRL(smN3Venda)}
                    </span>
                  </div>
                  <Slider
                    value={[Math.min(state.horasN3MonitorMax, Math.max(state.horasN3MonitorMin, state.horasN3Monitor || 0))]}
                    onValueChange={([v]) => update("horasN3Monitor", v)}
                    min={state.horasN3MonitorMin}
                    max={state.horasN3MonitorMax}
                    step={1}
                    disabled={monitorAdvanced}
                  />
                </div>
              </div>
            </div>

            {/* Grupo: Recursos */}
            {obsNiveis && (
              <div className="rounded-lg border border-amber-200/70 dark:border-amber-900/50 bg-amber-100/30 dark:bg-amber-950/10 p-2 space-y-2">
                <p className="px-1 text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">Recursos</p>
                {obsProxiesCard(monitorAdvanced)}
              </div>
            )}
            <div className={`${obsNiveis ? "hidden " : ""}rounded-lg border border-amber-200/70 dark:border-amber-900/50 bg-amber-100/30 dark:bg-amber-950/10 p-2 space-y-2`}>
              <div className="flex items-center justify-between px-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  Recursos
                </p>
                {monitorAdvanced && (
                  <span className="text-[10px] text-muted-foreground italic">
                    desativado pela camada superior
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 gap-2">
                <div className={`rounded border px-2 py-1.5 space-y-1.5 ${monitorAdvanced ? "opacity-50 bg-muted/30" : "bg-background"}`}>
                  <div className="flex items-center justify-between">
                    <Label className="text-[11px] text-muted-foreground">
                      Proxys ({formatBRL(toSell(state.valorProxyInicial))} inicial · {formatBRL(toSell(state.valorProxyAdicional))} adic.)
                    </Label>
                    <span className="text-xs font-semibold">
                      {sm.qtdProxys} · {formatBRL(smProxysVenda)}
                    </span>
                  </div>
                  <Slider
                    value={[Math.min(state.qtdProxysMonitorMax, Math.max(1, state.qtdProxysMonitor || 1))]}
                    onValueChange={([v]) => update("qtdProxysMonitor", v)}
                    min={1}
                    max={Math.max(1, state.qtdProxysMonitorMax)}
                    step={1}
                    disabled={monitorAdvanced}
                  />
                </div>
              </div>
            </div>
            {rotinasMonitor.items.length > 0 && (
              <LayerRoutineTable
                onToggle={toggleRotina}
                onToggleAll={toggleRotinasEmLote}
                titulo="Rotinas Técnicas Preventivas — Smart Monitor"
                items={rotinasMonitor.items}
                totals={rotinasMonitor.totals}
              />
            )}
            {!state.tierOperation && (state.horasN3MonitorManut + state.horasN3Monitor > 0) && (() => {
              const hManut = Math.max(0, state.horasN3MonitorManut || 0);
              const hAcion = Math.max(0, state.horasN3Monitor || 0);
              const hTotal = hManut + hAcion;
              const pctManut = hTotal > 0 ? (hManut / hTotal) * 100 : 0;
              const pctAcion = hTotal > 0 ? (hAcion / hTotal) * 100 : 0;
              return (
                <div className="rounded border bg-background px-2 py-2 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-[11px] text-muted-foreground font-semibold">
                      Consumo das horas N3 / Automação — Smart Monitor
                    </Label>
                    <span className="text-[10px] text-muted-foreground">
                      Total: {formatNumber(hTotal)}h · {formatBRL(toSell(hTotal * state.valorHoraN3))}
                    </span>
                  </div>
                  <div className="flex h-3 overflow-hidden rounded-full border bg-muted">
                    {pctManut > 0 && (
                      <div className="bg-gradient-to-r from-sky-400 to-sky-500" style={{ width: `${pctManut}%` }} />
                    )}
                    {pctAcion > 0 && (
                      <div className="bg-gradient-to-r from-amber-400 to-orange-500" style={{ width: `${pctAcion}%` }} />
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1 text-[11px]">
                    <div className="rounded bg-sky-500/10 border border-sky-500/30 px-1.5 py-1">
                      <div className="text-muted-foreground">Automação / Manutenção · {pctManut.toFixed(0)}%</div>
                      <div className="font-semibold">{formatNumber(hManut)}h · {formatBRL(smN3ManutVenda)}</div>
                    </div>
                    <div className="rounded bg-amber-500/10 border border-amber-500/30 px-1.5 py-1">
                      <div className="text-muted-foreground">Acionamento N3 · {pctAcion.toFixed(0)}%</div>
                      <div className="font-semibold">{formatNumber(hAcion)}h · {formatBRL(smN3Venda)}</div>
                    </div>
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    Manut. = ajustes/tunings do monitoramento · Acionamento N3 = horas para tratar incidentes detectados.
                  </p>
                </div>
              );
            })()}
            {(() => {
              const g = gerenciaisEmCamada("Monitor");
              return g.items.length > 0 ? (
                <LayerRoutineTable
                onToggle={toggleRotina}
                onToggleAll={toggleRotinasEmLote}
                  titulo="Rotinas Gerenciais Selbetti"
                  items={g.items}
                  totals={g.totals}
                  descricao="Precificadas em separado — não consomem as horas contratadas para atuação técnica."
                />
              ) : null;
            })()}
            <div className="flex justify-between border-t pt-2">
              <span className="text-xs font-semibold">Total Smart Monitor (venda)</span>
              <span className="text-sm font-bold text-primary">{formatBRL(smTotalVenda)}</span>
            </div>
          </div>
        )}

        {state.tierFlow && (
          <div className={`rounded-lg border border-sky-400 bg-sky-50/60 dark:bg-sky-950/20 dark:border-sky-800 p-4 space-y-3 ${dominantRing("tierFlow")}`}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-foreground inline-flex items-center gap-2">
                Composição — Smart Flow
                <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-sky-600 to-cyan-700 text-white px-2 py-0.5 shadow-sm">
                  <span className="text-[9px] font-extrabold uppercase tracking-[0.18em]">Steel</span>
                </span>
              </p>
              <span className="text-[11px] text-muted-foreground">
                {formatNumber(sfl.ativos)} ativos · {formatNumber(sfl.chamadosAtivos, 1)} ch/mês
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex justify-between rounded border bg-background px-2 py-1.5">
                <span className="text-muted-foreground">
                  Monitoramento integrado ao ITSM
                  {state.tierOperation && (
                    <span className="ml-1 italic text-[10px]">
                      (custo/ativo do Smart Operation)
                    </span>
                  )}
                </span>
                <span className="font-semibold">{formatBRL(sflMonitVenda)}</span>
              </div>
              <div className="flex justify-between rounded border bg-background px-2 py-1.5">
                <span className="text-muted-foreground">
                  {state.tierOperation
                    ? "Alocação N1 (incluída no Smart Operation)"
                    : `Alocação N1 (${state.percAlocacaoN1Flow}%)`}
                </span>
                <span className="font-semibold">{formatBRL(sflN1Venda)}</span>
              </div>
            </div>
            {!state.tierOperation && (
              <div className="rounded border bg-background px-2 py-2 space-y-1.5">
                <div className="flex justify-between text-[11px]">
                  <Label className="text-[11px] text-muted-foreground font-semibold">
                    Alocação N1 — chamados atendidos em até 15 min
                  </Label>
                  <span className="font-semibold">
                    {state.percAlocacaoN1Flow}% · {formatNumber(((state.percAlocacaoN1Flow || 0) / 100) * (results.smartFlow?.chamadosAtivos || 0), 1)} de {formatNumber(results.smartFlow?.chamadosAtivos || 0, 1)} chamados/mês
                  </span>
                </div>
                <Slider
                  value={[state.percAlocacaoN1Flow || 0]}
                  onValueChange={([v]) => update("percAlocacaoN1Flow", v)}
                  min={0}
                  max={100}
                  step={1}
                />
              </div>
            )}
            {!flowAdvanced && (
              <div className="rounded border bg-background px-2 py-2 space-y-1.5">
                <Label className="text-[11px] text-muted-foreground font-semibold">
                  Fonte da demanda de chamados
                </Label>
                <RadioGroup
                  value={state.demandSource ?? "inventario"}
                  onValueChange={(v) => update("demandSource", v as ITSMState["demandSource"])}
                  className="gap-1.5"
                >
                  <label className="flex items-start gap-2 cursor-pointer">
                    <RadioGroupItem value="inventario" id="ds-flow-inv" className="mt-0.5" />
                    <span className="text-[11px] leading-tight">
                      <span className="font-semibold">Calculada pelo inventário</span>
                      <span className="text-muted-foreground"> — usa taxas × quantidades cadastradas.</span>
                    </span>
                  </label>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <RadioGroupItem value="manual" id="ds-flow-manual" className="mt-0.5" />
                    <span className="text-[11px] leading-tight">
                      <span className="font-semibold">Volume informado</span>
                      <span className="text-muted-foreground">
                        {" "}— volume informado a ser considerado como demanda conforme campo abaixo.
                      </span>
                    </span>
                  </label>
                </RadioGroup>
                {(state.demandSource === "manual") && (
                  <div className="flex items-center gap-2 rounded border bg-muted/30 px-2 py-1.5">
                    <Label htmlFor="vol-manual-flow" className="text-[10px] text-muted-foreground flex-1">
                      Chamados a serem considerados no mês
                    </Label>
                    <Input
                      id="vol-manual-flow"
                      type="number"
                      min={0}
                      value={state.volumeChamadosAtivosManual || 0}
                      onChange={(e) => update("volumeChamadosAtivosManual", parseFloat(e.target.value) || 0)}
                      className="h-7 w-28 text-xs"
                    />
                  </div>
                )}
              </div>
            )}
            {obsNiveis && obsNivelSelect("Flow")}
            {/* Grupo: Horas N3 / Automação do Flow (automação + N3 opcional) */}
            <div className="rounded-lg border border-sky-200/70 dark:border-sky-900/50 bg-sky-100/30 dark:bg-sky-950/10 p-2 space-y-2">
              <div className="flex items-center justify-between px-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-sky-800 dark:text-sky-300">
                  Horas N3 / Automação
                </p>
                {flowAdvanced && (
                  <span className="text-[10px] text-muted-foreground italic">
                    desativado pela oferta Operation
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {obsNiveis && obsHorasCard(flowAdvanced)}
                <div className={`${obsNiveis ? "hidden " : ""}rounded border px-2 py-1.5 space-y-1.5 ${flowAdvanced ? "opacity-50 bg-muted/30" : "bg-background"}`}>
                  <div className="flex items-center justify-between">
                    <Label className="text-[11px] text-muted-foreground">
                      Automação / Manutenção ({formatBRL(toSell(state.valorHoraN3))}/h)
                    </Label>
                    <span className="text-xs font-semibold">
                      {formatNumber(state.horasN3FlowManut)}h · {formatBRL(sflN3ManutVenda)}
                    </span>
                  </div>
                  <Slider
                    value={[Math.min(state.horasN3FlowManutMax, Math.max(state.horasN3FlowManutMin, state.horasN3FlowManut || 0))]}
                    onValueChange={([v]) => update("horasN3FlowManut", v)}
                    min={state.horasN3FlowManutMin}
                    max={state.horasN3FlowManutMax}
                    step={1}
                    disabled={flowAdvanced}
                  />
                  {!flowAdvanced && rotinasFlow.items.length > 0 && (() => {
                    const purchased = state.horasN3FlowManut || 0;
                    const used = horasRotinasFlow;
                    const overflow = used > purchased;
                    const pct = purchased > 0 ? Math.min(100, (used / purchased) * 100) : 0;
                    return (
                      <div className="space-y-1 pt-1">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="text-muted-foreground">
                            Consumido por Rotinas Técnicas Preventivas — Smart Flow ({rotinasFlow.items.length})
                          </span>
                          <span className={overflow ? "font-semibold text-destructive" : "font-semibold"}>
                            {formatNumber(used, 1)}h / {formatNumber(purchased)}h
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full border bg-muted overflow-hidden">
                          <div
                            className={overflow ? "bg-destructive h-full" : "bg-sky-500 h-full"}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        {overflow && (
                          <p className="text-[10px] text-destructive">Horas insuficientes — aumente o slider.</p>
                        )}
                      </div>
                    );
                  })()}
                </div>
                <div className={`rounded border px-2 py-1.5 space-y-1.5 ${flowAdvanced ? "opacity-50 bg-muted/30" : "bg-background"}`}>
                  <div className="flex items-center justify-between">
                    <Label className="text-[11px] text-muted-foreground">
                      Acionamento N3 ({formatBRL(toSell(state.valorHoraN3))}/h)
                    </Label>
                    <span className="text-xs font-semibold">
                      {formatNumber(state.horasN3Flow)}h · {formatBRL(sflN3Venda)}
                    </span>
                  </div>
                  <Slider
                    value={[Math.min(state.horasN3FlowMax, Math.max(state.horasN3FlowMin, state.horasN3Flow || 0))]}
                    onValueChange={([v]) => update("horasN3Flow", v)}
                    min={state.horasN3FlowMin}
                    max={state.horasN3FlowMax}
                    step={1}
                    disabled={flowAdvanced}
                  />
                </div>
                {obsNiveis && obsProxiesCard(false)}
                <div className={`${obsNiveis ? "hidden " : ""}rounded border bg-background px-2 py-1.5 space-y-1.5`}>
                  <div className="flex items-center justify-between">
                    <Label className="text-[11px] text-muted-foreground">
                      Proxys ({formatBRL(toSell(state.valorProxyInicial))} inicial · {formatBRL(toSell(state.valorProxyAdicional))} adic. · valores do Smart Monitor)
                    </Label>
                    <span className="text-xs font-semibold">
                      {sfl.qtdProxys} · {formatBRL(sflProxysVenda)}
                    </span>
                  </div>
                  <Slider
                    value={[Math.min(Math.max(1, state.qtdProxysMonitorMax), Math.max(1, state.qtdProxysFlow || 1))]}
                    onValueChange={([v]) => update("qtdProxysFlow", v)}
                    min={1}
                    max={Math.max(1, state.qtdProxysMonitorMax)}
                    step={1}
                  />
                </div>
              </div>
            </div>
            {rotinasFlow.items.length > 0 && (
              <LayerRoutineTable
                onToggle={toggleRotina}
                onToggleAll={toggleRotinasEmLote}
                titulo="Rotinas Técnicas Preventivas — Smart Flow"
                items={rotinasFlow.items}
                totals={rotinasFlow.totals}
              />
            )}
            {(() => {
              const g = gerenciaisEmCamada("Flow");
              return g.items.length > 0 ? (
                <LayerRoutineTable
                onToggle={toggleRotina}
                onToggleAll={toggleRotinasEmLote}
                  titulo="Rotinas Gerenciais Selbetti"
                  items={g.items}
                  totals={g.totals}
                  descricao="Precificadas em separado — não consomem as horas contratadas para atuação técnica."
                />
              ) : null;
            })()}
            <div className="flex justify-between border-t pt-2">
              <span className="text-xs font-semibold">Total Smart Flow (venda)</span>
              <span className="text-sm font-bold text-primary">{formatBRL(sflTotalVenda)}</span>
            </div>
          </div>
        )}

        {state.tierOperation && (
          <div className={`rounded-lg border border-slate-400 bg-slate-100/70 dark:bg-slate-800/40 dark:border-slate-600 p-4 space-y-3 ${dominantRing("tierOperation")}`}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-foreground inline-flex items-center gap-2">
                Composição — Smart Operation
                <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-slate-400 to-zinc-500 text-white px-2 py-0.5 shadow-sm">
                  <Award className="h-3 w-3" strokeWidth={2.5} />
                  <span className="text-[9px] font-extrabold uppercase tracking-[0.18em]">Silver</span>
                </span>
              </p>
              <span className="text-[11px] text-muted-foreground">
                Distribuição N1 {state.percN1}% · N2 {state.percN2}%
                {` · N3 ${state.percN3}%`}
              </span>
            </div>
            {state.ambienteSelbetti && state.tierOperation && (
              <div className="rounded-lg border bg-background px-3 py-2 space-y-1.5">
                <Label className="text-[11px] font-semibold text-foreground">Escopo de gestão</Label>
                <RadioGroup
                  value={essencialAtivo ? "essencial" : "completa"}
                  onValueChange={(v) => escolherEscopo(v as EscopoGestao)}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                >
                  <label htmlFor="escopo-completa" className="flex items-start gap-2 rounded border p-2 cursor-pointer">
                    <RadioGroupItem value="completa" id="escopo-completa" className="mt-0.5" />
                    <span className="text-[11px] leading-snug">
                      <strong className="block text-foreground">Completa</strong>
                      <span className="text-muted-foreground">Catálogo completo de rotinas por tecnologia.</span>
                    </span>
                  </label>
                  <label htmlFor="escopo-essencial" className="flex items-start gap-2 rounded border p-2 cursor-pointer">
                    <RadioGroupItem value="essencial" id="escopo-essencial" className="mt-0.5" />
                    <span className="text-[11px] leading-snug">
                      <strong className="block text-foreground">Essencial</strong>
                      <span className="text-muted-foreground">Gestão até o sistema operacional: FinOps básico, atualizações de SO, gestão de backup e health checks. Aplicações monitoradas e notificadas, sem tratamento. Teto de serviço equivalente ao de um provedor de nuvem.</span>
                    </span>
                  </label>
                </RadioGroup>
              </div>
            )}
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="flex justify-between rounded border bg-background px-2 py-1.5">
                <span className="text-muted-foreground">N1</span>
                <span className="font-semibold">{formatBRL(toSell(results.custoN1))}</span>
              </div>
              <div className="flex justify-between rounded border bg-background px-2 py-1.5">
                <span className="text-muted-foreground">N2</span>
                <span className="font-semibold">{formatBRL(toSell(results.custoN2))}</span>
              </div>
              <div className="flex justify-between rounded border bg-background px-2 py-1.5">
                <span className="text-muted-foreground">
                  N3 ({formatNumber(state.horasN3Mensais)}h)
                </span>
                <span className="font-semibold">
                  {state.tierPerformance
                    ? <span className="text-[10px] text-muted-foreground">→ Performance</span>
                    : formatBRL(toSell(results.custoN3))}
                </span>
              </div>
            </div>
            {rotinasOperation.items.length > 0 && (
              <div className="rounded border bg-background p-2 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <ListChecks className="h-3.5 w-3.5 text-emerald-600" />
                    <p className="text-xs font-semibold">Rotinas Técnicas Preventivas — Smart Operation</p>
                  </div>
                  <span className="text-[10px] text-muted-foreground">
                    custo/ch ponderado: {formatBRL(custoPorChamadoMix)}
                  </span>
                </div>
                <ResumoAjustesRotinas ids={rotinasOperation.items.map((i) => i.id)} />
                <div className="max-h-56 overflow-auto rounded border">
                  <table className="w-full text-[11px]">
                    <thead className="bg-muted sticky top-0">
                      <tr>
                        <th className="w-7 px-1 py-1">
                          {(() => {
                            const ids = rotinasOperation.items.map((i) => i.id);
                            const ativos = rotinasOperation.items.filter((i) => !i.off).length;
                            const todos = ids.length > 0 && ativos === ids.length;
                            return (
                              <input
                                type="checkbox"
                                className="h-3 w-3 accent-emerald-600 cursor-pointer"
                                checked={todos}
                                ref={(el) => { if (el) el.indeterminate = ativos > 0 && !todos; }}
                                onChange={() => toggleRotinasEmLote(ids, !todos)}
                                title={todos ? "Desativar todas as rotinas" : "Ativar todas as rotinas"}
                              />
                            );
                          })()}
                        </th>
                        <th className="text-left px-2 py-1 font-medium">Rotina</th>
                        <th className="text-right px-2 py-1 font-medium w-16">Ch/mês</th>
                        <th className="text-right px-2 py-1 font-medium w-14">CAC</th>
                        <th className="text-right px-2 py-1 font-medium w-20">Custo</th>
                        <th className="text-right px-2 py-1 font-medium w-20">Venda</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rotinasOperation.items.map((i) => (
                        <tr key={i.id} className={`border-t ${i.off ? "opacity-45" : ""}`}>
                          <td className="px-1 py-1 text-center">
                            <input
                              type="checkbox"
                              className="h-3 w-3 accent-emerald-600 cursor-pointer"
                              checked={!i.off}
                              onChange={() => toggleRotina(i.id)}
                              title={i.off ? "Incluir rotina na precificação" : "Remover rotina da precificação"}
                            />
                          </td>
                          <td className={`px-2 py-1 ${i.off ? "line-through" : ""}`}>
                            <span className="text-muted-foreground">{i.grupo} · </span>
                            {i.rotina}
                            {i.automacao && (
                              <span className="ml-1 text-[9px] text-primary">[auto]</span>
                            )}
                            <AjusteRotinaBotao id={i.id} />
                          </td>
                          <td className="px-2 py-1 text-right tabular-nums">{i.demanda.toFixed(1)}</td>
                          <td className="px-2 py-1 text-right tabular-nums">{i.cac.toFixed(2)}</td>
                          <td className="px-2 py-1 text-right tabular-nums">{formatBRL(i.custo)}</td>
                          <td className="px-2 py-1 text-right tabular-nums font-semibold">{formatBRL(i.venda)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-muted sticky bottom-0">
                      <tr>
                        <td className="px-1 py-1" />
                        <td className="px-2 py-1 font-semibold">Total</td>
                        <td className="px-2 py-1 text-right font-semibold tabular-nums">
                          {rotinasOperation.totals.demanda.toFixed(1)}
                        </td>
                        <td className="px-2 py-1 text-right font-semibold tabular-nums">
                          {rotinasOperation.totals.cac.toFixed(2)}
                        </td>
                        <td className="px-2 py-1 text-right font-semibold tabular-nums">
                          {formatBRL(rotinasOperation.totals.custo)}
                        </td>
                        <td className="px-2 py-1 text-right font-bold text-primary tabular-nums">
                          {formatBRL(rotinasOperation.totals.venda)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                <p className="text-[10px] text-muted-foreground">
                  Venda calculada com custo médio por chamado ponderado pela escala de rotinas
                  (N1 {state.percRotinaN1}% · N2 {state.percRotinaN2}% · N3 {state.percRotinaN3}%) e divisor de markup/impostos.
                </p>
                <p className="text-[10px] font-semibold text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded px-2 py-1">
                  ⓘ Este valor é informativo — as rotinas consomem horas do pool N3 contratado (slider abaixo) e <strong>já estão inclusas</strong> no Total Smart Operation. Não soma de novo.
                </p>
              </div>
            )}


            {!state.tierPerformance && (
            <div className="rounded border bg-background px-2 py-1.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] text-muted-foreground">
                  Atendimento N3 ({formatBRL(toSell(state.valorHoraN3))}/h)
                </Label>
                <span className="text-xs font-semibold">{formatNumber(state.horasN3Mensais)}h/mês</span>
              </div>
              <Slider
                value={[Math.min(limN3Op.max, Math.max(limN3Op.min, state.horasN3Mensais || limN3Op.min))]}
                onValueChange={([v]) => update("horasN3Mensais", v)}
                min={limN3Op.min}
                max={limN3Op.max}
                step={1}
              />

              {/* Distribuição do pool N3 contratado no Operation */}
              <div className="pt-2 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-[11px] text-muted-foreground font-semibold">
                    Distribuição das horas N3 / Automação contratadas
                  </Label>
                  <span className="text-[10px] text-muted-foreground">Horas Técnicas recalculadas automaticamente</span>
                </div>
                <div className="flex h-3 overflow-hidden rounded-full border bg-muted">
                  {pctChamadosN3Op > 0 && (
                    <div className="bg-gradient-to-r from-amber-400 to-orange-500" style={{ width: `${Math.min(100, pctChamadosN3Op)}%` }} />
                  )}
                  {pctRotinasN3Op > 0 && (
                    <div className="bg-gradient-to-r from-rose-400 to-rose-500" style={{ width: `${Math.min(100, pctRotinasN3Op)}%` }} />
                  )}
                  {pctMelhoriaOp > 0 && (
                    <div className="bg-gradient-to-r from-indigo-400 to-indigo-600" style={{ width: `${Math.min(100, pctMelhoriaOp)}%` }} />
                  )}
                  {pctTecnicasOp > 0 && (
                    <div className="bg-gradient-to-r from-violet-500 to-fuchsia-500" style={{ width: `${Math.min(100, pctTecnicasOp)}%` }} />
                  )}
                </div>
                {horasLivreOperation > 0 && (
                  <div className="space-y-1.5 rounded border bg-muted/20 p-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-indigo-700 dark:text-indigo-300">Horas de Melhoria</span>
                      <span className="tabular-nums text-muted-foreground">
                        {formatNumber(horasMelhoriaOpClamped, 1)}h / {formatNumber(horasLivreOperation, 1)}h disponíveis
                      </span>
                    </div>
                    <Slider
                      value={[horasMelhoriaOpClamped]}
                      onValueChange={([v]) => setHorasMelhoriaOp(v)}
                      min={melhoriaOpHardMin}
                      max={Math.max(melhoriaOpHardMin + 1, Math.ceil(melhoriaOpHardMax))}
                      step={1}
                      rangeClassName="bg-indigo-500"
                      thumbClassName="h-6 w-6 border-indigo-600 bg-background shadow-md cursor-grab active:cursor-grabbing"
                    />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-1 text-[11px]">
                  <div className={`rounded px-1.5 py-1 border transition-all ${horasChamadosN3 > 0 ? "bg-amber-500/20 border-amber-500/60 ring-2 ring-amber-400/50 shadow-sm" : "bg-amber-500/10 border-amber-500/30"}`}>
                    <div className="text-muted-foreground">Chamados N3 · {pctChamadosN3Op.toFixed(0)}%</div>
                    <div className={`font-semibold tabular-nums ${horasChamadosN3 > 0 ? "text-amber-700 dark:text-amber-300 text-sm" : ""}`}>{formatNumber(horasChamadosN3, 1)}h</div>
                  </div>
                  <div className={`rounded px-1.5 py-1 border transition-all ${horasRotinasOperationN3 > 0 ? "bg-rose-500/20 border-rose-500/60 ring-2 ring-rose-400/50 shadow-sm" : "bg-rose-500/10 border-rose-500/30"}`}>
                    <div className="text-muted-foreground">Rotinas · {pctRotinasN3Op.toFixed(0)}%</div>
                    <div className={`font-semibold tabular-nums ${horasRotinasOperationN3 > 0 ? "text-rose-700 dark:text-rose-300 text-sm" : ""}`}>{formatNumber(horasRotinasOperationN3, 1)}h</div>
                  </div>
                  <div className={`rounded px-1.5 py-1 border transition-all ${horasMelhoriaOpClamped > 0 ? "bg-indigo-500/20 border-indigo-500/60 ring-2 ring-indigo-400/50 shadow-sm" : "bg-indigo-500/10 border-indigo-500/30"}`}>
                    <div className="text-muted-foreground">Horas de Melhoria · {pctMelhoriaOp.toFixed(0)}%</div>
                    <div className={`font-semibold tabular-nums ${horasMelhoriaOpClamped > 0 ? "text-indigo-700 dark:text-indigo-300 text-sm" : ""}`}>{formatNumber(horasMelhoriaOpClamped, 1)}h</div>
                  </div>
                  <div className={`rounded px-1.5 py-1 border transition-all ${livreOperationEstourado ? "bg-destructive/10 border-destructive/40" : horasTecnicasOperation > 0 ? "bg-violet-500/20 border-violet-500/60 ring-2 ring-violet-400/50 shadow-sm" : "bg-violet-500/10 border-violet-500/30"}`}>
                    <div className="text-muted-foreground">Horas Técnicas · {pctTecnicasOp.toFixed(0)}%</div>
                    <div className={`font-semibold tabular-nums ${livreOperationEstourado ? "text-destructive" : horasTecnicasOperation > 0 ? "text-violet-700 dark:text-violet-300 text-sm" : ""}`}>{formatNumber(horasTecnicasOperation, 1)}h</div>
                  </div>
                </div>
                {livreOperationEstourado && (
                  <p className="text-[10px] text-destructive">
                    ⚠ Horas contratadas insuficientes para absorver chamados N3 + rotinas. Aumente o slider.
                  </p>
                )}
                <p className="text-[10px] text-muted-foreground">
                  Prioridade: Chamados N3 → Rotinas → Horas de Melhoria → Horas Técnicas (sobra)
                </p>
                {/* Valor isolado do pool N3 — quanto cada bucket representa em R$ de venda */}
                {horasTotaisN3 > 0 && (() => {
                  const vHora = toSell(state.valorHoraN3);
                  const vTotal = horasTotaisN3 * vHora;
                  const vChamados = horasChamadosN3 * vHora;
                  const vRotinas = horasRotinasOperationN3 * vHora;
                  const vMelhoria = horasMelhoriaOpClamped * vHora;
                  const vTecnicas = horasTecnicasOperation * vHora;
                  return (
                    <div className="mt-2 rounded-md border border-primary/30 bg-primary/5 p-2 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          Valor isolado do pool N3 (venda)
                        </span>
                        <span className="text-xs font-extrabold text-primary tabular-nums">{formatBRL(vTotal)}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-[10px]">
                        <div className="flex justify-between rounded bg-amber-500/10 border border-amber-500/30 px-1.5 py-0.5">
                          <span className="text-muted-foreground">Chamados</span>
                          <span className="font-semibold tabular-nums">{formatBRL(vChamados)}</span>
                        </div>
                        <div className="flex justify-between rounded bg-rose-500/10 border border-rose-500/30 px-1.5 py-0.5">
                          <span className="text-muted-foreground">Rotinas</span>
                          <span className="font-semibold tabular-nums">{formatBRL(vRotinas)}</span>
                        </div>
                        <div className={`flex justify-between rounded px-1.5 py-0.5 border ${horasMelhoriaOpClamped > 0 ? "bg-indigo-500/20 border-indigo-500/60 ring-1 ring-indigo-400/50" : "bg-indigo-500/10 border-indigo-500/30"}`}>
                          <span className="text-muted-foreground">Melhoria</span>
                          <span className={`font-semibold tabular-nums ${horasMelhoriaOpClamped > 0 ? "text-indigo-700 dark:text-indigo-300" : ""}`}>{formatBRL(vMelhoria)}</span>
                        </div>
                        <div className={`flex justify-between rounded px-1.5 py-0.5 border ${horasTecnicasOperation > 0 ? "bg-violet-500/20 border-violet-500/60 ring-1 ring-violet-400/50" : "bg-violet-500/10 border-violet-500/30"}`}>
                          <span className="text-muted-foreground">Técnicas</span>
                          <span className={`font-semibold tabular-nums ${horasTecnicasOperation > 0 ? "text-violet-700 dark:text-violet-300" : ""}`}>{formatBRL(vTecnicas)}</span>
                        </div>
                      </div>
                      <p className="text-[9px] text-muted-foreground italic">
                        Já incluso em "Serviço base" do total Operation — exibido isolado apenas para análise.
                      </p>
                    </div>
                  );
                })()}
              </div>
            </div>
            )}

            <GmudTable
              titulo="GMUDs vinculadas (Operation)"
              vazio="Nenhuma GMUD cadastrada para Operation."
              items={gmudOperation.items}
              totals={gmudOperation.totals}
              venda={gmudOperation.venda}
              toSell={toSell}
              offSet={gmudsOffSet}
              onToggle={catCot.toggleGmud}
            />
            {(() => {
              const g = gerenciaisEmCamada("Operation");
              return g.items.length > 0 ? (
                <LayerRoutineTable
                onToggle={toggleRotina}
                onToggleAll={toggleRotinasEmLote}
                  titulo="Rotinas Gerenciais Selbetti"
                  items={g.items}
                  totals={g.totals}
                  descricao="Precificadas em separado — não consomem as horas contratadas para atuação técnica."
                />
              ) : null;
            })()}
            <CompositionFooter
              title="Total Smart Operation (venda)"
              total={smOperationVenda}
              parts={[
                {
                  label: state.tierPerformance
                    ? "Serviço base (N1 + N2)"
                    : "Serviço base (N1 + N2 + N3)",
                  value: toSell(operacaoCustoTotal - (state.tierPerformance ? results.custoN3 : 0)),
                },
                ...(gmudOperation.venda > 0 ? [{ label: "GMUDs (Operation)", value: gmudOperation.venda }] : []),
                ...(gerenciaisVendaIn("Operation") > 0
                  ? [{ label: "Rotinas Gerenciais Selbetti", value: gerenciaisVendaIn("Operation") }]
                  : []),
              ]}
            />
          </div>
        )}

        {state.tierPerformance && (
          <div className={`rounded-lg border border-yellow-400 bg-yellow-50/70 dark:bg-yellow-950/30 dark:border-yellow-800 p-4 space-y-3 ${dominantRing("tierPerformance")}`}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-foreground inline-flex items-center gap-2">
                Composição — Smart Performance
                <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-yellow-500 to-amber-600 text-yellow-950 px-2 py-0.5 shadow-sm">
                  <Trophy className="h-3 w-3" strokeWidth={2.5} />
                  <span className="text-[9px] font-extrabold uppercase tracking-[0.18em]">Gold</span>
                </span>
              </p>
              <span className="text-[11px] text-muted-foreground">
                custo/ch ponderado: {formatBRL(custoPorChamadoMix)}
              </span>
            </div>

            <PerformanceBlock
              onToggle={toggleRotina}
              onToggleAll={toggleRotinasEmLote}
              titulo="Rotinas Técnicas Preventivas — Smart Performance · Ambiente Padrão"
              vazio="Nenhuma rotina padrão com demanda ativa no inventário."
              data={rotinasPerfPadrao}
            />

            {algumComplexAtivo ? (
              <PerformanceBlock
              onToggle={toggleRotina}
              onToggleAll={toggleRotinasEmLote}
                titulo="Rotinas Técnicas Preventivas — Smart Performance · Ambiente Complexo"
                vazio="Nenhuma rotina vinculada aos itens de complexidade ativos."
                data={rotinasPerfComplexo}
                hourRate={state.valorHoraN3}
                hourRateSell={toSell(state.valorHoraN3)}
              />
            ) : (
              <p className="text-[11px] text-muted-foreground italic">
                Ative itens no painel de Complexidade para incluir rotinas de Ambiente Complexo.
              </p>
            )}
            <p className="text-[10px] font-semibold text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded px-2 py-1">
              ⓘ Os valores das rotinas acima são informativos — as horas consumidas saem do pool N3 contratado (slider abaixo) e <strong>já estão inclusas</strong> em "Atendimento N3" do Total Smart Performance. Não somam novamente.
            </p>

            {(
            <div className="rounded border bg-background px-2 py-1.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] text-muted-foreground">
                  Atendimento N3 ({formatBRL(toSell(state.valorHoraN3))}/h)
                </Label>
                <span className="text-xs font-semibold">
                  {formatNumber(state.horasN3Mensais)}h/mês · {formatBRL(toSell(results.custoN3))}
                </span>
              </div>
              <Slider
                value={[Math.min(state.horasN3PerformanceMax, Math.max(state.horasN3PerformanceMin, state.horasN3Mensais || state.horasN3PerformanceMin))]}
                onValueChange={([v]) => update("horasN3Mensais", v)}
                min={state.horasN3PerformanceMin}
                max={state.horasN3PerformanceMax}
                step={1}
              />

              {/* Distribuição das horas N3 / Automação entre TAM / Owner / Livre */}
              <div className="pt-2 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-[11px] text-muted-foreground font-semibold">
                    Distribuição das horas N3 / Automação
                  </Label>
                  <span className="text-[10px] text-muted-foreground">Horas Técnicas recalculadas automaticamente</span>
                </div>
                <div className="space-y-3 rounded border bg-muted/20 p-2">
                  <div className="flex h-3 overflow-hidden rounded-full border bg-muted">
                    {pctChamadosN3 > 0 && (
                      <div className="bg-gradient-to-r from-amber-400 to-orange-500" style={{ width: `${Math.min(100, pctChamadosN3)}%` }} />
                    )}
                    {pctRotinasN3 > 0 && (
                      <div className="bg-gradient-to-r from-rose-400 to-rose-500" style={{ width: `${Math.min(100, pctRotinasN3)}%` }} />
                    )}
                    <div className="bg-gradient-to-r from-emerald-400 to-emerald-500" style={{ width: `${pctTam}%` }} />
                    <div className="bg-gradient-to-r from-sky-400 to-sky-500" style={{ width: `${pctOwner}%` }} />
                    {pctMelhoriaPerf > 0 && (
                      <div className="bg-gradient-to-r from-indigo-400 to-indigo-600" style={{ width: `${Math.min(100, pctMelhoriaPerf)}%` }} />
                    )}
                    {pctTecnicasPerf > 0 && (
                      <div className="bg-gradient-to-r from-violet-500 to-fuchsia-500" style={{ width: `${Math.min(100, pctTecnicasPerf)}%` }} />
                    )}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1.5">
                       <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-emerald-700 dark:text-emerald-300">TAM</span>
                        <span className="tabular-nums text-muted-foreground">{formatNumber(horasTam)}h · {pctTam.toFixed(0)}%</span>
                      </div>
                      <Slider
                        value={[horasTam]}
                        onValueChange={([v]) => setHorasTam(v)}
                        min={0}
                        max={Math.max(1, Math.round(horasTotaisN3 - horasOwner))}
                        step={1}
                        rangeClassName="bg-emerald-500"
                        thumbClassName="h-6 w-6 border-emerald-600 bg-background shadow-md cursor-grab active:cursor-grabbing"
                      />
                    </div>
                    <div className="space-y-1.5">
                       <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-sky-700 dark:text-sky-300">Owner</span>
                        <span className="tabular-nums text-muted-foreground">{formatNumber(horasOwner)}h · {pctOwner.toFixed(0)}%</span>
                      </div>
                      <Slider
                        value={[horasOwner]}
                        onValueChange={([v]) => setHorasOwner(v)}
                        min={0}
                        max={Math.max(1, Math.round(horasTotaisN3 - horasTam))}
                        step={1}
                        rangeClassName="bg-sky-500"
                        thumbClassName="h-6 w-6 border-sky-600 bg-background shadow-md cursor-grab active:cursor-grabbing"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-indigo-700 dark:text-indigo-300">Melhoria</span>
                        <span className="tabular-nums text-muted-foreground">
                          {formatNumber(horasMelhoriaPerfClamped, 1)}h / {formatNumber(horasLivre, 1)}h
                        </span>
                      </div>
                      <Slider
                        value={[horasMelhoriaPerfClamped]}
                        onValueChange={([v]) => setHorasMelhoriaPerf(v)}
                        min={melhoriaPerfHardMin}
                        max={Math.max(melhoriaPerfHardMin + 1, Math.ceil(melhoriaPerfHardMax))}
                        step={1}
                        rangeClassName="bg-indigo-500"
                        thumbClassName="h-6 w-6 border-indigo-600 bg-background shadow-md cursor-grab active:cursor-grabbing"
                      />
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 text-[11px]">
                  <div className={`rounded px-1.5 py-1 border transition-all ${horasChamadosN3 > 0 ? "bg-amber-500/20 border-amber-500/60 ring-2 ring-amber-400/50 shadow-sm" : "bg-amber-500/10 border-amber-500/30"}`}>
                    <div className="text-muted-foreground">Chamados · {pctChamadosN3.toFixed(0)}%</div>
                    <div className={`font-semibold tabular-nums ${horasChamadosN3 > 0 ? "text-amber-700 dark:text-amber-300 text-sm" : ""}`}>{formatNumber(horasChamadosN3, 1)}h</div>
                  </div>
                  <div className={`rounded px-1.5 py-1 border transition-all ${horasRotinasN3 > 0 ? "bg-rose-500/20 border-rose-500/60 ring-2 ring-rose-400/50 shadow-sm" : "bg-rose-500/10 border-rose-500/30"}`}>
                    <div className="text-muted-foreground">Rotinas · {pctRotinasN3.toFixed(0)}%</div>
                    <div className={`font-semibold tabular-nums ${horasRotinasN3 > 0 ? "text-rose-700 dark:text-rose-300 text-sm" : ""}`}>{formatNumber(horasRotinasN3, 1)}h</div>
                  </div>
                  <div className={`rounded px-1.5 py-1 border transition-all ${horasTam > 0 ? "bg-emerald-500/20 border-emerald-500/60 ring-2 ring-emerald-400/50 shadow-sm" : "bg-emerald-500/10 border-emerald-500/30"}`}>
                    <div className="text-muted-foreground">TAM · {pctTam.toFixed(0)}%</div>
                    <div className={`font-semibold tabular-nums ${horasTam > 0 ? "text-emerald-700 dark:text-emerald-300 text-sm" : ""}`}>{formatNumber(horasTam)}h</div>
                  </div>
                  <div className={`rounded px-1.5 py-1 border transition-all ${horasOwner > 0 ? "bg-sky-500/20 border-sky-500/60 ring-2 ring-sky-400/50 shadow-sm" : "bg-sky-500/10 border-sky-500/30"}`}>
                    <div className="text-muted-foreground">Owner · {pctOwner.toFixed(0)}%</div>
                    <div className={`font-semibold tabular-nums ${horasOwner > 0 ? "text-sky-700 dark:text-sky-300 text-sm" : ""}`}>{formatNumber(horasOwner)}h</div>
                  </div>
                  <div className={`rounded px-1.5 py-1 border transition-all ${horasMelhoriaPerfClamped > 0 ? "bg-indigo-500/20 border-indigo-500/60 ring-2 ring-indigo-400/50 shadow-sm" : "bg-indigo-500/10 border-indigo-500/30"}`}>
                    <div className="text-muted-foreground">Melhoria · {pctMelhoriaPerf.toFixed(0)}%</div>
                    <div className={`font-semibold tabular-nums ${horasMelhoriaPerfClamped > 0 ? "text-indigo-700 dark:text-indigo-300 text-sm" : ""}`}>{formatNumber(horasMelhoriaPerfClamped, 1)}h</div>
                  </div>
                  <div className={`rounded px-1.5 py-1 border transition-all ${livreEstourado ? "bg-destructive/10 border-destructive/40" : horasTecnicasPerf > 0 ? "bg-violet-500/20 border-violet-500/60 ring-2 ring-violet-400/50 shadow-sm" : "bg-violet-500/10 border-violet-500/30"}`}>
                    <div className="text-muted-foreground">Horas Técnicas · {pctTecnicasPerf.toFixed(0)}%</div>
                    <div className={`font-semibold tabular-nums ${livreEstourado ? "text-destructive" : horasTecnicasPerf > 0 ? "text-violet-700 dark:text-violet-300 text-sm" : ""}`}>{formatNumber(horasTecnicasPerf, 1)}h</div>
                  </div>
                </div>
                {/* Valor isolado do pool N3 (Performance) */}
                {horasTotaisN3 > 0 && (() => {
                  const vHora = toSell(state.valorHoraN3);
                  const vTotal = horasTotaisN3 * vHora;
                  const vChamados = horasChamadosN3 * vHora;
                  const vRotinas = horasRotinasN3 * vHora;
                  const vTam = horasTam * vHora;
                  const vOwner = horasOwner * vHora;
                  const vMelhoria = horasMelhoriaPerfClamped * vHora;
                  const vTecnicas = horasTecnicasPerf * vHora;
                  return (
                    <div className="mt-2 rounded-md border border-primary/30 bg-primary/5 p-2 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          Valor isolado do pool N3 (venda)
                        </span>
                        <span className="text-xs font-extrabold text-primary tabular-nums">{formatBRL(vTotal)}</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 text-[10px]">
                        <div className="flex justify-between rounded bg-amber-500/10 border border-amber-500/30 px-1.5 py-0.5">
                          <span className="text-muted-foreground">Chamados</span>
                          <span className="font-semibold tabular-nums">{formatBRL(vChamados)}</span>
                        </div>
                        <div className="flex justify-between rounded bg-rose-500/10 border border-rose-500/30 px-1.5 py-0.5">
                          <span className="text-muted-foreground">Rotinas</span>
                          <span className="font-semibold tabular-nums">{formatBRL(vRotinas)}</span>
                        </div>
                        <div className="flex justify-between rounded bg-emerald-500/10 border border-emerald-500/30 px-1.5 py-0.5">
                          <span className="text-muted-foreground">TAM</span>
                          <span className="font-semibold tabular-nums">{formatBRL(vTam)}</span>
                        </div>
                        <div className="flex justify-between rounded bg-sky-500/10 border border-sky-500/30 px-1.5 py-0.5">
                          <span className="text-muted-foreground">Owner</span>
                          <span className="font-semibold tabular-nums">{formatBRL(vOwner)}</span>
                        </div>
                        <div className={`flex justify-between rounded px-1.5 py-0.5 border ${horasMelhoriaPerfClamped > 0 ? "bg-indigo-500/20 border-indigo-500/60 ring-1 ring-indigo-400/50" : "bg-indigo-500/10 border-indigo-500/30"}`}>
                          <span className="text-muted-foreground">Melhoria</span>
                          <span className={`font-semibold tabular-nums ${horasMelhoriaPerfClamped > 0 ? "text-indigo-700 dark:text-indigo-300" : ""}`}>{formatBRL(vMelhoria)}</span>
                        </div>
                        <div className={`flex justify-between rounded px-1.5 py-0.5 border ${horasTecnicasPerf > 0 ? "bg-violet-500/20 border-violet-500/60 ring-1 ring-violet-400/50" : "bg-violet-500/10 border-violet-500/30"}`}>
                          <span className="text-muted-foreground">Técnicas</span>
                          <span className={`font-semibold tabular-nums ${horasTecnicasPerf > 0 ? "text-violet-700 dark:text-violet-300" : ""}`}>{formatBRL(vTecnicas)}</span>
                        </div>
                      </div>
                      <p className="text-[9px] text-muted-foreground italic">
                        Corresponde à linha "Atendimento N3" do total Performance — exibido isolado para análise.
                      </p>
                    </div>
                  );
                })()}
              </div>
            </div>
            )}

            <GmudTable
              titulo="GMUDs vinculadas (Performance)"
              vazio="Nenhuma GMUD cadastrada para Performance."
              items={gmudPerformance.items}
              totals={gmudPerformance.totals}
              venda={gmudPerformance.venda}
              toSell={toSell}
              offSet={gmudsOffSet}
              onToggle={catCot.toggleGmud}
            />
            {(() => {
              const g = gerenciaisEmCamada("Performance");
              return g.items.length > 0 ? (
                <LayerRoutineTable
                onToggle={toggleRotina}
                onToggleAll={toggleRotinasEmLote}
                  titulo="Rotinas Gerenciais Selbetti"
                  items={g.items}
                  totals={g.totals}
                  descricao="Precificadas em separado — não consomem as horas contratadas para atuação técnica."
                />
              ) : null;
            })()}
            <CompositionFooter
              title="Total Smart Performance (venda)"
              total={smPerformanceVenda}
              parts={[
                { label: `Atendimento N3 (${formatNumber(state.horasN3Mensais)}h)`, value: toSell(results.custoN3) },
                ...(gmudPerformance.venda > 0 ? [{ label: "GMUDs (Performance)", value: gmudPerformance.venda }] : []),
                ...(gerenciaisVendaIn("Performance") > 0
                  ? [{ label: "Rotinas Gerenciais Selbetti", value: gerenciaisVendaIn("Performance") }]
                  : []),
              ]}
            />
          </div>
        )}

        <div className="rounded-lg border-2 border-primary/40 bg-primary/5 p-3 space-y-1.5">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
            Composição do valor total
          </p>
          {state.tierMonitor && (
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Smart Monitor</span>
              <span className="font-semibold tabular-nums">{formatBRL(smTotalVenda)}</span>
            </div>
          )}
          {state.tierFlow && (
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Smart Flow</span>
              <span className="font-semibold tabular-nums">{formatBRL(sflTotalVenda)}</span>
            </div>
          )}
          {state.tierOperation && (
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Smart Operation</span>
              <span className="font-semibold tabular-nums">{formatBRL(smOperationVenda)}</span>
            </div>
          )}
          {state.tierPerformance && (
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Smart Performance</span>
              <span className="font-semibold tabular-nums">{formatBRL(smPerformanceVenda)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-primary/30 pt-1.5">
            <span className="text-sm font-bold">Valor Total de Venda</span>
            <span className="text-base font-extrabold text-primary tabular-nums">{formatBRL(totalSelecionado)}</span>
          </div>
<PrecoClienteDetalhado parcelas={[{ preco:totalSelecionado, pisPerc:state.pisPerc, cofinsPerc:state.cofinsPerc, issPerc:state.issPerc }]} titulo="Preço mensal ao cliente" />
          <PrecoReformaInfo parcelas={[{ preco: totalSelecionado, pisPerc: state.pisPerc || 0, cofinsPerc: state.cofinsPerc || 0, issPerc: state.issPerc || 0 }]} className="mt-2" />
        </div>
      </CardContent>
    </Card>
    </AjustesRotinaContext.Provider>
  );
}

function CompositionFooter({
  title,
  total,
  parts,
}: {
  title: string;
  total: number;
  parts: { label: string; value: number }[];
}) {
  return (
    <div className="border-t pt-2 space-y-1">
      {parts.length > 1 && parts.map((p, i) => (
        <div key={i} className="flex justify-between text-[11px]">
          <span className="text-muted-foreground">{i === 0 ? "" : "+ "}{p.label}</span>
          <span className="font-semibold tabular-nums">{formatBRL(p.value)}</span>
        </div>
      ))}
      <div className="flex justify-between pt-1 border-t border-dashed">
        <span className="text-xs font-semibold">{title}</span>
        <span className="text-sm font-bold text-primary tabular-nums">{formatBRL(total)}</span>
      </div>
    </div>
  );
}

function LayerRoutineTable({
  titulo,
  items,
  totals,
  descricao,
  onToggle,
  onToggleAll,
}: {
  titulo: string;
  items: { id: string; grupo: string; rotina: string; automacao: boolean; off?: boolean; demanda: number; custo: number; venda: number }[];
  totals: { demanda: number; custo: number; venda: number };
  descricao?: string;
  onToggle?: (id: string) => void;
  onToggleAll?: (ids: string[], ativar: boolean) => void;
}) {
  const ativos = items.filter((i) => !i.off).length;
  const todosAtivos = items.length > 0 && ativos === items.length;
  return (
    <div className="rounded border bg-background p-2 space-y-1.5">
      <div className="flex items-center gap-1.5">
        <ListChecks className="h-3.5 w-3.5 text-emerald-600" />
        <p className="text-xs font-semibold">{titulo}</p>
        <span className="text-[10px] text-muted-foreground ml-auto">{ativos}/{items.length} item(ns)</span>
      </div>
      {descricao && (
        <p className="text-[10px] text-muted-foreground italic px-1">{descricao}</p>
      )}
      {onToggle && <ResumoAjustesRotinas ids={items.map((i) => i.id)} />}
      <div className="max-h-56 overflow-auto rounded border">
        <table className="w-full text-[11px]">
          <thead className="bg-muted sticky top-0">
            <tr>
              {onToggle && (
                <th className="w-7 px-1 py-1">
                  <input
                    type="checkbox"
                    className="h-3 w-3 accent-emerald-600 cursor-pointer"
                    checked={todosAtivos}
                    ref={(el) => { if (el) el.indeterminate = ativos > 0 && !todosAtivos; }}
                    onChange={() => onToggleAll?.(items.map((i) => i.id), !todosAtivos)}
                    title={todosAtivos ? "Desativar todas as rotinas" : "Ativar todas as rotinas"}
                  />
                </th>
              )}
              <th className="text-left px-2 py-1 font-medium">Rotina</th>
              <th className="text-right px-2 py-1 font-medium w-16">Ch/mês</th>
              <th className="text-right px-2 py-1 font-medium w-20">Custo</th>
              <th className="text-right px-2 py-1 font-medium w-20">Venda</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id} className={`border-t ${i.off ? "opacity-45" : ""}`}>
                {onToggle && (
                  <td className="px-1 py-1 text-center">
                    <input
                      type="checkbox"
                      className="h-3 w-3 accent-emerald-600 cursor-pointer"
                      checked={!i.off}
                      onChange={() => onToggle(i.id)}
                      title={i.off ? "Incluir rotina na precificação" : "Remover rotina da precificação"}
                    />
                  </td>
                )}
                <td className={`px-2 py-1 ${i.off ? "line-through" : ""}`}>
                  <span className="text-muted-foreground">{i.grupo} · </span>
                  {i.rotina}
                  {i.automacao && (
                    <span className="ml-1 text-[9px] text-primary">[auto]</span>
                  )}
                  {onToggle && <AjusteRotinaBotao id={i.id} />}
                </td>
                <td className="px-2 py-1 text-right tabular-nums">{i.demanda.toFixed(1)}</td>
                <td className="px-2 py-1 text-right tabular-nums">{formatBRL(i.custo)}</td>
                <td className="px-2 py-1 text-right tabular-nums font-semibold">{formatBRL(i.venda)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-muted sticky bottom-0">
            <tr>
              {onToggle && <td className="px-1 py-1" />}
              <td className="px-2 py-1 font-semibold">Total</td>
              <td className="px-2 py-1 text-right font-semibold tabular-nums">{totals.demanda.toFixed(1)}</td>
              <td className="px-2 py-1 text-right font-semibold tabular-nums">{formatBRL(totals.custo)}</td>
              <td className="px-2 py-1 text-right font-bold text-primary tabular-nums">{formatBRL(totals.venda)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

function GmudTable({
  titulo,
  vazio,
  items,
  totals,
  venda,
  toSell,
  offSet,
  onToggle,
}: {
  titulo: string;
  vazio: string;
  items: GmudComputed[];
  totals: { chamados: number; horasN3: number; custo: number };
  venda: number;
  toSell: (c: number) => number;
  offSet?: Set<string>;
  onToggle?: (id: string) => void;
}) {
  if (items.length === 0) return null;
  const ativos = items.filter((g) => !offSet?.has(g.id)).length;
  return (
    <div className="rounded border bg-background p-2 space-y-1.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <GitBranch className="h-3.5 w-3.5 text-indigo-600" />
          <p className="text-xs font-semibold">{titulo}</p>
        </div>
        <span className="text-[10px] text-muted-foreground">
          {ativos}/{items.length} GMUD{items.length === 1 ? "" : "s"}
        </span>
      </div>
      <div className="max-h-56 overflow-auto rounded border">
        <table className="w-full text-[11px]">
          <thead className="bg-muted sticky top-0">
            <tr>
              {onToggle && <th className="w-7 px-1 py-1" />}
              <th className="text-left px-2 py-1 font-medium">Descrição</th>
              <th className="text-left px-2 py-1 font-medium w-20">Tipo</th>
              <th className="text-left px-2 py-1 font-medium w-24">Frequência</th>
              <th className="text-right px-2 py-1 font-medium w-16">Ch/mês</th>
              <th className="text-right px-2 py-1 font-medium w-16">Horas N3 / Automação</th>
              <th className="text-right px-2 py-1 font-medium w-20">Venda</th>
            </tr>
          </thead>
          <tbody>
            {items.map((g) => (
              <tr key={g.id} className={`border-t ${offSet?.has(g.id) ? "opacity-45" : ""}`}>
                {onToggle && (
                  <td className="px-1 py-1 text-center">
                    <input
                      type="checkbox"
                      className="h-3 w-3 accent-emerald-600 cursor-pointer"
                      checked={!offSet?.has(g.id)}
                      onChange={() => onToggle(g.id)}
                      title={offSet?.has(g.id) ? "Incluir GMUD na precificação" : "Remover GMUD da precificação"}
                    />
                  </td>
                )}
                <td className={`px-2 py-1 ${offSet?.has(g.id) ? "line-through" : ""}`}>{g.descricao}</td>
                <td className="px-2 py-1 text-[10px] text-muted-foreground">{g.tipo}</td>
                <td className="px-2 py-1 text-[10px] text-muted-foreground">{g.frequencia}</td>
                <td className="px-2 py-1 text-right tabular-nums">{g.chamadosMes.toFixed(2)}</td>
                <td className="px-2 py-1 text-right tabular-nums">{g.horasN3.toFixed(2)}</td>
                <td className="px-2 py-1 text-right tabular-nums font-semibold">{formatBRL(toSell(g.custo))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-muted sticky bottom-0">
            <tr>
              <td className="px-2 py-1 font-semibold" colSpan={onToggle ? 4 : 3}>Total</td>
              <td className="px-2 py-1 text-right font-semibold tabular-nums">{totals.chamados.toFixed(2)}</td>
              <td className="px-2 py-1 text-right font-semibold tabular-nums">{totals.horasN3.toFixed(2)}</td>
              <td className="px-2 py-1 text-right font-bold text-primary tabular-nums">{formatBRL(venda)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

function PerformanceBlock({
  titulo,
  vazio,
  data,
  hourRate,
  hourRateSell,
  onToggle,
  onToggleAll,
}: {
  titulo: string;
  vazio: string;
  data: {
    items: { id: string; grupo: string; rotina: string; automacao: boolean; off?: boolean; demanda: number; horas: number; horasMes: number; cac: number; custo: number; venda: number }[];
    totals: { demanda: number; horasMes: number; cac: number; custo: number; venda: number };
    isComplex: boolean;
  };
  hourRate?: number;
  hourRateSell?: number;
  onToggle?: (id: string) => void;
  onToggleAll?: (ids: string[], ativar: boolean) => void;
}) {
  const isComplex = data.isComplex;
  const ativosCount = data.items.filter((i) => !i.off).length;
  const todosAtivos = data.items.length > 0 && ativosCount === data.items.length;
  return (
    <div className="rounded border bg-background p-2 space-y-1.5">
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          <ListChecks className="h-3.5 w-3.5 text-violet-600" />
          <p className="text-xs font-semibold">{titulo}</p>
        </div>
        {isComplex && hourRateSell !== undefined && (
          <span className="text-[10px] text-muted-foreground">
            valor/hora N3 / Automação: {formatBRL(hourRateSell)}
          </span>
        )}
      </div>
      {data.items.length === 0 ? (
        <p className="text-[11px] text-muted-foreground italic px-1 py-2">{vazio}</p>
      ) : (
        <div className="max-h-56 overflow-auto rounded border">
          <table className="w-full text-[11px]">
            <thead className="bg-muted sticky top-0">
              <tr>
                {onToggle && (
                  <th className="w-7 px-1 py-1">
                    <input
                      type="checkbox"
                      className="h-3 w-3 accent-violet-600 cursor-pointer"
                      checked={todosAtivos}
                      ref={(el) => { if (el) el.indeterminate = ativosCount > 0 && !todosAtivos; }}
                      onChange={() => onToggleAll?.(data.items.map((i) => i.id), !todosAtivos)}
                      title={todosAtivos ? "Desativar todas as rotinas" : "Ativar todas as rotinas"}
                    />
                  </th>
                )}
                <th className="text-left px-2 py-1 font-medium">Rotina</th>
                <th className="text-right px-2 py-1 font-medium w-16">
                  {isComplex ? "Exec/mês" : "Ch/mês"}
                </th>
                {isComplex && <th className="text-right px-2 py-1 font-medium w-16">Horas/mês</th>}
                {!isComplex && <th className="text-right px-2 py-1 font-medium w-14">CAC</th>}
                <th className="text-right px-2 py-1 font-medium w-20">Custo</th>
                <th className="text-right px-2 py-1 font-medium w-20">Venda</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((i) => (
                <tr key={i.id} className={`border-t ${i.off ? "opacity-45" : ""}`}>
                  {onToggle && (
                    <td className="px-1 py-1 text-center">
                      <input
                        type="checkbox"
                        className="h-3 w-3 accent-violet-600 cursor-pointer"
                        checked={!i.off}
                        onChange={() => onToggle(i.id)}
                        title={i.off ? "Incluir rotina na precificação" : "Remover rotina da precificação"}
                      />
                    </td>
                  )}
                  <td className={`px-2 py-1 ${i.off ? "line-through" : ""}`}>
                    <span className="text-muted-foreground">{i.grupo} · </span>
                    {i.rotina}
                    {i.automacao && <span className="ml-1 text-[9px] text-primary">[auto]</span>}
                    {isComplex && (
                      <span className="ml-1 text-[9px] text-muted-foreground">({i.horas}h/exec)</span>
                    )}
                  </td>
                  <td className="px-2 py-1 text-right tabular-nums">{i.demanda.toFixed(1)}</td>
                  {isComplex && (
                    <td className="px-2 py-1 text-right tabular-nums">{i.horasMes.toFixed(1)}</td>
                  )}
                  {!isComplex && (
                    <td className="px-2 py-1 text-right tabular-nums">{i.cac.toFixed(2)}</td>
                  )}
                  <td className="px-2 py-1 text-right tabular-nums">{formatBRL(i.custo)}</td>
                  <td className="px-2 py-1 text-right tabular-nums font-semibold">{formatBRL(i.venda)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-muted sticky bottom-0">
              <tr>
                {onToggle && <td className="px-1 py-1" />}
                <td className="px-2 py-1 font-semibold">Total</td>
                <td className="px-2 py-1 text-right font-semibold tabular-nums">{data.totals.demanda.toFixed(1)}</td>
                {isComplex && (
                  <td className="px-2 py-1 text-right font-semibold tabular-nums">{data.totals.horasMes.toFixed(1)}</td>
                )}
                {!isComplex && (
                  <td className="px-2 py-1 text-right font-semibold tabular-nums">{data.totals.cac.toFixed(2)}</td>
                )}
                <td className="px-2 py-1 text-right font-semibold tabular-nums">{formatBRL(data.totals.custo)}</td>
                <td className="px-2 py-1 text-right font-bold text-primary tabular-nums">{formatBRL(data.totals.venda)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}