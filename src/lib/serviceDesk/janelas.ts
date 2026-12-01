import { capacidadesPosto24x7, type JanelaSd } from "./dimensionamento";

// Textos e totais da entrada de volumetria (SD11). Código puro: nada daqui entra no preço.

export interface RotuloJanela { diurno: string; noturno: string; horasDiurnas: number }

const hh = (h: number) => `${String(((h % 24) + 24) % 24).padStart(2, "0")}h`;

/** Rótulos da entrada de volumetria. Só texto — nenhum número daqui entra no preço. */
export function rotulosJanela(e: { janela: JanelaSd; horasNoturnas: number; inicioNoturno: number; horasTurno: number; diasUteis?: number }): RotuloJanela {
  const horasDiurnas = 24 - e.horasNoturnas;
  if (e.janela === "24x7") {
    const ini = hh(e.inicioNoturno), fim = hh(e.inicioNoturno + e.horasNoturnas);
    return { horasDiurnas, diurno: `Fora da madrugada · ${fim} às ${ini}, todos os dias`, noturno: `Madrugada · ${ini} às ${fim}, todos os dias` };
  }
  // O horário comercial não tem hora de início no modelo: só duração e dias úteis.
  const dias = e.diasUteis ? ` (${e.diasUteis} dias úteis/mês)` : "";
  return { horasDiurnas, diurno: `Horário comercial · seg a sex, ${e.horasTurno}h/dia${dias}`, noturno: "Fora do horário comercial" };
}

/** Capacidades exibidas nos textos de apoio, derivadas dos mesmos parâmetros do cálculo. */
export function capacidadesExibidas(p: { capacidadeMensalFTE: number; diasUteis: number; horasTurno: number; horasNoturnas: number; diasCorridos: number }) {
  const c = capacidadesPosto24x7(p);
  return { porFTE: p.capacidadeMensalFTE, diurnaPosto: c.capacidadeDiurna, noturnaPosto: c.capacidadeNoturna };
}

export interface SiteVol { volumeDiurno: number; volumeNoturno: number }
/** Totais do cabeçalho de volumetria, com gates já efetivos (normalizarGatesSd). */
export function resumoVolumetria(g: { janela: string; volumeDiurno: number; volumeNoturno: number; presencialAtivo: boolean; percEscalonamentoN2: number }, sites: SiteVol[]) {
  const comercial = g.janela === "Comercial";
  const ativos = g.presencialAtivo ? sites : [];
  const campoDiurno = ativos.reduce((a, s) => a + s.volumeDiurno, 0);
  const campoNoturno = ativos.reduce((a, s) => a + s.volumeNoturno, 0);
  const remoto = g.volumeDiurno + (comercial ? 0 : g.volumeNoturno);
  const campo = campoDiurno + (comercial ? 0 : campoNoturno);
  const madrugadaFora = comercial ? g.volumeNoturno + campoNoturno : 0;
  // Base do Gate 5 é a mesma do motor: remoto diurno + noturno + Σ sites.
  const baseN2 = g.volumeDiurno + g.volumeNoturno + campoDiurno + campoNoturno;
  return { total: remoto + campo, remoto, campo, sitesComVolume: ativos.filter((s) => s.volumeDiurno + s.volumeNoturno > 0).length, madrugadaFora, baseN2, chamadosN2: baseN2 * g.percEscalonamentoN2 };
}
