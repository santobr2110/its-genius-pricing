import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Eye, FileText, Loader2, Stamp } from "lucide-react";
import { CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { usePersistentState } from "@/hooks/usePersistentState";
import { usePhCotacoes, type PhEmissao } from "@/hooks/usePhCotacoes";
import PhResumo, { exportarResumoPhPdf } from "./Resumo";
import { PH_BASE } from "./usePhState";
import { toast } from "sonner";
import { FileDown } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { usePricingApproval } from "@/hooks/usePricingApproval";
import { podeEmitirPh } from "@/lib/pacoteHoras/carrinho";
import { A_CONFIRMAR, dataExtenso, montarModeloPropostaPh, type ModeloPropostaPh } from "@/lib/pacoteHoras/proposta";
import { gerarPropostaPhDocx } from "@/lib/pacoteHoras/propostaDocx";
import { usePhResultado } from "./usePhResultado";
import { linhasDemonstrativo } from "@/lib/pricing/demonstrativoCliente";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const T = ({ t }: { t: string }) => <>{t.split("\n").map((l, i) => <p key={i} className={l.includes(A_CONFIRMAR) ? "bg-yellow-200/60 dark:bg-yellow-500/30" : ""}>{l}</p>)}</>;

export function PropostaPhDoc({ m }: { m: ModeloPropostaPh }) {
  return (
    <div id="proposta-ph" className="bg-card text-card-foreground rounded-lg border p-8 space-y-4 text-sm">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">Proposta {m.codigo} · {m.cidade}, {dataExtenso(m.data)}</p>
      <h2 className="text-xl font-bold text-primary">{m.titulo}</h2><p>Cliente: <b>{m.cliente}</b></p>
      {m.contato && <p>A/C {m.contato}{m.email ? ` · ${m.email}` : ""}</p>}
      <section><h3 className="font-semibold text-primary">Descrição</h3><T t={m.descricao} /></section>
      {m.modalidade === "pacote" ? (
        <table className="w-full text-xs border"><thead className="bg-muted"><tr><th className="p-1 text-left">Nível</th><th className="p-1 text-left">Tecnologias cobertas</th><th className="p-1 text-right">Horas</th><th className="p-1 text-right">Valor</th></tr></thead>
          <tbody>{m.pacotes.map((p, i) => <tr key={i} className="border-t"><td className="p-1">{p.nivel}</td><td className="p-1">{p.tecnologias.join(", ") || "—"}</td><td className="p-1 text-right">{p.horas}</td><td className="p-1 text-right">{brl(p.total)}</td></tr>)}
            <tr className="border-t font-semibold"><td className="p-1">Total</td><td /><td className="p-1 text-right">{m.horasTotal}</td><td className="p-1 text-right">{brl(m.total)}</td></tr></tbody></table>
      ) : (
        <>{m.fases.map((f) => (
          <section key={f.fase}><h3 className="font-semibold">{f.fase} <span className="text-muted-foreground font-normal">({f.horas} h)</span></h3>
            <ul className="list-disc pl-5">{f.atividades.map((a, i) => <li key={i}>{a.atividade || "—"} · {a.tecnologia} · {a.horas} h</li>)}</ul></section>
        ))}<p className="font-semibold">Total de horas: {m.horasTotal} · Investimento: {brl(m.total)}</p></>
      )}
      {m.modalidade === "pacote" && <p>Validade das horas: <span className={m.validadeHoras === A_CONFIRMAR ? "bg-yellow-200/60" : ""}>{m.validadeHoras}</span></p>}
      <section><h3 className="font-semibold text-primary">Fora do escopo</h3><T t={m.foraEscopo} /></section>
      {m.condicoesPagamento && <section><h3 className="font-semibold text-primary">Condições de pagamento</h3><T t={m.condicoesPagamento} /></section>}
      {m.observacoes && <section><h3 className="font-semibold text-primary">Observações</h3><T t={m.observacoes} /></section>}
      {m.demonstrativo && <section><h3 className="font-semibold text-primary">Composição do preço ao cliente</h3><T t={linhasDemonstrativo(m.demonstrativo).join("\n")} /></section>}
      <p className="text-xs text-muted-foreground">Valores com impostos inclusos{m.tributos ? ` (ISS ${m.tributos.issPerc}% · PIS ${m.tributos.pisPerc}% · COFINS ${m.tributos.cofinsPerc}%)` : ""}. Proposta válida por {m.validadeDias} dias.</p>
    </div>
  );
}

interface DadosProposta { contato: string; email: string; validadeDias: number | null; condicoesPagamento: string; observacoes: string }
const DADOS_PADRAO: DadosProposta = { contato: "", email: "", validadeDias: null, condicoesPagamento: "30 dias após a emissão da nota fiscal.", observacoes: "" };
function baixar(blob: Blob, nome: string) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export default function PhProposta() {
  const { can, user } = useAuth();
  const R = usePhResultado(); const cot = usePhCotacoes();
  const { res, st, params, cad, congeladoIntacto, loading } = R;
  const pode = can("page.ph.proposal");
  const [dados, setDados] = usePersistentState<DadosProposta>("ito.pacote-horas.proposta", DADOS_PADRAO);
  const d = { ...DADOS_PADRAO, ...dados };
  const set = (k: Partial<DadosProposta>) => setDados({ ...d, ...k });
  const [emitindo, setEmitindo] = useState(false);
  const [verResumo, setVerResumo] = useState(false);
  const salvo = cot.lista.find((c) => c.id === st.atual.id);
  const emissoes = ((salvo?.payload as unknown as { emissoes?: PhEmissao[] })?.emissoes) ?? [];
  const approval = usePricingApproval({ offering: "pacote-horas", targetType: "pricing_preset", targetId: st.atual.id, rentPct: res.rentabilidadePerc });
  const textos = useMemo(() => Object.fromEntries(cad.params.map((p) => [p.key, p.value])), [cad.params]);
  const validadeDias = d.validadeDias ?? params.validadeDias;
  const modelo = useMemo(() => montarModeloPropostaPh({ carrinho: res, modalidade: st.config.modalidade, params, textos, codigo: st.atual.codigo ?? "—", cliente: st.atual.cliente,
    consultor: st.atual.gerenteConta, salesforce: st.atual.salesforce,
    atividadesObs: Object.fromEntries(st.atividades.map((a) => [a.id, a.observacao])),
    contato: d.contato, email: d.email, condicoesPagamento: d.condicoesPagamento, observacoes: d.observacoes, validadeDias, versao: emissoes.length || null }),
    [res, st.config.modalidade, st.atividades, params, textos, st.atual, d.contato, d.email, d.condicoesPagamento, d.observacoes, validadeDias, emissoes.length]);
  const bloqueio = !st.atual.id || !congeladoIntacto ? "Salve a cotação no Configurador antes de emitir a proposta."
    : !podeEmitirPh(res, approval.effectiveStatus) ? (res.abaixoPiso ? "Rentabilidade abaixo do piso: a proposta só é emitida depois da aprovação." : "Há itens com erro na cotação.")
    : !pode ? "Você não tem permissão para emitir propostas do Pacote de Horas." : null;
  const nomeWord = (m: ModeloPropostaPh) => `Proposta Pacote de Horas - ${st.atual.cliente || "cliente"}${m.codigo && m.codigo !== "—" ? ` - ${m.codigo}` : ""}${m.versao ? ` - v${m.versao}` : ""}.docx`;
  const baixarWord = async (m: ModeloPropostaPh) => { try { baixar(await gerarPropostaPhDocx(m), nomeWord(m)); } catch (e) { toast.error((e as Error).message); } };
  const emitir = async () => {
    if (bloqueio || !st.atual.id) return toast.error(bloqueio ?? "Salve a cotação.");
    setEmitindo(true);
    try {
      const versao = emissoes.length + 1;
      await cot.registrarEmissao(st.atual.id, { emitidoEm: new Date().toISOString(), emitidoPor: user?.id ?? "", formato: "docx", modelo: { ...modelo, versao } });
      toast.success(`Proposta v${versao} emitida e congelada`);
    } catch (e) { toast.error((e as Error).message); } finally { setEmitindo(false); }
  };

  const [verWord, setVerWord] = useState(false);
  const [wordUrl, setWordUrl] = useState<string | null>(null);
  const [wordBlob, setWordBlob] = useState<Blob | null>(null);
  const [modoSimples, setModoSimples] = useState(false);
  const wordRef = useRef<HTMLDivElement>(null);
  const abrirWord = async () => {
    try {
      setWordUrl(null); setWordBlob(null); setModoSimples(false); setVerWord(true);
      const blob = await gerarPropostaPhDocx(modelo);
      setWordBlob(blob);
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Sessão expirada");
      const path = `${u.user.id}/proposta-ph-${Date.now()}.docx`;
      const up = await supabase.storage.from("trn-previews").upload(path, blob, { contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", upsert: true });
      if (up.error) throw up.error;
      const sg = await supabase.storage.from("trn-previews").createSignedUrl(path, 600);
      if (sg.error || !sg.data) throw sg.error ?? new Error("Falha ao gerar link");
      setWordUrl(`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(sg.data.signedUrl)}`);
      setTimeout(() => { supabase.storage.from("trn-previews").remove([path]); }, 10 * 60_000);
    } catch (e) { setModoSimples(true); toast.error(`Visualização exata indisponível: ${(e as Error).message}`); }
  };
  useEffect(() => {
    if (!verWord || !wordBlob || !modoSimples) return;
    const t = setTimeout(async () => {
      if (!wordRef.current) return;
      const { renderAsync } = await import("docx-preview");
      wordRef.current.innerHTML = "";
      await renderAsync(wordBlob, wordRef.current, undefined, { inWrapper: true, breakPages: true, ignoreLastRenderedPageBreak: true });
    }, 0);
    return () => clearTimeout(t);
  }, [verWord, wordBlob, modoSimples]);

  if (loading) return <div className="p-12 flex justify-center"><Loader2 className="animate-spin" /></div>;
  if (!res.itens.length) return (
    <div className="rounded-lg border bg-background p-12 flex flex-col items-center text-center gap-3">
      <FileText className="h-12 w-12 text-muted-foreground" />
      <h2 className="text-xl font-bold">Nenhum item na proposta</h2>
      <p className="text-muted-foreground text-sm">Adicione pacotes ou atividades no <Link to={PH_BASE} className="text-primary hover:underline">Configurador</Link>.</p>
    </div>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <div className="space-y-4 print:hidden">
        <Card>
          <CardHeader><CardTitle className="text-base">Dados da proposta</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="text-sm"><span className="text-muted-foreground">Cliente: </span>{st.atual.cliente || <em>defina no Configurador</em>}</div>
            <div><Label>Contato</Label><Input value={d.contato} onChange={(e) => set({ contato: e.target.value })} /></div>
            <div><Label>E-mail</Label><Input value={d.email} onChange={(e) => set({ email: e.target.value })} /></div>
            <div><Label>Validade (dias)</Label><Input type="number" min={1} value={validadeDias} onChange={(e) => set({ validadeDias: Math.max(1, Number(e.target.value) || 1) })} /></div>
            <div><Label>Condições de pagamento</Label><Textarea rows={2} value={d.condicoesPagamento} onChange={(e) => set({ condicoesPagamento: e.target.value })} /></div>
            <div><Label>Observações específicas</Label><Textarea rows={3} value={d.observacoes} onChange={(e) => set({ observacoes: e.target.value })} /></div>
            {bloqueio && <p className="text-xs rounded border border-amber-500/50 bg-amber-500/10 p-2">{bloqueio}</p>}
            <div className="flex flex-col gap-2 pt-2">
              <Button onClick={emitir} disabled={emitindo || !!bloqueio}>{emitindo ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Stamp className="h-4 w-4 mr-2" />}Emitir (congelar valores)</Button>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => baixarWord(modelo)} disabled={!pode}><FileDown className="h-4 w-4 mr-2" />Baixar Word</Button>
                <Button variant="outline" size="icon" title="Visualizar Word" aria-label="Visualizar Word" onClick={abrirWord}><Eye className="h-4 w-4" /></Button>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" disabled={!pode} onClick={async () => {
                  try { await exportarResumoPhPdf(`Cotacao ROI - ${st.atual.cliente || "cliente"}${st.atual.codigo ? ` - ${st.atual.codigo}` : ""}.pdf`); }
                  catch (e) { toast.error((e as Error).message); }
                }}><FileDown className="h-4 w-4 mr-2" />Baixar Cotação/ROI</Button>
                <Button variant="outline" size="icon" title="Visualizar Cotação/ROI" aria-label="Visualizar Cotação/ROI" onClick={() => setVerResumo(true)}><Eye className="h-4 w-4" /></Button>
              </div>
            </div>
          </CardContent>
        </Card>
        {emissoes.length > 0 && (
          <Card>
            <CardHeader><CardTitle className="text-base">Versões emitidas</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {[...emissoes].reverse().map((e, i) => (
                <div key={i} className="flex items-center justify-between gap-2 border-b pb-1">
                  <span>v{e.modelo.versao ?? emissoes.length - i} · {new Date(e.emitidoEm).toLocaleString("pt-BR")}</span>
                  <span className="flex items-center gap-1">
                    <span className="font-medium">{brl(e.modelo.total)}</span>
                    <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => baixarWord(e.modelo)}>Word</Button>
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      <div aria-hidden style={{ position: "fixed", left: -20000, top: 0 }}><PhResumo /></div>
      <PropostaPhDoc m={modelo} />

      <Dialog open={verWord} onOpenChange={setVerWord}>
        <DialogContent className="max-w-5xl h-[90vh] flex flex-col">
          <DialogHeader className="flex-row items-center justify-between gap-2 pr-8">
            <DialogTitle>Proposta (Word)</DialogTitle>
            {wordBlob && <Button variant="ghost" size="sm" onClick={() => setModoSimples(!modoSimples)}>{modoSimples ? "Visualização exata" : "Visualização rápida"}</Button>}
          </DialogHeader>
          {!modoSimples && !wordUrl && <div className="flex justify-center p-8"><Loader2 className="h-6 w-6 animate-spin" /></div>}
          {!modoSimples && wordUrl && <iframe title="Proposta" src={wordUrl} className="flex-1 w-full rounded-md border" />}
          {modoSimples && <div ref={wordRef} className="flex-1 overflow-auto rounded-md" />}
        </DialogContent>
      </Dialog>
      <Dialog open={verResumo} onOpenChange={setVerResumo}>
        <DialogContent className="max-w-[calc(210mm+4rem)] max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Cotação/ROI</DialogTitle></DialogHeader>
          <div className="bg-muted p-2 rounded-md"><PhResumo id="ph-resumo-dialog" /></div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
