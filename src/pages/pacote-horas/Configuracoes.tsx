import { useEffect, useMemo, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { toast } from "sonner";
import { Plus, Settings } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { usePhCadastro, type PhCadastro } from "@/hooks/usePhCadastro";
import { listarPendenciasPh, type PhParam, type PhTemplate } from "@/lib/pacoteHoras/calc";
import { STATUS_LABEL, type StatusParam } from "@/lib/treinamento/types";
import SubNav from "@/pages/treinamento/financeiro/SubNav";
import { PH_BASE } from "./usePhState";

const BASE = `${PH_BASE}/configuracoes`;
const erro = (e: { message: string } | null) => { if (e) { toast.error(e.message); return true; } return false; };

function Niveis({ niveis, refresh }: PhCadastro) {
  return (
    <Card><CardHeader><CardTitle className="text-base">Níveis</CardTitle><p className="text-xs text-muted-foreground">Custo-hora por nível. Cada tecnologia herda o custo do seu nível.</p></CardHeader><CardContent>
      <Table><TableHeader><TableRow><TableHead>Nível</TableHead><TableHead className="w-40">Custo-hora (R$)</TableHead><TableHead className="w-32">A confirmar</TableHead></TableRow></TableHeader>
        <TableBody>{niveis.map((n) => (
          <TableRow key={n.id}><TableCell>{n.nome}</TableCell>
            <TableCell><Input type="number" step="0.01" defaultValue={n.custo_hora} onBlur={async (e) => { const v = Number(e.target.value); if (v !== Number(n.custo_hora) && !erro((await supabase.from("ph_niveis").update({ custo_hora: v }).eq("id", n.id)).error)) { toast.success("Salvo"); refresh(); } }} /></TableCell>
            <TableCell><Switch checked={n.a_confirmar} onCheckedChange={async (c) => { if (!erro((await supabase.from("ph_niveis").update({ a_confirmar: c }).eq("id", n.id)).error)) refresh(); }} /></TableCell></TableRow>
        ))}</TableBody></Table>
    </CardContent></Card>
  );
}

function Tecnologias({ niveis, tecnologias, refresh }: PhCadastro) {
  const familias = useMemo(() => Array.from(new Set(tecnologias.map((t) => t.familia))), [tecnologias]);
  const [fam, setFam] = useState("todas");
  const [novo, setNovo] = useState({ familia: "", nome: "" });
  const upd = async (id: string, p: Record<string, unknown>) => { if (!erro((await supabase.from("ph_tecnologias").update(p as never).eq("id", id)).error)) refresh(); };
  const lista = tecnologias.filter((t) => fam === "todas" || t.familia === fam);
  return (
    <Card><CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2"><CardTitle className="text-base">Tecnologias ({lista.length})</CardTitle>
      <Select value={fam} onValueChange={setFam}><SelectTrigger className="w-56"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="todas">Todas as famílias</SelectItem>{familias.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent></Select>
    </CardHeader><CardContent className="space-y-3">
      <Table><TableHeader><TableRow><TableHead>Família</TableHead><TableHead>Tecnologia</TableHead><TableHead className="w-40">Nível</TableHead><TableHead className="w-20">Ativa</TableHead><TableHead className="w-28">A confirmar</TableHead></TableRow></TableHeader>
        <TableBody>{lista.map((t) => (
          <TableRow key={t.id}><TableCell className="text-xs">{t.familia}</TableCell><TableCell>{t.nome}</TableCell>
            <TableCell><Select value={t.nivel_id} onValueChange={(v) => upd(t.id, { nivel_id: v })}><SelectTrigger className="h-8"><SelectValue /></SelectTrigger><SelectContent>{niveis.map((n) => <SelectItem key={n.id} value={n.id}>{n.nome}</SelectItem>)}</SelectContent></Select></TableCell>
            <TableCell><Switch checked={t.ativo} onCheckedChange={(c) => upd(t.id, { ativo: c })} /></TableCell>
            <TableCell><Switch checked={t.a_confirmar} onCheckedChange={(c) => upd(t.id, { a_confirmar: c })} /></TableCell></TableRow>
        ))}</TableBody></Table>
      <div className="flex flex-wrap gap-2 items-center">
        <Input className="w-48" placeholder="Família" value={novo.familia} onChange={(e) => setNovo({ ...novo, familia: e.target.value })} list="ph-familias" />
        <datalist id="ph-familias">{familias.map((f) => <option key={f} value={f} />)}</datalist>
        <Input className="w-64" placeholder="Nome da tecnologia" value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} />
        <Button size="sm" disabled={!novo.familia.trim() || !novo.nome.trim() || !niveis.length} onClick={async () => {
          if (!erro((await supabase.from("ph_tecnologias").insert({ familia: novo.familia.trim(), nome: novo.nome.trim(), nivel_id: niveis[0].id, ordem: tecnologias.length + 100 })).error)) { setNovo({ familia: novo.familia, nome: "" }); refresh(); }
        }}><Plus className="h-4 w-4 mr-1" /> Adicionar</Button>
      </div>
    </CardContent></Card>
  );
}

/** Editadas no menu Financeiro (SKU fiscal e regra de comissão), como no Treinamento. */
const FINANCEIRO_KEYS = ["produto_padrao", "comissao_regra"];

function Params({ params, refresh, conteudo }: PhCadastro & { conteudo: boolean }) {
  const { user } = useAuth();
  const filtro = useMemo(() => params.filter((p) => !FINANCEIRO_KEYS.includes(p.key) && (p.key.startsWith("proposta_") && p.key !== "proposta_cidade" ? conteudo : !conteudo)), [params, conteudo]);
  const [rows, setRows] = useState<PhParam[]>(filtro);
  useEffect(() => setRows(filtro), [filtro]);
  const set = (k: string, p: Partial<PhParam>) => setRows((r) => r.map((x) => (x.key === k ? { ...x, ...p } : x)));
  const sujos = rows.filter((r) => { const o = params.find((p) => p.key === r.key); return o && (JSON.stringify(o.value) !== JSON.stringify(r.value) || o.status !== r.status); });
  const salvar = async () => {
    for (const r of sujos) if (erro((await supabase.from("ph_params").update({ value: r.value as never, status: r.status, updated_by: user?.id ?? null }).eq("key", r.key)).error)) return;
    toast.success("Salvo"); refresh();
  };
  return (
    <Card><CardHeader className="flex flex-row items-center justify-between"><div><CardTitle className="text-base">{conteudo ? "Conteúdo da proposta" : "Parâmetros"}</CardTitle>
      {conteudo && <p className="text-xs text-muted-foreground">Placeholders: {"{horas}"} {"{nivel}"} {"{tecnologias}"}. Vazio sai como [A CONFIRMAR].</p>}</div>
      <Button onClick={salvar} disabled={!sujos.length}>Salvar{sujos.length ? ` (${sujos.length})` : ""}</Button></CardHeader>
      <CardContent className="divide-y">{rows.map((r) => (
        <div key={r.key} className="grid grid-cols-1 md:grid-cols-[1fr_320px_150px] gap-3 py-2 items-center">
          <p className="text-sm font-medium">{r.label}</p>
          {r.tipo === "text" ? (conteudo ? <Textarea rows={3} value={String(r.value ?? "")} onChange={(e) => set(r.key, { value: e.target.value })} /> : <Input value={String(r.value ?? "")} onChange={(e) => set(r.key, { value: e.target.value })} />)
            : <Input type="number" step="0.01" value={r.value == null ? "" : Number(r.value)} placeholder="Vazio" onChange={(e) => set(r.key, { value: e.target.value === "" ? null : Number(e.target.value) })} />}
          <Select value={r.status} onValueChange={(v) => set(r.key, { status: v as StatusParam })}><SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
            <SelectContent>{(Object.keys(STATUS_LABEL) as StatusParam[]).map((s) => <SelectItem key={s} value={s}>{STATUS_LABEL[s]}</SelectItem>)}</SelectContent></Select>
        </div>
      ))}</CardContent></Card>
  );
}

function Templates({ templates, refresh }: PhCadastro) {
  const [aba, setAba] = useState<PhTemplate["status"]>("candidata");
  const upd = async (id: string, p: Record<string, unknown>) => { if (!erro((await supabase.from("ph_templates").update({ ...p, updated_at: new Date().toISOString() } as never).eq("id", id)).error)) refresh(); };
  const lista = templates.filter((t) => t.status === aba);
  return (
    <Card><CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2"><div><CardTitle className="text-base">Biblioteca de templates</CardTitle>
      <p className="text-xs text-muted-foreground">Cada cotação salva vira candidata (estrutura e horas, sem preço nem cliente). Só publicados aparecem no Configurador.</p></div>
      <Select value={aba} onValueChange={(v) => setAba(v as PhTemplate["status"])}><SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="candidata">Candidatas</SelectItem><SelectItem value="publicado">Publicados</SelectItem><SelectItem value="arquivado">Arquivados</SelectItem></SelectContent></Select></CardHeader>
      <CardContent>
        <Table><TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>Modalidade</TableHead><TableHead>Horas</TableHead><TableHead>Itens</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {!lista.length && <TableRow><TableCell colSpan={5} className="text-sm text-muted-foreground">Nada aqui.</TableCell></TableRow>}
            {lista.map((t) => (
              <TableRow key={t.id}>
                <TableCell><Input className="h-8" defaultValue={t.nome} onBlur={(e) => e.target.value.trim() && e.target.value !== t.nome && upd(t.id, { nome: e.target.value.trim() })} /></TableCell>
                <TableCell><Badge variant="outline">{t.modalidade === "pacote" ? "Pacote" : "Consultoria"}</Badge></TableCell>
                <TableCell>{t.horas_padrao ?? 0}</TableCell>
                <TableCell className="text-xs">{t.modalidade === "pacote" ? `${t.estrutura.linhas?.length ?? 0} pacote(s)` : `${t.estrutura.atividades?.length ?? 0} atividade(s)`}</TableCell>
                <TableCell className="flex gap-1 justify-end">
                  {t.status !== "publicado" && <Button size="sm" onClick={() => upd(t.id, { status: "publicado" })}>Publicar</Button>}
                  {t.status !== "arquivado" && <Button size="sm" variant="outline" onClick={() => upd(t.id, { status: "arquivado" })}>Arquivar</Button>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody></Table>
      </CardContent></Card>
  );
}

export default function PhConfiguracoes() {
  const { can } = useAuth();
  const d = usePhCadastro();
  if (!can("page.ph.admin")) return <p className="text-sm text-muted-foreground">Você não tem permissão para administrar o Pacote de Horas.</p>;
  if (d.loading) return <p className="text-sm text-muted-foreground">Carregando…</p>;
  const pend = listarPendenciasPh(d.niveis, d.tecnologias, d.params);
  const items = [["niveis", "Níveis"], ["tecnologias", "Tecnologias"], ["parametros", "Parâmetros"], ["conteudo", "Conteúdo"], ["templates", "Templates"], ["pendencias", `Pendências${pend.length ? ` (${pend.length})` : ""}`]]
    .map(([k, l]) => ({ to: `${BASE}/${k}`, label: l, icon: Settings }));
  return (
    <div className="space-y-4">
      <SubNav items={items} />
      <Routes>
        <Route index element={<Navigate to="niveis" replace />} />
        <Route path="niveis" element={<Niveis {...d} />} />
        <Route path="tecnologias" element={<Tecnologias {...d} />} />
        <Route path="parametros" element={<Params {...d} conteudo={false} />} />
        <Route path="conteudo" element={<Params {...d} conteudo />} />
        <Route path="templates" element={<Templates {...d} />} />
        <Route path="pendencias" element={
          <Card><CardHeader><CardTitle className="text-base">Pendências ({pend.length})</CardTitle></CardHeader><CardContent><ul className="space-y-1.5">
            {pend.map((p, i) => <li key={i} className="rounded-md border px-2 py-1.5 text-xs"><Badge variant="secondary" className="mr-2">{p.origem}</Badge><b>{p.titulo}</b> · {p.detalhe}</li>)}
          </ul></CardContent></Card>} />
      </Routes>
    </div>
  );
}
