import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, Route, Routes } from "react-router-dom";
import { toast } from "sonner";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/contexts/AuthContext";
import { useSdParams, type SdParamRow } from "@/hooks/useSdParams";
import { useSdPerfis, type SdPerfilRow } from "@/hooks/useSdPerfis";
import { useSdRotinas, type SdRotinaRow } from "@/hooks/useSdRotinas";
import { capacidadeMensalFTE, capacidadesPosto24x7, custoFixoContrato, custoPorPosicao } from "@/lib/serviceDesk/dimensionamento";
import { SD_BASE } from "./useSdState";
import { validarFaixasEndpoint, type FaixaEndpoint } from "./endpointFaixas";

const BASE = `${SD_BASE}/configuracoes`;
const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const num = (n: number, d = 2) => n.toLocaleString("pt-BR", { maximumFractionDigits: d });
const limpo = (n: number) => Math.round(n * 1e10) / 1e10;
const falha = (e: unknown) => toast.error((e as Error).message);
const GRUPO_TELA: Record<string, string> = { operacao: "operacao", n1: "equipe-n1", perfil: "equipe-n1", n2: "equipe-n2", campo: "campo", sla: "sla", endpoint: "endpoint", rotinas: "rotinas", contrato: "contrato", financeiro: "contrato" };
const SUFIXO: Record<string, string> = { percentual: "%", moeda: "R$", minutos: "min", segundos: "s" };

function useAdmin() { return useAuth().can("page.sd.admin"); }

function StatusBadge({ status }: { status: string }) {
  return status === "a_confirmar" ? <Badge variant="outline" className="border-amber-500/60 text-amber-700 dark:text-amber-400">A confirmar</Badge> : <Badge variant="secondary">Confirmado</Badge>;
}

function CampoParam({ r, admin, salvar }: { r: SdParamRow; admin: boolean; salvar: ReturnType<typeof useSdParams>["salvar"] }) {
  const pct = r.tipo === "percentual" && r.grupo !== "financeiro";
  const atual = Number(r.value);
  const exibido = pct ? limpo(atual * 100) : atual;
  const [v, setV] = useState(String(exibido));
  useEffect(() => setV(String(exibido)), [exibido]);
  const gravar = async () => {
    const n = Number(v.replace(",", "."));
    if (!Number.isFinite(n) || n < 0) { toast.error("Valor inválido"); setV(String(exibido)); return; }
    const novo = pct ? limpo(n / 100) : n;
    if (novo === atual) return;
    try { await salvar([{ key: r.key, value: novo }]); toast.success("Salvo"); } catch (e) { falha(e); }
  };
  return (
    <TableRow>
      <TableCell><p className="text-sm">{r.label}</p>{r.descricao && <p className="text-[11px] text-muted-foreground max-w-xl">{r.descricao}</p>}</TableCell>
      <TableCell className="w-48"><div className="flex items-center gap-1.5">
        <Input aria-label={r.label} type="number" step="any" value={v} disabled={!admin} onChange={(e) => setV(e.target.value)} onBlur={gravar} className="h-8 text-right" />
        <span className="text-xs text-muted-foreground w-8">{SUFIXO[r.tipo] ?? ""}</span></div></TableCell>
      <TableCell className="w-40"><div className="flex items-center gap-2">
        <Switch aria-label={`${r.label} a confirmar`} checked={r.status === "a_confirmar"} disabled={!admin} onCheckedChange={async (c) => { try { await salvar([{ key: r.key, value: r.value, status: c ? "a_confirmar" : "confirmado" }]); } catch (e) { falha(e); } }} />
        <StatusBadge status={r.status} /></div></TableCell>
    </TableRow>
  );
}

function GradeParams({ titulo, linhas, admin, salvar, desc }: { titulo: string; desc?: string; linhas: SdParamRow[]; admin: boolean; salvar: ReturnType<typeof useSdParams>["salvar"] }) {
  return (
    <Card><CardHeader><CardTitle className="text-base">{titulo}</CardTitle>{desc && <p className="text-xs text-muted-foreground">{desc}</p>}</CardHeader><CardContent>
      <Table><TableHeader><TableRow><TableHead>Parâmetro</TableHead><TableHead>Valor</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
        <TableBody>{linhas.map((r) => <CampoParam key={r.key} r={r} admin={admin} salvar={salvar} />)}</TableBody></Table>
    </CardContent></Card>
  );
}

const doGrupo = (linhas: SdParamRow[], g: string) => linhas.filter((r) => r.grupo === g).sort((a, b) => a.ordem - b.ordem);

