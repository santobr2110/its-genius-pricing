import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Download, Loader2, Lock, RefreshCw, Snowflake } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import PrecoClienteDetalhado from "@/components/PrecoClienteDetalhado";
import { useReformaCBS } from "@/hooks/useReformaCBS";
import { useAuth } from "@/contexts/AuthContext";
import { useSdCotacoes } from "@/hooks/useSdCotacoes";
import { calcPrecoReforma, textoPrecoReforma, REFORMA_VIGENCIA } from "@/lib/pricing/reformaTributaria";
import { aguardarResumoExportavel } from "@/lib/resumoExport";
import { normalizarGatesSd } from "@/lib/serviceDesk/dimensionamento";
import { diferencasParametrosSd, mesmaCotacaoSd } from "@/lib/serviceDesk/snapshot";
import selbettiLogo from "@/assets/selbetti-logo.png.asset.json";
import { PainelOperacional, ComposicaoTime } from "./PainelOperacional";
import { AlertasSd } from "./AlertasSd";
import { payloadCongeladoSd } from "./congelamento";
import { useSdResultado } from "./useSdResultado";
import { useSdState } from "./useSdState";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
const num = (n: number, d = 2) => n.toLocaleString("pt-BR", { maximumFractionDigits: d });
const SD_RESUMO_ID = "sd-resumo-printable";
const MODALIDADE: Record<string, string> = { Remoto: "Remoto", Presencial: "Presencial", Hibrido: "Híbrido" };
const ITSM: Record<string, string> = { Selbetti: "Selbetti", "Cliente integrado": "Cliente integrado", "Cliente sem integracao": "Cliente sem integração" };
const OPERACAO: Record<string, string> = { Varejo: "Varejo", Industria: "Indústria", Servicos: "Serviços" };

async function exportarResumoSdPdf(nomeArquivo: string) {
  const el = await aguardarResumoExportavel(SD_RESUMO_ID);
  const html2canvas = (await import("html2canvas")).default;
  const { jsPDF } = await import("jspdf");
  const canvas = await html2canvas(el, { scale: 2, useCORS: true, backgroundColor: "#ffffff" });
  const img = canvas.toDataURL("image/jpeg", 0.92);
  const W = 210, H = 297, h = (canvas.height * W) / canvas.width;
  const pdf = new jsPDF({ orientation: "p", unit: "mm", format: "a4", compress: true });
  let left = h, pos = 0;
  pdf.addImage(img, "JPEG", 0, pos, W, h, undefined, "FAST");
  left -= H;
  while (left > 2) { pos = left - h; pdf.addPage(); pdf.addImage(img, "JPEG", 0, pos, W, h, undefined, "FAST"); left -= H; }
  pdf.save(nomeArquivo);
}

const limpar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9-]+/g, "");
const dataArquivo = (d = new Date()) => `${String(d.getDate()).padStart(2, "0")}${String(d.getMonth() + 1).padStart(2, "0")}${d.getFullYear()}`;

