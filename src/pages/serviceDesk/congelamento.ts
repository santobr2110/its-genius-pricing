import { congelarSd } from "@/lib/serviceDesk/snapshot";
import type { SdPayload } from "@/hooks/useSdCotacoes";
import type { useSdResultado } from "./useSdResultado";
import type { ConfigSd, GatesSd, SitePresencial } from "./useSdState";

/** Payload salvo: congela entradas, parâmetros vivos e a cascata; o resumo da listagem sai do snapshot. */
export function payloadCongeladoSd(e: { gates: GatesSd; sites: SitePresencial[]; config: ConfigSd }, r: ReturnType<typeof useSdResultado>, usuario: string, versaoAnterior = 0): SdPayload {
  if (r.modo !== "vivo" || !r.calc || !r.percs || r.erro) throw new Error("Não é possível congelar: o preço não foi calculado com os parâmetros atuais.");
  const snapshot = congelarSd({
    gates: e.gates, sites: e.sites, config: e.config, params: r.vivos.params, perfis: r.vivos.perfis, rotinas: r.vivos.rotinas,
    percs: r.percs, resultado: { custoTotal: r.custoTotal, precoVenda: r.precoVenda, margem: r.margem, blocos: r.blocos }, usuario, versaoAnterior,
  });
  const res = snapshot.resultado;
  return { gates: snapshot.gates, sites: snapshot.sites, config: snapshot.config, snapshot,
    resumo: { precoFinalTotal: res.precoVenda, custoTotal: res.custoTotal, rentabilidadePerc: res.margem } };
}