function Leitura({ titulo, itens }: { titulo: string; itens: [string, string][] }) {
  return (
    <Card className="border-primary/40 bg-primary/5"><CardHeader className="pb-2"><CardTitle className="text-sm">{titulo}</CardTitle></CardHeader><CardContent>
      <dl className="grid grid-cols-2 md:grid-cols-3 gap-3">{itens.map(([k, v]) => <div key={k}><dt className="text-[11px] text-muted-foreground">{k}</dt><dd className="text-lg font-semibold tabular-nums">{v}</dd></div>)}</dl>
    </CardContent></Card>
  );
}

function Perfis({ papeis, perfis, admin, salvar }: { papeis: string[]; perfis: SdPerfilRow[]; admin: boolean; salvar: ReturnType<typeof useSdPerfis>["salvar"] }) {
  const lista = perfis.filter((p) => papeis.includes(p.papel));
  const run = async (p: Partial<SdPerfilRow> & { id: string }) => { try { await salvar([p]); toast.success("Salvo"); } catch (e) { falha(e); } };
  return (
    <Card><CardHeader><CardTitle className="text-base">Perfis salariais</CardTitle><p className="text-xs text-muted-foreground">O perfil padrão de cada papel é o usado quando a cotação não escolhe outro.</p></CardHeader><CardContent>
      <Table><TableHeader><TableRow><TableHead>Papel</TableHead><TableHead>Senioridade</TableHead><TableHead className="w-40">Salário base (R$)</TableHead><TableHead>Padrão</TableHead><TableHead>Ativo</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
        <TableBody>{lista.map((p) => (
          <TableRow key={p.id}><TableCell>{p.papel}</TableCell><TableCell>{p.senioridade}</TableCell>
            <TableCell><Input aria-label={`Salário ${p.papel} ${p.senioridade}`} key={p.salario_base} type="number" step="0.01" defaultValue={p.salario_base} disabled={!admin} className="h-8 text-right"
              onBlur={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v > 0 && v !== p.salario_base) run({ id: p.id, salario_base: v }); }} /></TableCell>
            <TableCell><Switch checked={p.padrao} disabled={!admin || p.padrao} onCheckedChange={() => run({ id: p.id, papel: p.papel, padrao: true })} /></TableCell>
            <TableCell><Switch checked={p.ativo} disabled={!admin || p.padrao} onCheckedChange={(c) => run({ id: p.id, ativo: c })} /></TableCell>
            <TableCell><div className="flex items-center gap-2"><Switch checked={p.status === "a_confirmar"} disabled={!admin} onCheckedChange={(c) => run({ id: p.id, status: c ? "a_confirmar" : "confirmado" })} /><StatusBadge status={p.status} /></div></TableCell></TableRow>
        ))}</TableBody></Table>
    </CardContent></Card>
  );
}

type Ctx = { sp: ReturnType<typeof useSdParams>; sf: ReturnType<typeof useSdPerfis>; admin: boolean };
const n = (sp: Ctx["sp"], k: string) => Number(sp.params[k] ?? NaN);
const custoGrupo = (sp: Ctx["sp"], g: string, sal: number, noturno: number) => custoPorPosicao({ salarioBase: sal, adicionalNoturno: noturno, encargos: n(sp, `${g}.encargos`), beneficios: n(sp, `${g}.beneficios`), gestaoSupervisao: n(sp, `${g}.gestaoSupervisao`), equipamentos: n(sp, `${g}.equipamentos`) });
const padrao = (sf: Ctx["sf"], papel: string) => sf.perfis.find((p) => p.papel === papel && p.padrao)?.salario_base ?? NaN;

function Operacao({ sp, admin }: Ctx) {
  const cap = capacidadeMensalFTE({ diasUteis: n(sp, "operacao.diasUteis"), horasTurno: n(sp, "operacao.horasTurno"), ocupacao: n(sp, "operacao.ocupacao"), ahtMinutos: n(sp, "operacao.ahtMinutos") });
  const p = capacidadesPosto24x7({ capacidadeMensalFTE: cap, diasUteis: n(sp, "operacao.diasUteis"), horasTurno: n(sp, "operacao.horasTurno"), horasNoturnas: n(sp, "operacao.horasNoturnas"), diasCorridos: n(sp, "operacao.diasCorridos") });
  return <>
    <GradeParams titulo="Parâmetros de Operação" linhas={doGrupo(sp.linhas, "operacao")} admin={admin} salvar={sp.salvar} />
    <Leitura titulo="Capacidade derivada" itens={[["Chamados/mês por FTE", num(cap, 0)], ["Chamados/dia por FTE", num(cap / n(sp, "operacao.diasUteis"), 1)], ["Chamados/hora por FTE", num(p.chamadosPorHora)], ["Posto 24x7 — capacidade noturna/mês", num(p.capacidadeNoturna, 0)], ["Posto 24x7 — capacidade diurna/mês", num(p.capacidadeDiurna, 0)]]} />
  </>;
}

