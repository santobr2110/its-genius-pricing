import { Link } from "react-router-dom";
import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { normalizarGatesSd } from "@/lib/serviceDesk/dimensionamento";
import { SD_BASE, useSdState, type SitePresencial } from "./useSdState";
import { useSdResultado } from "./useSdResultado";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const num = (n: number, d = 0) => n.toLocaleString("pt-BR", { maximumFractionDigits: d });
const inteiro = (v: string) => Math.max(0, Math.floor(Number(v) || 0));

/** Sites presenciais: state da cotação (useSdState), nunca tabela sd_*. */
export default function SdSites() {
  const { gates: brutos, sites, setSites } = useSdState();
  const gates = normalizarGatesSd(brutos);
  const r = useSdResultado();
  const dim = r.sites;
  const upd = (i: number, patch: Partial<SitePresencial>) => setSites(sites.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  if (!gates.presencialAtivo) {
    return (
      <Card className="mx-auto max-w-3xl p-8 text-center space-y-3">
        <h1 className="text-xl font-semibold">Sites</h1>
        <p className="text-sm text-muted-foreground">Atendimento presencial não está ativo nesta cotação. Ative o Gate 9 em Gates.</p>
        <Button asChild variant="outline" size="sm"><Link to={SD_BASE}>Ir para Gates</Link></Button>
        {sites.length > 0 && <p className="text-xs text-muted-foreground">{sites.length} site(s) já digitado(s) ficam guardados, mas não entram no custo.</p>}
      </Card>
    );
  }

  const tot = sites.reduce((a, s, i) => ({ d: a.d + s.volumeDiurno, n: a.n + s.volumeNoturno, fte: a.fte + (dim?.sites[i]?.fte ?? 0), custo: a.custo + (dim?.sites[i]?.custo ?? 0) }), { d: 0, n: 0, fte: 0, custo: 0 });

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div><h1 className="text-xl font-semibold">Sites presenciais — chamados de campo</h1><p className="text-sm text-muted-foreground">Chamados que exigem técnico no local. Volume próprio, disjunto do volume remoto dos Gates — os dois se somam e nunca se conferem entre si.</p></div>
      {r.erro && <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{r.erro}</p>}
      {sites.length === 0 && (
        <p role="alert" className="flex items-center gap-2 rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
          <AlertTriangle className="h-4 w-4 shrink-0" /> Atendimento presencial ativo sem nenhum site cadastrado — o custo de campo está zerado.
          {gates.modalidade === "Presencial" && " Um contrato presencial sem site não pode ser salvo."}
        </p>
      )}
      <Card className="p-4 space-y-3">
        <Table>
          <TableHeader><TableRow>
            <TableHead>Nome do site</TableHead><TableHead className="text-right">Campo · diurno</TableHead><TableHead className="text-right">Campo · madrugada</TableHead>
            <TableHead className="text-right">Campo · total</TableHead><TableHead className="text-right">Base de dimensionamento</TableHead><TableHead className="text-right">FTE 8x5 do site</TableHead><TableHead className="text-right">Custo do site</TableHead><TableHead />
          </TableRow></TableHeader>
          <TableBody>
            {sites.map((s, i) => (
              <TableRow key={i}>
                <TableCell><Input aria-label="Nome do site" value={s.nome} onChange={(e) => upd(i, { nome: e.target.value })} className={!s.nome.trim() ? "border-destructive" : ""} placeholder="Obrigatório" /></TableCell>
                <TableCell><Input aria-label="Campo · diurno" type="number" min={0} step={1} className="text-right w-28 ml-auto" value={s.volumeDiurno} onChange={(e) => upd(i, { volumeDiurno: inteiro(e.target.value) })} /></TableCell>
                <TableCell><Input aria-label="Campo · madrugada" type="number" min={0} step={1} className="text-right w-28 ml-auto" value={s.volumeNoturno} onChange={(e) => upd(i, { volumeNoturno: inteiro(e.target.value) })} /></TableCell>
                <TableCell className="text-right tabular-nums">{num(s.volumeDiurno + s.volumeNoturno)}</TableCell>
                <TableCell className="text-right tabular-nums">{num(dim?.sites[i]?.volumeBase ?? 0)}</TableCell>
                <TableCell className="text-right tabular-nums">{num(dim?.sites[i]?.fte ?? 0)}</TableCell>
                <TableCell className="text-right tabular-nums">{brl(dim?.sites[i]?.custo ?? 0)}</TableCell>
                <TableCell><Button size="icon" variant="ghost" aria-label="Remover site" onClick={() => setSites(sites.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
          {sites.length > 0 && (
            <TableFooter><TableRow className="font-semibold">
              <TableCell>TOTAL</TableCell><TableCell className="text-right tabular-nums">{num(tot.d)}</TableCell><TableCell className="text-right tabular-nums">{num(tot.n)}</TableCell>
              <TableCell className="text-right tabular-nums">{num(tot.d + tot.n)}</TableCell><TableCell /><TableCell className="text-right tabular-nums">{num(tot.fte)}</TableCell><TableCell className="text-right tabular-nums">{brl(tot.custo)}</TableCell><TableCell />
            </TableRow></TableFooter>
          )}
        </Table>
        <Button variant="outline" size="sm" onClick={() => setSites([...sites, { nome: `Site ${sites.length + 1}`, volumeDiurno: 0, volumeNoturno: 0 }])}><Plus className="h-4 w-4 mr-1" /> Adicionar site</Button>
      </Card>

      {gates.janela === "24x7" ? (dim && dim.volumeNoturnoTotal > 0 && (
        <Card className="p-4 space-y-2 text-sm">
          <h2 className="font-semibold">Pool noturno compartilhado</h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
            <dt className="text-muted-foreground">Volume noturno total dos sites</dt><dd className="tabular-nums">{num(dim.volumeNoturnoTotal)} chamados/mês</dd>
            <dt className="text-muted-foreground">Capacidade noturna por posto</dt><dd className="tabular-nums">{num(dim.capacidadeNoturnaPosto, 2)} chamados/mês <span className="text-xs text-muted-foreground">(capacidade/mês ÷ (dias úteis × horas de turno) × horas noturnas × dias corridos)</span></dd>
            <dt className="text-muted-foreground">Postos 24x7 compartilhados</dt><dd className="tabular-nums">{dim.postosNoturnos}</dd>
            <dt className="text-muted-foreground">Headcount em 12x36</dt><dd className="tabular-nums">{dim.fte12x36} ({dim.postosNoturnos * 2} noturno com adicional + {dim.postosNoturnos * 2} diurno da rotação)</dd>
            <dt className="text-muted-foreground">Custo do pool noturno</dt><dd className="tabular-nums font-medium">{brl(dim.custoNoturnoCompartilhado)}</dd>
          </dl>
        </Card>
      )) : (
        <p className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">{gates.janela === "Estendida" ? "Sem janela 24x7 não existe equipe de madrugada. O volume noturno registrado é absorvido pelo time 8x5 do próprio site." : "Janela Comercial não cobre madrugada: o volume noturno não é atendido nem custeado. Mude a janela para Estendida ou 24x7."}</p>
      )}
    </div>
  );
}
