import { Link } from "react-router-dom";
import { FileText, Loader2 } from "lucide-react";
import selbettiLogo from "@/assets/selbetti-logo.png.asset.json";
import PrecoClienteDetalhado from "@/components/PrecoClienteDetalhado";
import PrecoReformaInfo from "@/components/PrecoReformaInfo";
import { AVISO_PROVISORIO } from "@/lib/backup/calc";
import { BKP_BASE } from "./useBkpState";
import { useBkpResultado } from "./useBkpResultado";
import { brl, ESCOPO_BKP, hrs, num, pct2 } from "./Configurador";

/** Resumo de Cotação do Smart Flow · Gestão de Backup — mesmo formato do Resumo SRE (documento em preto). */
export default function BkpResumo() {
  const R = useBkpResultado();
  const { st, res, provisorio: prov } = R;
  if (R.loading) return <div className="p-12 flex justify-center"><Loader2 className="animate-spin" /></div>;
  if (!res || !R.fiscal) return (
    <div className="rounded-lg border bg-background p-12 flex flex-col items-center text-center gap-3">
      <FileText className="h-12 w-12 text-muted-foreground" />
      <h2 className="text-xl font-bold">Resumo indisponível</h2>
      <p className="text-muted-foreground text-sm">{R.erroParams ?? R.erroFiscal ?? "Não foi possível calcular o preço."} Volte ao <Link to={BKP_BASE} className="text-primary hover:underline">Configurador</Link>.</p>
    </div>
  );
  const e = res.entrada;
  const Field = ({ label, value }: { label: string; value?: string | null }) => (
    <div className="flex gap-2 text-sm"><span className="font-bold whitespace-nowrap" style={{ color: "#000" }}>{label}</span><span style={{ color: "#000" }}>{value || "—"}</span></div>
  );
  const cell = "border border-slate-300 px-2 py-1.5";
  const head = "border border-slate-300 px-2 py-2 font-bold whitespace-nowrap text-left";
  const marca = (on: boolean) => (on ? " *" : "");
  const custos: [string, number, boolean][] = [
    ["Monitoramento (M1)", res.custoMonit, prov.monit],
    [`Proxy dedicado (${e.qtdProxies})`, res.custoProxy, prov.proxy],
    [`Atendimento N1 (${num(res.chamadosN1)} chamados/mês)`, res.custoN1, prov.n1],
    [`Rotinas (${hrs(res.horasRotinas)})`, res.custoRotinas, prov.rotinas],
    [`Horas N3 avulsas (${num(e.horasN3)} h)`, res.custoN3, e.horasN3 > 0 && prov.n3],
  ];
  const temProv = custos.some((c) => c[2]) || (res.pisoAplicado && prov.piso);
  const v = res.valores, p = res.percs;
  const cascata: [string, number, number][] = [
    ["PIS", p.pis, v.pis], ["COFINS", p.cofins, v.cofins], ["ISS", p.iss, v.iss], ["Comissão", p.comissao, v.comissao],
    ["IR/CSLL", p.irpjCsll, v.irpjCsll], ["Encargos financeiros", p.encFinanc, v.encFinanc],
    [res.pisoAplicado ? "Margem efetiva" : "Margem (ROI-alvo)", res.margemEfetivaPerc, v.lucro],
  ];
  const parcela = [{ preco: res.pv, pisPerc: R.fiscal.pisPerc, cofinsPerc: R.fiscal.cofinsPerc, issPerc: R.fiscal.issPerc }];
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold flex items-center gap-2"><FileText className="h-5 w-5 text-primary" />Resumo de Cotação</h2>
      <div className="overflow-x-auto">
        <div id="bkp-resumo-printable" className="bg-white rounded-md shadow-sm p-10 mx-auto" style={{ width: "210mm", color: "#000" }}>
          <div className="flex items-start justify-between mb-8">
            <img src={selbettiLogo.url} alt="Selbetti" style={{ height: 48, width: "auto" }} crossOrigin="anonymous" />
            <div className="text-right">
              <div className="text-3xl font-bold" style={{ color: "#000" }}>Resumo de Cotação</div>
              <div className="text-sm" style={{ color: "#000" }}>Smart Flow · Gestão de Backup</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-12 gap-y-2 mb-6">
            <Field label="Cliente:" value={st.atual.cliente} />
            <Field label="Data:" value={new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} />
            <Field label="Servidores protegidos:" value={num(e.protegidos, 0)} />
            <Field label="Servidores da infra de backup:" value={num(e.servidoresBackup, 0)} />
            <Field label="Ferramenta de backup:" value={e.ferramenta} />
            <Field label="Proxies dedicados:" value={num(e.qtdProxies, 0)} />
            <Field label="Horas N3 avulsas/mês:" value={`${num(e.horasN3)} h`} />
            <Field label="Município de prestação:" value={R.municipio} />
            <Field label="UM · NVPS:" value={`${num(res.um)} · ${num(res.nvps)}`} />
            <Field label="Porte:" value={`${res.porte.nome} (fator ${num(res.porte.fatorCarga)})`} />
            <Field label="Produto fiscal:" value={R.codigo} />
            <Field label="Valores:" value="parâmetros atuais" />
          </div>
          <p className="text-xs mb-8" style={{ color: "#000" }}><span className="font-bold">Escopo: </span>{ESCOPO_BKP}</p>

          <h2 className="text-center text-xl font-bold mb-4" style={{ color: "#000" }}>Custos mensais</h2>
          <table className="w-full text-sm border-collapse mb-8" style={{ color: "#000" }}>
            <thead><tr><th className={head}>Parcela</th><th className={`${head} text-right`}>Custo mensal</th></tr></thead>
            <tbody>
              {custos.map(([l, c, pr]) => <tr key={l}><td className={cell}>{l}{marca(pr)}</td><td className={`${cell} text-right tabular-nums`}>{brl(c)}</td></tr>)}
              <tr><td className={`${cell} font-bold`}>Custo total</td><td className={`${cell} text-right tabular-nums font-bold`}>{brl(res.custoTotal)}</td></tr>
            </tbody>
          </table>

          <h2 className="text-center text-xl font-bold mb-4" style={{ color: "#000" }}>Composição do preço</h2>
          <table className="w-full text-sm border-collapse mb-6" style={{ color: "#000" }}>
            <thead><tr><th className={head}>Componente</th><th className={`${head} text-right`}>% do preço</th><th className={`${head} text-right`}>Valor mensal</th></tr></thead>
            <tbody>
              <tr><td className={cell}>Custo total</td><td className={`${cell} text-right tabular-nums`}>{pct2(res.pv > 0 ? (res.custoTotal / res.pv) * 100 : 0)}</td><td className={`${cell} text-right tabular-nums`}>{brl(res.custoTotal)}</td></tr>
              {cascata.map(([l, perc, val]) => <tr key={l}><td className={cell}>{l}</td><td className={`${cell} text-right tabular-nums`}>{pct2(perc)}</td><td className={`${cell} text-right tabular-nums`}>{brl(val)}</td></tr>)}
              <tr><td className={`${cell} font-bold`}>Preço mensal{marca(res.pisoAplicado && prov.piso)}</td><td className={`${cell} text-right tabular-nums font-bold`}>100,00%</td><td className={`${cell} text-right tabular-nums font-bold`}>{brl(res.pv)}</td></tr>
              <tr><td className={`${cell} font-bold`} colSpan={2}>Preço por servidor protegido</td><td className={`${cell} text-right tabular-nums font-bold`}>{brl(res.precoPorProtegido)}</td></tr>
            </tbody>
          </table>
          {res.pisoAplicado && <p className="text-sm mb-4" style={{ color: "#000" }}>Piso mensal aplicado: preço calculado {brl(res.pvCalculado)}; margem efetiva {pct2(res.margemEfetivaPerc)}.</p>}
          <PrecoClienteDetalhado parcelas={parcela} className="mb-4" />
          <PrecoReformaInfo parcelas={parcela} />
          {temProv && <p className="text-xs mt-6" style={{ color: "#000" }}>* {AVISO_PROVISORIO}.</p>}
        </div>
      </div>
    </div>
  );
}