function Equipe({ sp, sf, admin, grupo, papeis, titulo, noturno }: Ctx & { grupo: string; papeis: string[]; titulo: string; noturno: boolean }) {
  const itens: [string, string][] = [];
  papeis.forEach((papel) => {
    const sal = padrao(sf, papel); if (!Number.isFinite(sal)) return;
    itens.push([`${papel} — posição 8x5`, brl(custoGrupo(sp, grupo, sal, 0))]);
    if (noturno) itens.push([`${papel} — posição 12x36 noturna`, brl(custoGrupo(sp, grupo, sal, n(sp, `${grupo}.adicionalNoturno`)))]);
  });
  return <>
    <GradeParams titulo={titulo} linhas={doGrupo(sp.linhas, grupo)} admin={admin} salvar={sp.salvar} />
    {grupo === "n1" && <GradeParams titulo="Perfil" linhas={doGrupo(sp.linhas, "perfil")} admin={admin} salvar={sp.salvar} />}
    <Perfis papeis={papeis} perfis={sf.perfis} admin={admin} salvar={sf.salvar} />
    <Leitura titulo="Custo mensal por posição (perfil padrão)" itens={itens} />
  </>;
}

function Sla({ sp, admin }: Ctx) {
  const g = doGrupo(sp.linhas, "sla");
  return <>
    <GradeParams titulo="Dimensionamento" desc="Entram no cálculo da equipe N1 (Erlang C)." linhas={g.filter((r) => r.key === "sla.tmeAlvoSegundos" || r.key.startsWith("sla.pico"))} admin={admin} salvar={sp.salvar} />
    <GradeParams titulo="Indicadores reportados" desc="Compromissos apresentados ao cliente; não alteram o preço." linhas={g.filter((r) => r.key !== "sla.tmeAlvoSegundos" && !r.key.startsWith("sla.pico"))} admin={admin} salvar={sp.salvar} />
  </>;
}

function Rotinas({ admin, sp }: { admin: boolean; sp: ReturnType<typeof useSdParams> }) {
  const regra = sp.linhas.find((r) => r.key === "rotinas.fieldExigeSitePresencial");
  const { rotinas, loading, salvar } = useSdRotinas();
  const [nova, setNova] = useState("");
  const run = async (p: Partial<SdRotinaRow>) => { try { await salvar([p]); } catch (e) { falha(e); } };
  if (loading) return <Loader2 className="h-4 w-4 animate-spin" />;
  const sel = (r: SdRotinaRow, campo: keyof SdRotinaRow, ops: string[]) => (
    <Select value={String(r[campo])} disabled={!admin} onValueChange={(v) => run({ id: r.id, [campo]: v })}><SelectTrigger className="h-8"><SelectValue /></SelectTrigger><SelectContent>{ops.map((o) => <SelectItem key={o} value={o}>{o === "Avancado" ? "Avançado" : o === "field" ? "Presencial" : o === "remoto" ? "Remoto" : o}</SelectItem>)}</SelectContent></Select>
  );
  return (<>
    {regra && <Card><CardHeader><CardTitle className="text-base">Regra das rotinas de campo {regra.status === "a_confirmar" && <span className="ml-2 text-xs font-normal text-amber-600">A confirmar</span>}</CardTitle><p className="text-xs text-muted-foreground">{regra.descricao}</p></CardHeader><CardContent>
      <label className="flex items-center gap-3 text-sm"><Switch aria-label={regra.label} checked={regra.value === true} disabled={!admin} onCheckedChange={async (c) => { try { await sp.salvar([{ key: regra.key, value: c }]); } catch (e) { falha(e); } }} />{regra.label}</label>
    </CardContent></Card>}
    <Card><CardHeader><CardTitle className="text-base">Rotinas Preventivas ({rotinas.length})</CardTitle><p className="text-xs text-muted-foreground">Pacote Base soma à demanda do pool N2; pacote Avançado é item à parte no preço. Rotinas não são apagadas — desative quando sair de uso.</p></CardHeader><CardContent className="space-y-3">
      <Table><TableHeader><TableRow><TableHead>Rotina</TableHead><TableHead className="w-32">Pacote</TableHead><TableHead className="w-36">Frequência</TableHead><TableHead className="w-28">Chamados eq./mês</TableHead><TableHead className="w-32">Execução</TableHead><TableHead>Automatizada</TableHead><TableHead>Ativa</TableHead></TableRow></TableHeader>
        <TableBody>{rotinas.map((r) => (
          <TableRow key={r.id} className={r.ativa ? "" : "opacity-50"}>
            <TableCell><Input key={r.nome} defaultValue={r.nome} disabled={!admin} className="h-8" onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== r.nome) run({ id: r.id, nome: v }); }} /></TableCell>
            <TableCell>{sel(r, "pacote", ["Base", "Avancado"])}</TableCell>
            <TableCell>{sel(r, "frequencia", ["Semanal", "Quinzenal", "Mensal", "Trimestral", "Semestral"])}</TableCell>
            <TableCell><Input key={r.chamados_equiv_mes} type="number" step="any" defaultValue={r.chamados_equiv_mes} disabled={!admin} className="h-8 text-right" onBlur={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v >= 0 && v !== r.chamados_equiv_mes) run({ id: r.id, chamados_equiv_mes: v }); }} /></TableCell>
            <TableCell>{sel(r, "execucao", ["remoto", "field"])}</TableCell>
            <TableCell><Switch checked={r.automatizada} disabled={!admin} onCheckedChange={(c) => run({ id: r.id, automatizada: c })} /></TableCell>
            <TableCell><Switch aria-label={`Ativa ${r.nome}`} checked={r.ativa} disabled={!admin} onCheckedChange={(c) => run({ id: r.id, ativa: c })} /></TableCell>
          </TableRow>))}</TableBody></Table>
      {admin && <div className="flex gap-2"><Input className="w-96" placeholder="Nome da nova rotina" value={nova} onChange={(e) => setNova(e.target.value)} />
        <Button size="sm" disabled={!nova.trim()} onClick={async () => { await run({ nome: nova.trim(), pacote: "Base", frequencia: "Mensal", chamados_equiv_mes: 1, execucao: "remoto", ordem: rotinas.length + 1 }); setNova(""); }}><Plus className="h-4 w-4 mr-1" /> Incluir</Button></div>}
    </CardContent></Card>
  </>);
}

