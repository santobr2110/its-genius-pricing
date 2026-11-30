import { gatesDescartadosSd } from "@/lib/serviceDesk/dimensionamento";
import type { useSdResultado } from "./useSdResultado";
import { useSdState } from "./useSdState";

/** Alertas do motor, iguais no Configurador e no Financeiro. Nenhum bloqueia o cálculo. */
export function AlertasSd({ r, gates: g }: { r: ReturnType<typeof useSdResultado>; gates?: ReturnType<typeof useSdState>["gates"] }) {
  const proprio = useSdState();
  const gates = g ?? proprio.gates;
  const d = gatesDescartadosSd(gates);
  return (
    <>
      {r.erro && <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{r.erro}. O preço fica zerado até o parâmetro ser cadastrado em Configurações.</p>}
      {r.rotinasExcluidas?.length > 0 && <p role="status" className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm">{r.rotinasExcluidas.length} rotinas preventivas de execução presencial foram excluídas do custo porque o atendimento presencial não está ativo: {r.rotinasExcluidas.join(", ")}. Para incluí-las, ative o Gate 9 e cadastre ao menos um site, ou use visitas presenciais agendadas.</p>}
      {r.madrugadaDescoberta > 0 && <p role="status" className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm">⚠ Janela Comercial não cobre madrugada: {r.madrugadaDescoberta.toLocaleString("pt-BR")} chamados noturnos (remotos e de sites) não estão sendo atendidos nem custeados. Mude a janela para Estendida ou 24x7.</p>}
      {d.volumeRemotoDescartado > 0 && <p role="status" className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm">⚠ Esta cotação tem {d.volumeRemotoDescartado.toLocaleString("pt-BR")} chamados no Gate 4 com modalidade Presencial. Esse volume está fora do preço. Mova-o para Sites ou mude a modalidade para Híbrido.</p>}
    </>
  );
}