/** Cotação do Smart Service Desk para leitura e conferência — layout dos Resumos de Pacote de Horas/Treinamento (somente preto). */
export default function SdResumo() {
  const st = useSdState();
  const { can, user } = useAuth();
  const cot = useSdCotacoes();
  const { cbsPerc } = useReformaCBS();
  const [verCongelado, setVerCongelado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const vivo = useSdResultado(st);
  const congelado = useSdResultado(st, { modo: "congelado" });
  const snap = st.atual.snapshot ?? null;
  const r = verCongelado && snap ? congelado : vivo;
  // Entradas exibidas = as do cálculo mostrado.
  const gatesBrutos = r.modo === "congelado" && snap ? snap.gates : st.gates;
  const sitesQ = r.modo === "congelado" && snap ? snap.sites : st.sites;
  const config = r.modo === "congelado" && snap ? snap.config : st.config;
  const g = normalizarGatesSd(gatesBrutos);
  const diffs = useMemo(() => (snap && vivo.calc ? diferencasParametrosSd(snap, vivo.vivos.params, vivo.vivos.perfis, vivo.vivos.rotinas) : []), [snap, vivo]);
  const entradasMudaram = !!snap && !mesmaCotacaoSd(snap, st.gates, st.sites, st.config);
  const podeRecongelar = can("page.sd.quote") && !!st.atual.id;

  const recongelar = async () => {
    setOcupado(true);
    try {
      const payload = payloadCongeladoSd(st, vivo, user?.email ?? user?.id ?? "", snap?.versao ?? 0);
      await cot.salvar(st.atual.id, st.atual.nome, st.atual.cliente, payload, st.atual);
      st.setAtual({ ...st.atual, snapshot: payload.snapshot });
      setVerCongelado(false);
      toast.success(`Cotação recongelada (versão ${payload.snapshot!.versao})`);
    } catch (e) { toast.error((e as Error).message); } finally { setOcupado(false); }
  };
  const baixar = async () => {
    setOcupado(true);
    try { await exportarResumoSdPdf(`${limpar(st.atual.cliente || "Cliente")}_OP${limpar(st.atual.salesforce || "")}_SmartServiceDesk_${dataArquivo()}.pdf`); }
    catch (e) { toast.error((e as Error).message); } finally { setOcupado(false); }
  };

  const percs = r.percs;
  const pv = r.precoVenda;
  const parcelas = percs && pv > 0 && (percs.pis + percs.cofins + percs.iss) > 0 ? [{ preco: pv, pisPerc: percs.pis, cofinsPerc: percs.cofins, issPerc: percs.iss }] : [];
  const v = (p: number) => pv * p / 100;
  const lucro = percs ? pv - v(percs.pis + percs.cofins + percs.iss + percs.comissao + percs.encFinanc + percs.irpjCsll) - r.custoTotal : 0;
  const n1 = r.calc?.n1;
  const sitesDim = r.sites;
  const volumeSitesFora = gatesBrutos.modalidade === "Remoto" && gatesBrutos.presencialAtivo && sitesQ.some((s) => s.volumeDiurno + s.volumeNoturno > 0);

  const Field = ({ label, value, nota }: { label: string; value?: string | null; nota?: string }) => (
    <div className="flex gap-2 text-sm"><span className="font-bold whitespace-nowrap">{label}</span><span>{value || "—"}{nota && <span className="text-[10px] italic"> ({nota})</span>}</span></div>
  );
  const H2 = ({ children }: { children: React.ReactNode }) => <h2 className="text-center text-xl font-bold mb-4 mt-8">{children}</h2>;
  const cell = "border border-slate-300 px-2 py-1.5";
  const head = "border border-slate-300 px-2 py-2 font-bold whitespace-nowrap";

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Resumo da cotação</h1>
          <p className="text-sm text-muted-foreground">{r.modo === "congelado" ? `Exibindo a versão congelada ${snap?.versao}.` : "Exibindo o preço com os parâmetros de hoje."}</p>
        </div>
        <Button size="sm" onClick={baixar} disabled={ocupado || pv <= 0}>{ocupado ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Download className="h-4 w-4 mr-1" />}Baixar Cotação/ROI</Button>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Snowflake className="h-4 w-4 text-primary" /> Versão congelada</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          {!snap ? <p className="text-muted-foreground">Esta cotação não tem versão congelada. O preço é recalculado com os parâmetros de hoje.</p> : <>
            <p>Versão <b>{snap.versao}</b> · congelada em {new Date(snap.congeladoEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} por {snap.congeladoPor || "—"} · preço congelado <b>{brl(snap.resultado.precoVenda)}</b></p>
            {entradasMudaram && <p className="text-amber-700 dark:text-amber-400">A cotação aberta foi alterada depois do congelamento. Salve no Configurador para congelar a versão nova.</p>}
            {diffs.length > 0 && <div className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 space-y-1">
              <p className="font-medium">Os parâmetros mudaram desde o congelamento.</p>
              <ul className="list-disc pl-5 text-xs">{diffs.map((d) => <li key={d}>{d}</li>)}</ul>
              <p className="text-xs">Preço com os parâmetros de hoje: <b>{brl(vivo.precoVenda)}</b></p>
            </div>}
            {(diffs.length > 0 || verCongelado) && <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={recongelar} disabled={!podeRecongelar || ocupado || entradasMudaram} title={!can("page.sd.quote") ? "Sem permissão para salvar cotações" : entradasMudaram ? "Salve pelo Configurador" : undefined}><RefreshCw className="h-4 w-4 mr-1" />Recongelar</Button>
              <Button size="sm" variant={verCongelado ? "default" : "outline"} onClick={() => setVerCongelado(!verCongelado)}><Lock className="h-4 w-4 mr-1" />{verCongelado ? "Ver com os parâmetros de hoje" : "Ver com os parâmetros congelados"}</Button>
            </div>}
          </>}
        </CardContent>
      </Card>

      <AlertasSd r={r} gates={gatesBrutos} sites={sitesQ} />
      {r.calc && <>
        <PainelOperacional calc={r.calc} gates={gatesBrutos} params={r.modo === "congelado" && snap ? snap.params : r.vivos.params} />
        <ComposicaoTime calc={r.calc} gates={gatesBrutos} params={r.modo === "congelado" && snap ? snap.params : r.vivos.params} />
      </>}

      <div className="overflow-x-auto">
        <div id={SD_RESUMO_ID} className="bg-white rounded-md shadow-sm p-10 mx-auto" style={{ width: "210mm", color: "#000" }}>
          <div className="flex items-start justify-between mb-8">
            <img src={selbettiLogo.url} alt="Selbetti" style={{ height: 48, width: "auto" }} crossOrigin="anonymous" />
            <div className="text-3xl font-bold">Resumo de Cotação</div>
          </div>
          <div className="grid grid-cols-2 gap-x-12 gap-y-2">
            <Field label="Cliente:" value={st.atual.cliente} />
            <Field label="Nº da Cotação:" value={st.atual.codigo} />
            <Field label="Cotação:" value={st.atual.nome} />
            <Field label="Nº da Oportunidade:" value={st.atual.salesforce} />
            <Field label="Gerente de Contas:" value={st.atual.gerenteConta} />
            <Field label="Especialista:" value={st.atual.especialistaBU} />
            <Field label="Arquiteto:" value={st.atual.arquitetoBU} />
            <Field label="Atualizada em:" value={(snap ? new Date(snap.congeladoEm) : new Date()).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} />
            <Field label="Município de prestação:" value={config.municipio} />
            <Field label="Valores:" value={r.modo === "congelado" ? `congelados (versão ${snap?.versao})` : "parâmetros atuais"} />
          </div>

          <H2>Perfil do atendimento</H2>
          <div className="grid grid-cols-2 gap-x-12 gap-y-2">
            <Field label="Modalidade:" value={MODALIDADE[g.modalidade]} />
            <Field label="Regime de custo:" value={r.calc?.regime} />
            <Field label="Exclusividade:" value={g.modalidade === "Remoto" ? g.exclusividade : "Dedicado"} nota={g.modalidade !== "Remoto" && gatesBrutos.exclusividade !== "Dedicado" ? "dedicado por construção" : undefined} />
            <Field label="ITSM:" value={ITSM[g.itsm]} />
            <Field label="Janela:" value={g.janela} />
            <Field label="Tipo de operação:" value={OPERACAO[g.tipoOperacao]} />
            <Field label="Volume diurno:" value={num(g.volumeDiurno, 0)} nota={gatesBrutos.volumeDiurno !== g.volumeDiurno ? `${num(gatesBrutos.volumeDiurno, 0)} informado, fora do preço em Presencial` : undefined} />
            <Field label="Volume noturno:" value={num(g.volumeNoturno, 0)} nota={gatesBrutos.volumeNoturno !== g.volumeNoturno ? `${num(gatesBrutos.volumeNoturno, 0)} informado, fora do preço em Presencial` : undefined} />
            <Field label="Escalonamento N2:" value={pct(g.percEscalonamentoN2 * 100)} />
            <Field label="Endpoints:" value={num(g.volumeEndpoints, 0)} />
            <Field label="Rotinas preventivas:" value={g.rotinasAtivo ? "Sim" : "Não"} />
            <Field label="Atendimento presencial:" value={g.presencialAtivo ? "Sim" : "Não"} nota={volumeSitesFora ? "desligado em Remoto; sites fora do preço" : g.modalidade === "Presencial" && !gatesBrutos.presencialAtivo ? "obrigatório em Presencial" : undefined} />
            <Field label="Visitas agendadas/mês:" value={num(g.visitasMes, 0)} />
          </div>

          <H2>Dimensionamento</H2>
          {n1 ? <div className="grid grid-cols-2 gap-x-12 gap-y-2">
            <Field label="Capacidade por FTE:" value={`${num(n1.capacidadeMensalFTE)} chamados/mês`} />
            {g.janela === "24x7" ? <>
              <Field label="Fração de posto 24x7:" value={num(n1.fracaoPosto, 4)} />
              <Field label="Postos 12x36:" value={num(n1.fte12x36, 4)} />
              <Field label="Reforço 8x5:" value={num(n1.reforco, 4)} />
            </> : <Field label="FTE cobrado:" value={num(n1.fteCobrado, 4)} />}
            <Field label="Erlang diurno:" value={num(n1.erlangDiurno, 0)} />
            <Field label="Erlang noturno:" value={num(n1.erlangNoturno, 0)} />
            <Field label="Piso do Erlang aplicado:" value={r.calc?.pisoErlangAplicado ? "Sim" : "Não"} />
          </div> : <p className="text-sm text-center">Sem cálculo disponível.</p>}

          {g.presencialAtivo && sitesDim && sitesDim.sites.length > 0 && <>
            <H2>Sites presenciais</H2>
            <table className="w-full text-[11px] border-collapse">
              <thead><tr style={{ backgroundColor: "#f8fafc" }}>
                <th className={head + " text-left"}>Site</th><th className={head + " text-right"}>Diurno</th><th className={head + " text-right"}>Noturno</th>
                <th className={head + " text-right"}>Base</th><th className={head + " text-right"}>FTE 8x5</th><th className={head + " text-right"}>Custo</th>
              </tr></thead>
              <tbody>
                {sitesDim.sites.map((s, i) => <tr key={i}>
                  <td className={cell}>{s.nome || "—"}</td><td className={cell + " text-right"}>{num(s.volumeDiurno, 0)}</td><td className={cell + " text-right"}>{num(s.volumeNoturno, 0)}</td>
                  <td className={cell + " text-right"}>{num(s.volumeBase, 0)}</td><td className={cell + " text-right"}>{num(s.fte, 4)}</td><td className={cell + " text-right"}>{brl(s.custo)}</td>
                </tr>)}
                {sitesDim.postosNoturnos > 0 && <tr><td className={cell} colSpan={5}>Pool noturno compartilhado 12x36 ({sitesDim.postosNoturnos} posto(s))</td><td className={cell + " text-right"}>{brl(sitesDim.custoNoturnoCompartilhado)}</td></tr>}
                <tr><td className={cell} colSpan={5}><strong>Total sites</strong></td><td className={cell + " text-right font-bold"}>{brl(sitesDim.custoSites)}</td></tr>
              </tbody>
            </table>
          </>}

          <H2>Composição de custo e preço</H2>
          <table className="w-full text-[11px] border-collapse">
            <tbody>
              {r.blocos.map((b) => <tr key={b.id}><td className={cell}>{b.label}</td><td className={cell + " text-right"}>{brl(b.custo)}</td></tr>)}
              <tr><td className={cell}><strong>Custo total da operação</strong></td><td className={cell + " text-right font-bold"}>{brl(r.custoTotal)}</td></tr>
              {percs && percs.pis + percs.cofins + percs.iss + percs.comissao + percs.irpjCsll === 0 && <tr><td className={cell}>Σ provisório sem produto fiscal ({pct(percs.lucro)})</td><td className={cell + " text-right"}>{brl(pv - r.custoTotal)}</td></tr>}
              {percs && percs.pis + percs.cofins + percs.iss + percs.comissao + percs.irpjCsll > 0 && <>
                <tr><td className={cell}>Impostos (PIS {pct(percs.pis)} + COFINS {pct(percs.cofins)} + ISS {pct(percs.iss)})</td><td className={cell + " text-right"}>{brl(v(percs.pis + percs.cofins + percs.iss))}</td></tr>
                <tr><td className={cell}>Comissão ({pct(percs.comissao)})</td><td className={cell + " text-right"}>{brl(v(percs.comissao))}</td></tr>
                <tr><td className={cell}>IR/CSLL ({pct(percs.irpjCsll)})</td><td className={cell + " text-right"}>{brl(v(percs.irpjCsll))}</td></tr>
                {percs.encFinanc > 0 && <tr><td className={cell}>Encargos financeiros ({pct(percs.encFinanc)})</td><td className={cell + " text-right"}>{brl(v(percs.encFinanc))}</td></tr>}
              </>}
              <tr><td className={cell}><strong>Valor total de venda (mensal)</strong></td><td className={cell + " text-right font-bold"}>{brl(pv)}</td></tr>
            </tbody>
          </table>
          {parcelas.length > 0 && <div className="mt-4 space-y-2">
            <PrecoClienteDetalhado parcelas={parcelas} />
            <Field label={`Investimento a partir de ${REFORMA_VIGENCIA}:`} value={textoPrecoReforma(calcPrecoReforma(parcelas, cbsPerc))} />
          </div>}

          <H2>Rentabilidade</H2>
          <div className="grid grid-cols-2">
            <div className="text-center"><div className="text-3xl font-bold">{brl(lucro)}</div><div>Líquido</div></div>
            <div className="text-center"><div className="text-3xl font-bold">{pct(r.margem)}</div><div>Percentual</div></div>
          </div>
        </div>
      </div>
    </div>
  );
}