function Endpoint({ sp, admin }: Ctx) {
  const linha = sp.linhas.find((r) => r.key === "endpoint.faixas");
  const salvo = useMemo(() => (Array.isArray(linha?.value) ? (linha!.value as FaixaEndpoint[]) : []), [linha]);
  const [faixas, setFaixas] = useState<FaixaEndpoint[]>(salvo);
  useEffect(() => setFaixas(salvo), [salvo]);
  const ordenadas = [...faixas].sort((a, b) => a.de - b.de);
  const erros = validarFaixasEndpoint(ordenadas);
  const set = (i: number, p: Partial<FaixaEndpoint>) => setFaixas(faixas.map((f, j) => (j === i ? { ...f, ...p } : f)));
  return <>
    <Card><CardHeader><CardTitle className="text-base">Faixas marginais por ativo</CardTitle><p className="text-xs text-muted-foreground">Cada faixa cobra o valor por ativo dentro dela. Faixas contíguas, começando em 1; deixe "até" vazio na última para sem limite. Ainda não entra no preço.</p></CardHeader><CardContent className="space-y-3">
      <Table><TableHeader><TableRow><TableHead>De (ativos)</TableHead><TableHead>Até (ativos)</TableHead><TableHead>Valor por ativo (R$)</TableHead><TableHead className="w-12" /></TableRow></TableHeader>
        <TableBody>{faixas.map((f, i) => (
          <TableRow key={i}>
            <TableCell><Input aria-label={`De faixa ${i + 1}`} type="number" value={f.de} disabled={!admin} onChange={(e) => set(i, { de: Number(e.target.value) })} className="h-8" /></TableCell>
            <TableCell><Input aria-label={`Até faixa ${i + 1}`} type="number" value={f.ate ?? ""} disabled={!admin} onChange={(e) => set(i, { ate: e.target.value === "" ? null : Number(e.target.value) })} className="h-8" /></TableCell>
            <TableCell><Input aria-label={`Valor faixa ${i + 1}`} type="number" step="0.01" value={f.valor} disabled={!admin} onChange={(e) => set(i, { valor: Number(e.target.value) })} className="h-8" /></TableCell>
            <TableCell>{admin && <Button size="icon" variant="ghost" onClick={() => setFaixas(faixas.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>}</TableCell>
          </TableRow>))}</TableBody></Table>
      {erros.length > 0 && <ul role="alert" className="text-xs text-destructive list-disc pl-5">{erros.map((e) => <li key={e}>{e}</li>)}</ul>}
      {admin && <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={() => { const u = ordenadas[ordenadas.length - 1]; setFaixas([...faixas, { de: u ? (u.ate ?? u.de) + 1 : 1, ate: null, valor: 0 }]); }}><Plus className="h-4 w-4 mr-1" /> Faixa</Button>
        <Button size="sm" disabled={erros.length > 0} onClick={async () => { try { await sp.salvar([{ key: "endpoint.faixas", value: ordenadas }]); toast.success("Faixas salvas"); } catch (e) { falha(e); } }}>Salvar faixas</Button></div>}
    </CardContent></Card>
    <GradeParams titulo="Piso" linhas={doGrupo(sp.linhas, "endpoint").filter((r) => r.tipo !== "json")} admin={admin} salvar={sp.salvar} />
  </>;
}

function Contrato({ sp, sf, admin }: Ctx) {
  const fixo = custoFixoContrato({ custoPosicaoN2: custoGrupo(sp, "n2", padrao(sf, "N2"), 0), diasUteis: n(sp, "operacao.diasUteis"), horasTurno: n(sp, "operacao.horasTurno"), horasGestao: n(sp, "contrato.horasGestao"), horasRelatorio: n(sp, "contrato.horasRelatorio"), licencaItsm: n(sp, "contrato.licencaItsm") });
  return <>
    <GradeParams titulo="Contrato" linhas={doGrupo(sp.linhas, "contrato")} admin={admin} salvar={sp.salvar} />
    <Leitura titulo="Custo fixo de contrato (mensal)" itens={[["Custo fixo", brl(fixo)]]} />
  </>;
}

function Pendencias({ sp, sf }: Ctx) {
  const itens = [
    ...sp.linhas.filter((r) => r.status === "a_confirmar").map((r) => ({ id: r.key, titulo: r.label, desc: r.descricao, tela: GRUPO_TELA[r.grupo] ?? "operacao" })),
    ...sf.perfis.filter((p) => p.status === "a_confirmar").map((p) => ({ id: p.id, titulo: `Salário ${p.papel} ${p.senioridade}`, desc: "Salário não validado com RH.", tela: p.papel === "N1" ? "equipe-n1" : p.papel === "N2" ? "equipe-n2" : "campo" })),
  ];
  return (
    <Card><CardHeader><CardTitle className="text-base">Pendências ({itens.length})</CardTitle><p className="text-xs text-muted-foreground">Tudo marcado como a confirmar.</p></CardHeader><CardContent>
      <Table><TableHeader><TableRow><TableHead>Item</TableHead><TableHead>Descrição</TableHead><TableHead /></TableRow></TableHeader>
        <TableBody>{itens.map((i) => <TableRow key={i.id}><TableCell className="text-sm">{i.titulo}</TableCell><TableCell className="text-xs text-muted-foreground max-w-xl">{i.desc ?? "—"}</TableCell><TableCell><Link className="text-xs text-primary underline" to={`${BASE}/${i.tela}`}>Editar</Link></TableCell></TableRow>)}</TableBody></Table>
    </CardContent></Card>
  );
}

export default function SdConfiguracoes() {
  const admin = useAdmin();
  const sp = useSdParams();
  const sf = useSdPerfis();
  if (sp.loading || sf.loading) return <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Carregando…</p>;
  const c: Ctx = { sp, sf, admin };
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {!admin && <p className="rounded-md border p-3 text-xs text-muted-foreground">Somente leitura: alterações exigem a permissão de administrar o Smart Service Desk.</p>}
      <Routes>
        <Route index element={<Navigate to="operacao" replace />} />
        <Route path="operacao" element={<Operacao {...c} />} />
        <Route path="equipe-n1" element={<Equipe {...c} grupo="n1" papeis={["N1"]} titulo="Equipe N1" noturno />} />
        <Route path="equipe-n2" element={<Equipe {...c} grupo="n2" papeis={["N2"]} titulo="Equipe N2" noturno={false} />} />
        <Route path="campo" element={<Equipe {...c} grupo="campo" papeis={["Campo", "CampoEspecialista"]} titulo="Atendimento em Campo" noturno />} />
        <Route path="sla" element={<Sla {...c} />} />
        <Route path="rotinas" element={<Rotinas admin={admin} sp={sp} />} />
        <Route path="endpoint" element={<Endpoint {...c} />} />
        <Route path="contrato" element={<Contrato {...c} />} />
        <Route path="pendencias" element={<Pendencias {...c} />} />
        <Route path="*" element={<Navigate to="operacao" replace />} />
      </Routes>
    </div>
  );
}
