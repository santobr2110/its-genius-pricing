import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import PrecoClienteDetalhado from "@/components/PrecoClienteDetalhado";
import { parcelasDeLinhas } from "@/lib/pricing/reformaTributaria";
import SubNav from "@/pages/treinamento/financeiro/SubNav";
import { Calculator, Receipt, Table as TableIcon } from "lucide-react";
import { usePhResultado } from "./usePhResultado";
import { PH_BASE } from "./usePhState";

const BASE = `${PH_BASE}/financeiro`;
const ITEMS = [{ to: BASE, label: "Resultado da Operação", icon: Receipt, end: true }, { to: `${BASE}/impostos`, label: "Impostos & Markup", icon: Calculator }, { to: `${BASE}/comissoes`, label: "Comissões", icon: TableIcon }];
const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct2 = (n: number) => `${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
const L = ({ l, v, b }: { l: string; v: string; b?: boolean }) => <div className={`flex justify-between py-1 text-sm ${b ? "font-semibold border-t" : ""}`}><span>{l}</span><span className="tabular-nums">{v}</span></div>;

export function PhResultado() {
  const { res } = usePhResultado();
  const f = res.itens.find((i) => i.fixos)?.fixos;
  const v = (p: number) => (res.precoFinalTotal * p) / 100;
  const comissao = res.itens.reduce((s, i) => s + (i.precoFinal * i.comissaoPerc) / 100, 0);
  return (
    <div className="space-y-4"><SubNav items={ITEMS} />
      <Card><CardHeader><CardTitle className="text-base">Resultado da Operação</CardTitle></CardHeader><CardContent className="max-w-xl">
        <L l="Preço final" v={brl(res.precoFinalTotal)} b />
        {f && <><L l={`(−) PIS/COFINS/ISS ${pct2(f.pisPerc + f.cofinsPerc + f.issPerc)}`} v={brl(v(f.pisPerc + f.cofinsPerc + f.issPerc))} />
          <L l="(−) Comissão" v={brl(comissao)} /><L l={`(−) Retenção ${pct2(f.retencaoPerc)}`} v={brl(v(f.retencaoPerc))} />
          <L l={`(−) IR/CSLL ${pct2(f.irpjCsllPerc)}`} v={brl(v(f.irpjCsllPerc))} /></>}
        <L l="(−) Custo execução" v={brl(res.custoExecucao)} /><L l="(−) Custo gestão de projeto" v={brl(res.custoGp)} />
        <L l={`= Lucro (${pct2(res.rentabilidadePerc)})`} v={brl(res.lucroTotal)} b />
      </CardContent></Card>
      {res.precoFinalTotal > 0 && <PrecoClienteDetalhado parcelas={parcelasDeLinhas(res.itens)} />}
    </div>
  );
}

export function PhImpostos() {
  const { res, params, st } = usePhResultado();
  const f = res.itens.find((i) => i.fixos)?.fixos;
  return (
    <div className="space-y-4"><SubNav items={ITEMS} />
      <Card><CardHeader><CardTitle className="text-base">Impostos & Markup</CardTitle></CardHeader><CardContent className="max-w-xl">
        <L l="Produto fiscal" v={params.produtoPadrao} /><L l="Município" v={st.config.municipio} />
        {f ? <><L l="PIS" v={pct2(f.pisPerc)} /><L l="COFINS" v={pct2(f.cofinsPerc)} /><L l="ISS" v={pct2(f.issPerc)} /><L l="IR/CSLL (central)" v={pct2(f.irpjCsllPerc)} /></> : <p className="text-sm text-muted-foreground">Adicione itens à cotação para ver as alíquotas.</p>}
        <L l="Retenção" v={pct2(params.retencaoPerc)} /><L l="Rentabilidade padrão" v={pct2(params.rentabilidadePadraoPerc)} /><L l="Piso (aprovação)" v={pct2(params.rentabilidadePisoPerc)} />
        <p className="text-xs text-muted-foreground mt-3">As alíquotas vêm do cadastro tributário central (produto {params.produtoPadrao}, LC 116 1.06). Altere em <Link className="underline" to="/admin">Administração</Link>.</p>
      </CardContent></Card>
    </div>
  );
}

export function PhComissoes() {
  const { res, tiersVivos, params } = usePhResultado();
  return (
    <div className="space-y-4"><SubNav items={ITEMS} />
      <Card><CardHeader><CardTitle className="text-base">Comissões</CardTitle><p className="text-xs text-muted-foreground">{params.comissaoFixaPerc != null ? `Comissão fixa ${pct2(params.comissaoFixaPerc)}` : "Escala Selbetti (somente leitura)"}</p></CardHeader><CardContent>
        <Table><TableHeader><TableRow><TableHead>Rentabilidade</TableHead><TableHead className="text-right">Comissão</TableHead></TableRow></TableHeader>
          <TableBody>{tiersVivos.map((t, i) => <TableRow key={i}><TableCell>{pct2(t.minRent)} a {t.maxRent == null ? "∞" : pct2(t.maxRent)}</TableCell><TableCell className="text-right">{pct2(t.comissao)}</TableCell></TableRow>)}</TableBody></Table>
        <p className="text-sm mt-3">Rentabilidade da cotação: <b>{pct2(res.rentabilidadePerc)}</b></p>
      </CardContent></Card>
    </div>
  );
}
