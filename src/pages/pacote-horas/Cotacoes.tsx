import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FolderOpen, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { usePhCotacoes, type PhCotacao } from "@/hooks/usePhCotacoes";
import { CONFIG_PH_PADRAO } from "@/lib/pacoteHoras/carrinho";
import { PH_BASE, usePhState } from "./usePhState";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function PhCotacoes() {
  const cot = usePhCotacoes(); const st = usePhState(); const nav = useNavigate();
  const [busca, setBusca] = useState("");
  const abrir = (c: PhCotacao) => {
    const p = c.payload ?? ({} as PhCotacao["payload"]);
    st.setLinhas(p.linhas ?? []); st.setAtividades(p.atividades ?? []); st.setConfig({ ...CONFIG_PH_PADRAO, ...(p.config ?? {}) }); st.setSnapshot(p.snapshot ?? null); st.setArquivo(p.arquivoOrigem ?? null);
    st.setAtual({ id: c.id, nome: c.name, cliente: c.client_name ?? "", codigo: c.quote_code, gerenteConta: c.account_manager ?? "", especialistaBU: c.bu_specialist ?? "", salesforce: c.salesforce_code ?? "", arquitetoBU: c.bu_architect ?? "" });
    nav(PH_BASE);
  };
  const q = busca.trim().toLowerCase();
  const lista = cot.lista.filter((c) => !q || [c.name, c.client_name, c.quote_code].some((x) => x?.toLowerCase().includes(q)));
  return (
    <Card className="p-4 space-y-3">
      <div className="flex items-center gap-2"><Search className="h-4 w-4 text-muted-foreground" /><Input placeholder="Buscar por nome, cliente ou código" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
      <Table><TableHeader><TableRow><TableHead>Código</TableHead><TableHead>Nome</TableHead><TableHead>Cliente</TableHead><TableHead>Modalidade</TableHead><TableHead className="text-right">Valor</TableHead><TableHead>Salvo por</TableHead><TableHead>Atualizado</TableHead><TableHead /></TableRow></TableHeader>
        <TableBody>
          {!lista.length && <TableRow><TableCell colSpan={8} className="text-sm text-muted-foreground">{cot.loading ? "Carregando…" : "Nenhuma cotação."}</TableCell></TableRow>}
          {lista.map((c) => (
            <TableRow key={c.id}>
              <TableCell className="font-mono text-xs">{c.quote_code}</TableCell><TableCell>{c.name}</TableCell><TableCell>{c.client_name}</TableCell>
              <TableCell><Badge variant="outline">{c.payload?.config?.modalidade === "consultoria" ? "Consultoria" : "Pacote"}</Badge></TableCell>
              <TableCell className="text-right tabular-nums">{brl(Number(c.payload?.resumo?.precoFinalTotal ?? 0))}</TableCell>
              <TableCell className="text-xs">{c.saved_by_name}</TableCell><TableCell className="text-xs">{new Date(c.updated_at).toLocaleDateString("pt-BR")}</TableCell>
              <TableCell className="flex gap-1 justify-end">
                <Button size="sm" variant="outline" onClick={() => abrir(c)}><FolderOpen className="h-4 w-4 mr-1" /> Abrir</Button>
                <Button size="icon" variant="ghost" aria-label="Excluir" onClick={async () => { if (confirm("Excluir esta cotação?")) { try { await cot.excluir(c.id); toast.success("Excluída"); } catch (e) { toast.error((e as Error).message); } } }}><Trash2 className="h-4 w-4" /></Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody></Table>
    </Card>
  );
}
