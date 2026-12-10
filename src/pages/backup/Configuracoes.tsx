import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ListChecks, Loader2, Plus, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useBkpCadastro, type BkpCadastro } from "@/hooks/useBkpCadastro";
import { STATUS_LABEL } from "@/lib/treinamento/types";
import { FREQUENCIAS } from "@/data/rotinas";
import type { BkpParamRow, BkpRotina, StatusBkp } from "@/lib/backup/calc";

const STATUS = Object.keys(STATUS_LABEL) as StatusBkp[];

function StatusSelect({ value, onChange, label }: { value: StatusBkp; onChange: (s: StatusBkp) => void; label: string }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as StatusBkp)}>
      <SelectTrigger className="h-9" aria-label={label}><SelectValue /></SelectTrigger>
      <SelectContent>{STATUS.map((s) => <SelectItem key={s} value={s}>{STATUS_LABEL[s]}</SelectItem>)}</SelectContent>
    </Select>
  );
}

type ParamEdit = BkpParamRow & { texto?: string };

function Parametros({ params, refresh, pendentes }: BkpCadastro & { pendentes: boolean }) {
  const { user } = useAuth();
  const [rows, setRows] = useState<ParamEdit[]>([]);
  useEffect(() => setRows(params.map((p) => (p.tipo === "json" ? { ...p, texto: JSON.stringify(p.value, null, 2) } : p))), [params]);
  const set = (key: string, patch: Partial<ParamEdit>) => setRows((p) => p.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const original = (key: string) => params.find((p) => p.key === key);
  const sujos = rows.filter((r) => {
    const o = original(r.key);
    if (!o) return false;
    const valorMudou = r.tipo === "json" ? r.texto !== JSON.stringify(o.value, null, 2) : JSON.stringify(o.value) !== JSON.stringify(r.value);
    return valorMudou || o.status !== r.status;
  });
  const visiveis = pendentes ? rows.filter((r) => r.status === "a_confirmar" || original(r.key)?.status === "a_confirmar") : rows;

  const salvar = async () => {
    const gravar: { key: string; value: unknown; status: StatusBkp }[] = [];
    for (const r of sujos) {
      let value = r.value;
      if (r.tipo === "json") {
        try { value = JSON.parse(r.texto ?? ""); } catch { return toast.error(`"${r.label}": o conteúdo não é um JSON válido.`); }
        if (!Array.isArray(value) || value.length === 0) return toast.error(`"${r.label}": informe uma lista com pelo menos um item.`);
      } else if (r.tipo !== "text" && (value === null || !Number.isFinite(Number(value)))) {
        return toast.error(`"${r.label}": informe um número.`);
      }
      gravar.push({ key: r.key, value, status: r.status });
    }
    for (const g of gravar) {
      const res = await supabase.from("bkp_params").update({ value: g.value as never, status: g.status, updated_by: user?.id ?? null }).eq("key", g.key).select("key");
      if (res.error) return toast.error(res.error.message);
      if (!res.data?.length) return toast.error("Você não tem permissão para alterar os parâmetros.");
    }
    toast.success("Parâmetros salvos"); refresh();
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div>
          <CardTitle className="text-base">Parâmetros do Smart Flow · Gestão de Backup</CardTitle>
          <p className="text-xs text-muted-foreground">Valores usados no cálculo. Os marcados como "a confirmar" aparecem no configurador como provisórios.</p>
        </div>
        <Button onClick={salvar} disabled={sujos.length === 0}>Salvar{sujos.length ? ` (${sujos.length})` : ""}</Button>
      </CardHeader>
      <CardContent className="divide-y">
        {visiveis.length === 0 && <p className="py-4 text-sm text-muted-foreground">Nenhum parâmetro a confirmar.</p>}
        {visiveis.map((r) => (
          <div key={r.key} className="grid grid-cols-1 md:grid-cols-[1fr_300px_160px] items-center gap-3 py-2.5">
            <div className="min-w-0">
              <div className="text-sm font-medium flex items-center gap-2">
                {r.label}
                {r.status === "a_confirmar" && <Badge variant="outline" className="text-[10px]">{STATUS_LABEL[r.status]}</Badge>}
              </div>
              {r.descricao && <p className="text-[11px] text-muted-foreground">{r.descricao}</p>}
            </div>
            {r.tipo === "json" ? (
              <Textarea aria-label={r.label} rows={6} className="font-mono text-[11px]" value={r.texto ?? ""} onChange={(e) => set(r.key, { texto: e.target.value })} />
            ) : r.tipo === "text" ? (
              <Input aria-label={r.label} value={String(r.value ?? "")} onChange={(e) => set(r.key, { value: e.target.value })} />
            ) : (
              <div className="flex items-center gap-1">
                <Input aria-label={r.label} type="number" step="0.01" value={r.value == null ? "" : Number(r.value)}
                  onChange={(e) => set(r.key, { value: e.target.value === "" ? null : Number(e.target.value) })} />
                <span className="text-xs text-muted-foreground w-6">{r.tipo === "percent" ? "%" : ""}</span>
              </div>
            )}
            <StatusSelect value={r.status} onChange={(s) => set(r.key, { status: s })} label={`Status de ${r.label}`} />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

const novoId = () => `bkp-${Math.random().toString(36).slice(2, 8)}`;

function Rotinas({ rotinas, refresh, pendentes }: BkpCadastro & { pendentes: boolean }) {
  const { user } = useAuth();
  const [rows, setRows] = useState<BkpRotina[]>(rotinas);
  useEffect(() => setRows(rotinas), [rotinas]);
  const set = (id: string, patch: Partial<BkpRotina>) => setRows((p) => p.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const original = (id: string) => rotinas.find((r) => r.id === id);
  const sujos = rows.filter((r) => JSON.stringify(original(r.id)) !== JSON.stringify(r));
  const visiveis = pendentes ? rows.filter((r) => r.status === "a_confirmar" || !original(r.id) || original(r.id)?.status === "a_confirmar") : rows;
  const numero = (v: string) => (v === "" ? 0 : Math.max(0, Number(v) || 0));

  const adicionar = () => setRows((p) => [...p, {
    id: novoId(), nome: "", frequencia: "Mensal", execucoes_mes: 1, horas_execucao: 1, abrangencia: "ambiente", automatizada: false, ativo: true,
    ordem: (p.reduce((m, r) => Math.max(m, r.ordem), 0) || 0) + 10, status: "a_confirmar",
  }]);

  const salvar = async () => {
    if (sujos.some((r) => !r.nome.trim())) return toast.error("Informe o nome de todas as rotinas.");
    for (const r of sujos) {
      const { id, ...campos } = r;
      const dados = { ...campos, nome: campos.nome.trim(), updated_by: user?.id ?? null };
      const res = original(id)
        ? await supabase.from("bkp_rotinas").update(dados).eq("id", id).select("id")
        : await supabase.from("bkp_rotinas").insert({ id, ...dados }).select("id");
      if (res.error) return toast.error(res.error.message);
      if (!res.data?.length) return toast.error("Você não tem permissão para alterar as rotinas.");
    }
    toast.success("Rotinas salvas"); refresh();
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div>
          <CardTitle className="text-base">Rotinas do Smart Flow · Gestão de Backup</CardTitle>
          <p className="text-xs text-muted-foreground">Abrangência "ambiente" conta uma execução; "individual" multiplica pelos servidores protegidos. Rotina inativa não entra no preço.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={adicionar}><Plus className="h-4 w-4 mr-1" /> Nova rotina</Button>
          <Button onClick={salvar} disabled={sujos.length === 0}>Salvar{sujos.length ? ` (${sujos.length})` : ""}</Button>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="min-w-[260px]">Rotina</TableHead><TableHead>Frequência</TableHead><TableHead>Execuções/mês</TableHead><TableHead>Horas/execução</TableHead>
              <TableHead>Abrangência</TableHead><TableHead>Automatizada</TableHead><TableHead>Ativa</TableHead><TableHead className="min-w-[150px]">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visiveis.length === 0 && <TableRow><TableCell colSpan={8} className="text-muted-foreground">Nenhuma rotina a confirmar.</TableCell></TableRow>}
            {visiveis.map((r) => (
              <TableRow key={r.id}>
                <TableCell><Input aria-label="Nome da rotina" value={r.nome} placeholder="Nome da rotina" onChange={(e) => set(r.id, { nome: e.target.value })} /></TableCell>
                <TableCell>
                  <Select value={r.frequencia} onValueChange={(v) => set(r.id, { frequencia: v })}>
                    <SelectTrigger className="h-9 w-32" aria-label={`Frequência de ${r.nome}`}><SelectValue /></SelectTrigger>
                    <SelectContent>{FREQUENCIAS.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
                  </Select>
                </TableCell>
                <TableCell><Input aria-label={`Execuções por mês de ${r.nome}`} type="number" step="0.001" min={0} className="w-24" value={r.execucoes_mes} onChange={(e) => set(r.id, { execucoes_mes: numero(e.target.value) })} /></TableCell>
                <TableCell><Input aria-label={`Horas por execução de ${r.nome}`} type="number" step="0.25" min={0} className="w-24" value={r.horas_execucao} onChange={(e) => set(r.id, { horas_execucao: numero(e.target.value) })} /></TableCell>
                <TableCell>
                  <Select value={r.abrangencia} onValueChange={(v) => set(r.id, { abrangencia: v as BkpRotina["abrangencia"] })}>
                    <SelectTrigger className="h-9 w-32" aria-label={`Abrangência de ${r.nome}`}><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="ambiente">Ambiente</SelectItem><SelectItem value="individual">Individual</SelectItem></SelectContent>
                  </Select>
                </TableCell>
                <TableCell><Switch aria-label={`${r.nome}: automatizada`} checked={r.automatizada} onCheckedChange={(v) => set(r.id, { automatizada: v })} /></TableCell>
                <TableCell><Switch aria-label={`${r.nome}: ativa`} checked={r.ativo} onCheckedChange={(v) => set(r.id, { ativo: v })} /></TableCell>
                <TableCell><StatusSelect value={r.status} onChange={(s) => set(r.id, { status: s })} label={`Status de ${r.nome}`} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

export default function BkpConfiguracoes() {
  const { can } = useAuth();
  const data = useBkpCadastro();
  const [sp, setSp] = useSearchParams();
  const aba = sp.get("aba") === "rotinas" ? "rotinas" : "parametros";
  const pendentes = sp.get("pendentes") === "1";
  const mudar = (k: string, v: string | null) => setSp((prev) => { const n = new URLSearchParams(prev); if (v === null) n.delete(k); else n.set(k, v); return n; }, { replace: true });
  const contagem = useMemo(() => ({
    parametros: data.params.filter((p) => p.status === "a_confirmar").length,
    rotinas: data.rotinas.filter((r) => r.status === "a_confirmar").length,
  }), [data.params, data.rotinas]);

  if (!can("page.bkp.admin")) return <p className="text-sm text-muted-foreground">Você não tem permissão para administrar o Smart Flow · Gestão de Backup.</p>;
  if (data.loading) return <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Carregando…</p>;
  if (data.error) return <p className="text-sm text-destructive">Não foi possível carregar o cadastro.</p>;

  const abas = [
    { id: "parametros", label: "Parâmetros", icon: SlidersHorizontal, n: contagem.parametros },
    { id: "rotinas", label: "Rotinas", icon: ListChecks, n: contagem.rotinas },
  ] as const;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" className="flex flex-wrap gap-1.5 rounded-lg border bg-background p-1 w-fit">
          {abas.map(({ id, label, icon: Icon, n }) => (
            <button key={id} role="tab" type="button" aria-selected={aba === id} onClick={() => mudar("aba", id === "parametros" ? null : id)}
              className={cn("inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                aba === id ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
              <Icon className="h-3.5 w-3.5" />{label}{n ? ` (${n} a confirmar)` : ""}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <Switch id="bkp-pendentes" checked={pendentes} onCheckedChange={(v) => mudar("pendentes", v ? "1" : null)} />
          <Label htmlFor="bkp-pendentes" className="text-sm">Somente a confirmar</Label>
        </div>
      </div>
      {aba === "parametros" ? <Parametros {...data} pendentes={pendentes} /> : <Rotinas {...data} pendentes={pendentes} />}
    </div>
  );
}
