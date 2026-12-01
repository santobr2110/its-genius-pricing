import { Moon, Sun, UserRound, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { GatesCalcSd, ResultadoCalculoSd } from "@/lib/serviceDesk/calculo";
import { faixaSaturacaoSd, iconesPessoasSd, montarPainelOperacionalSd, type SaturacaoSd } from "@/lib/serviceDesk/saturacao";

const num = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (n: number) => `${(n * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const REGIMES = {
  Pool: { etiqueta: "Custo proporcional · fatia de pool", frase: "Fatia deste cliente num time compartilhado. FTE fracionário é legítimo; contratar ou realocar gente de verdade é decisão estratégica do time interno, não obrigação automática deste número." },
  Semidedicado: { etiqueta: "Presença exclusiva sem pool", frase: "O piso do Erlang vale e o fator de penalização de 1,3 precifica a ineficiência de não diluir o pico entre clientes." },
  Dedicado: { etiqueta: "Presença exclusiva · pessoa inteira", frase: "Time remoto exclusivo deste cliente, custo integral sem fator de penalização. Mesma natureza do painel de Sites: headcount, não fatia de pool." },
};

function Pessoas({ valor, label, noturno = false }: { valor: number; label: string; noturno?: boolean }) {
  return <div className="space-y-1.5">
    <p className="text-xs flex items-center gap-1.5">{noturno ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}<span>{label} · <b className="tabular-nums">{num(valor)}</b></span></p>
    <div className="flex flex-wrap gap-1 sd-healthy" aria-label={`${num(valor)} ${label}`}>
      {iconesPessoasSd(valor).map((i) => <UserRound aria-hidden key={i} className={`h-5 w-5 shrink-0 ${noturno ? "fill-current" : "fill-none"}`} />)}
      {valor === 0 && <span className="text-xs text-muted-foreground">—</span>}
    </div>
  </div>;
}

function Barra({ valor, compacta = false }: { valor: number; compacta?: boolean }) {
  return <div role="meter" aria-label="Saturação da alocação" aria-valuemin={0} aria-valuemax={100} aria-valuenow={valor * 100} aria-valuetext={pct(valor)} className={`overflow-hidden rounded-sm sd-track ${compacta ? "h-2" : "h-4"}`}>
    <div className={`h-full ${valor < 0.4 ? "sd-bar-spare" : "sd-bar"}`} style={{ width: `${Math.min(100, Math.max(0, valor * 100))}%` }} />
  </div>;
}

function Saturacao({ s, pool }: { s: SaturacaoSd; pool: boolean }) {
  if (s.saturacao === null) return <p className="text-sm text-muted-foreground">— Sem alocação de atendimento remoto nesta janela.</p>;
  return <div className="space-y-2 border-y py-4">
    <div className="flex items-center justify-between gap-2"><h3 className="font-medium text-sm">Saturação da alocação</h3><strong className={`text-2xl tabular-nums ${s.saturacao < 0.4 ? "sd-spare" : "sd-healthy"}`}>{pct(s.saturacao)}</strong></div>
    {pool ? <p className="text-xs text-muted-foreground">Rateio proporcional — não há folga nem déficit individual num time compartilhado.</p> : <><Barra valor={s.saturacao} /><p className="text-xs text-muted-foreground">{faixaSaturacaoSd(s.saturacao)}</p></>}
    <div className="flex flex-wrap justify-between gap-2 text-xs tabular-nums"><span>Demanda: <b>{num(s.necessidade)}</b> {s.unidade === "fte" ? "FTE" : "posto"}</span><span>Folga paga: <b>{num(s.folga)}</b></span><span>Alocado: <b>{num(s.alocado)}</b> {s.unidade === "fte" ? "FTE" : "posto"}</span></div>
  </div>;
}

export interface PainelOperacionalProps { calc: ResultadoCalculoSd; gates: GatesCalcSd; params: Record<string, unknown> }

export function PainelOperacional({ calc, gates, params }: PainelOperacionalProps) {
  const p = montarPainelOperacionalSd(calc, gates, params);
  const descricao = REGIMES[calc.regime];
  return <section className="sd-operacional space-y-4" aria-label="Resultado da operação">
    <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-lg font-semibold">Resultado da operação</h2><p className="text-xs text-muted-foreground">Regime {calc.regime} · a janela decide a escala das pessoas, não o volume por si só</p></div>
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="min-w-0 flex flex-col">
        <CardHeader className="p-4 pb-3"><div className="flex flex-wrap justify-between items-center gap-2"><CardTitle className="text-sm flex items-center gap-2"><Users className="h-4 w-4 sd-healthy" />Atendimento remoto — N1</CardTitle><p className="text-[11px] font-semibold sd-healthy">{descricao.etiqueta}</p></div><p className="text-xs text-muted-foreground leading-relaxed">{descricao.frase}</p></CardHeader>
        <CardContent className="p-4 pt-0 space-y-3 flex-1">
          {p.janela === "24x7" ? <div className="space-y-3"><p className="text-sm font-medium">Escala 12x36 · {num(calc.n1.fracaoPosto)} postos · {num(calc.n1.fte12x36)} pessoas</p><div className="grid gap-3 sm:grid-cols-2"><Pessoas valor={p.pessoasN1Noturno} label="Noturno com adicional" noturno /><Pessoas valor={p.pessoasN1Rotacao} label="Diurno da rotação sem adicional" /></div><Pessoas valor={calc.n1.reforco} label="Reforço 8x5" /></div> : <><Pessoas valor={calc.n1.fteCobrado} label="Equipe 8x5 (FTE)" /><p className="text-xs text-muted-foreground">— Não há escala 12x36 fora de 24x7.</p></>}
          <Saturacao s={p.saturacao} pool={calc.regime === "Pool"} />
          {calc.pisoErlangAplicado ? <p className="text-xs border-l-2 border-primary pl-3 leading-relaxed">O piso do Erlang C está sendo aplicado: a fila é exclusiva deste cliente e precisa de {p.agentesPico} agentes no pico para bater a meta de TME de {p.tmeAlvoSegundos} s.</p> : calc.regime === "Pool" && <p className="text-xs text-muted-foreground">Piso do Erlang não se aplica em Pool — a presença mínima é compartilhada entre os clientes do pool.</p>}
        </CardContent>
        <div className="mx-4 mb-4 border-t pt-3 flex justify-between gap-2 text-xs"><span>Custo do N1</span><strong className="tabular-nums">{brl(calc.n1.custoN1)}</strong></div>
      </Card>
      <Card className="min-w-0 flex flex-col">
        <CardHeader className="p-4 pb-3"><div className="flex flex-wrap justify-between items-center gap-2"><CardTitle className="text-sm">Sites presenciais — campo</CardTitle><p className="text-[11px] font-semibold sd-healthy">Headcount físico · pessoas inteiras</p></div><p className="text-xs text-muted-foreground leading-relaxed">Volume próprio dos sites, disjunto do Gate 4. Números inteiros: não dá para contratar fração de pessoa, então o arredondamento é sempre para cima e a folga é capacidade paga.</p></CardHeader>
        <CardContent className="p-4 pt-0 space-y-3 flex-1">
          {!p.presencialAtivo ? <p className="text-sm text-muted-foreground">— Atendimento presencial não ativo.</p> : <>
            {p.sites.length === 0 && <p className="text-sm text-muted-foreground">— Nenhum site cadastrado.</p>}
            {p.sites.map((s, i) => <div key={i} className="grid gap-2 border-b pb-3 sm:grid-cols-[minmax(80px,1fr)_auto_minmax(0,2fr)] items-center">
              <p className="text-xs font-semibold break-words">{s.nome || `Site ${i + 1}`}</p>
              <div className="flex flex-wrap gap-1 sd-healthy" aria-label={`${s.fte} pessoas no site`}>
                {iconesPessoasSd(s.fte).map((j) => <UserRound key={j} aria-hidden className="h-4 w-4 fill-current" />)}<span className="text-xs tabular-nums">{s.fte}</span>
              </div>
              <div className="space-y-1">
                {s.saturacao !== null ? <><Barra valor={s.saturacao} compacta /><p className="text-[11px] tabular-nums text-muted-foreground">Volume de {num(s.volumeBase)} de {num(s.capacidade)} de capacidade · <b>{pct(s.saturacao)}</b></p></> : s.volumeDiurno > 0 && s.credito > 0 ? <p className="text-xs text-muted-foreground">Coberto pela rotação diurna do pool noturno — sem equipe 8x5 própria.</p> : <p className="text-xs text-muted-foreground">— Sem demanda diurna alocada.</p>}
                {s.credito > 0 && <p className="text-[11px] tabular-nums text-muted-foreground">{num(Math.round(s.volumeDiurno))} chamados · {num(Math.round(s.credito))} de capacidade creditada do pool</p>}
              </div>
            </div>)}
            <div className="space-y-3"><p className="text-sm font-medium">Pool noturno compartilhado</p>{p.janela !== "24x7" ? <p className="text-xs text-muted-foreground">— Não há escala 12x36 fora de 24x7.</p> : p.poolNoturno === null ? <p className="text-xs text-muted-foreground">— Sem demanda noturna nos sites.</p> : <>
              <p className="text-xs tabular-nums">{num(calc.sites.postosNoturnos)} postos · {num(calc.sites.fte12x36)} pessoas · <b>{pct(p.poolNoturno)}</b> de saturação</p><Barra valor={p.poolNoturno} /><p className="text-xs text-muted-foreground">{faixaSaturacaoSd(p.poolNoturno)} · {num(calc.sites.volumeNoturnoTotal)} noturnos + diurno absorvido sobre {num(calc.sites.postosNoturnos * (calc.sites.capacidadeNoturnaPosto + calc.sites.capacidadeDiurnaPosto))} chamados/mês</p><div className="grid gap-3 sm:grid-cols-2"><Pessoas valor={p.pessoasCampoNoturno} label="Noturno com adicional" noturno /><Pessoas valor={p.pessoasCampoRotacao} label="Diurno da rotação sem adicional" /></div>
              <p className="text-xs text-muted-foreground">A rotação diurna deste pool entrega {num(Math.round(p.creditoDiurnoPool))} chamados/mês de capacidade diurna, rateada entre os sites na proporção do volume de cada um. Sem isso o modelo contrataria técnicos 8x5 para trabalho que a escala já cobre.</p>
              {p.plantaoRegional && <p role="alert" className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">⚠ O pool noturno é um plantão regional: um posto atende todos os sites na madrugada e sua rotação diurna é rateada entre eles. Se os sites forem distantes, isso precisa estar declarado na proposta.</p>}
            </>}</div>
          </>}
        </CardContent>
        <div className="mx-4 mb-4 border-t pt-3 flex justify-between gap-2 text-xs"><span>Custo dos sites</span><strong className="tabular-nums">{brl(calc.sites.custoSites)}</strong></div>
      </Card>
    </div>
  </section>;
}

export function ComposicaoTime({ calc, gates, params }: PainelOperacionalProps) {
  const p = montarPainelOperacionalSd(calc, gates, params);
  const itens = [
    { label: calc.regime === "Pool" ? "FTE equivalente (fatia do pool)" : "FTE N1 remoto", valor: p.time.fteN1 },
    { label: "Pessoas em campo", valor: p.time.pessoasCampo },
    ...(calc.regime === "Pool" ? [] : [{ label: "Headcount total", valor: p.time.headcountFisico }]),
    { label: "Chamados/mês (remoto + campo)", valor: p.chamadosMes },
  ];
  return <section className="space-y-3 min-w-0" aria-label="Composição do time"><h2 className="text-base font-semibold">Composição do time</h2><div className="grid grid-cols-2 xl:grid-cols-4 gap-3">{itens.map((item) => <Card key={item.label}><CardContent className="p-4"><p className="text-xs text-muted-foreground min-h-8">{item.label}</p><p className="text-2xl font-semibold tabular-nums">{num(item.valor)}</p></CardContent></Card>)}</div><p className="text-xs text-muted-foreground">Headcount físico é informativo: o arredondamento de pessoas não entra no preço.{calc.regime === "Pool" && " A fatia do pool não é somada a pessoas físicas."}</p></section>;
}