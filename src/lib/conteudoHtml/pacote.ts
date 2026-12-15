// Pacote .zip da exportação: um fragmento por item, _comum.html, index.html (com "Copiar HTML") e manifesto.csv.
import JSZip from "jszip";
import { esc, type ItemHtml, type OfertaHtml, type ResultadoConteudo } from "./html";

export const OFERTA_ROTULO: Record<OfertaHtml, string> = { treinamento: "Treinamento", zabbix: "Subscrições Zabbix", "consultivo-sre": "Pacotes Consultivos Zabbix SRE", bodyshop: "BodyShop" };
const OFERTA_ARQUIVO: Record<OfertaHtml, string> = { treinamento: "Treinamento", zabbix: "Zabbix", "consultivo-sre": "ConsultivoSRE", bodyshop: "BodyShop" };
const dois = (n: number) => String(n).padStart(2, "0");
const csv = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export interface ArquivoPacote { nome: string; conteudo: string }
export interface PacoteHtml { nomeArquivo: string; arquivos: ArquivoPacote[]; itens: number; pendencias: number }

function cartao(it: ItemHtml, arquivo: string, n: number): string {
  const pend = it.pendencias.length
    ? `<p class="pend"><strong>${it.pendencias.length} pendência(s):</strong> ${esc(it.pendencias.join("; "))}</p>` : `<p class="ok">Sem pendências</p>`;
  const sku = it.codigoSku ? `${esc(it.codigoSku)}${it.descritivoSku ? ` — ${esc(it.descritivoSku)}` : ""}${it.skuFuturo ? ` (passará a ${esc(it.skuFuturo)})` : ""}` : "—";
  return `<article class="card"><header><div><h2>${esc(it.nome)}${it.ativo === false ? ` <span class="inativo">Inativo</span>` : ""}</h2>${it.variante ? `<p class="meta">${esc(it.variante)}</p>` : ""}<p class="meta">Chave: <code>${esc(it.chave)}</code> · SKU: ${sku} · Arquivo: <code>${esc(arquivo)}</code></p>${pend}</div>` +
    `<button type="button" data-copiar="src-${n}">Copiar HTML</button></header>` +
    `<div class="previa">${it.html}</div><textarea id="src-${n}" readonly tabindex="-1" aria-hidden="true">${esc(it.html)}</textarea></article>`;
}

/** Puro: lista dos arquivos do pacote. */
export function montarPacoteHtml(oferta: OfertaHtml, r: ResultadoConteudo, agora = new Date()): PacoteHtml {
  const data = `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`;
  const arquivoDe = (it: ItemHtml) => `${it.chave}.html`;
  const comumHtml = r.comum.map((c) => c.html).join("\n");
  const pendencias = [...r.itens, ...r.comum].reduce((s, i) => s + i.pendencias.length, 0);
  const cartoes = [...r.itens.map((it, i) => (it.grupo && it.grupo !== r.itens[i - 1]?.grupo ? `<h2 class="grupo">${esc(it.grupo)}</h2>\n` : "") + cartao(it, arquivoDe(it), i)),
    ...r.comum.map((it, i) => (i === 0 && r.itens.some((x) => x.grupo) ? `<h2 class="grupo">Textos comuns</h2>\n` : "") + cartao(it, "_comum.html", r.itens.length + i))];
  const extras = [...new Set(r.itens.flatMap((it) => Object.keys(it.extrasManifesto ?? {})))];
  const index = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Conteúdo de proposta — ${esc(OFERTA_ROTULO[oferta])}</title><style>
body{margin:0;font-family:Arial,sans-serif;background:#f4f9f6;color:#1a1a1a}
.topo{background:#00754A;color:#fff;padding:24px 32px}.topo h1{margin:0 0 6px;font-size:24px}.topo p{margin:0;opacity:.9}
main{max-width:1000px;margin:24px auto;padding:0 16px}
.card{background:#fff;border:1px solid #b9d6ca;border-radius:8px;margin:0 0 20px;overflow:hidden}
.card header{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;padding:16px 20px;border-bottom:1px solid #b9d6ca;background:#e6f1ec}
.card h2{margin:0 0 4px;font-size:18px;color:#17392F}.meta{margin:0 0 4px;font-size:13px}.pend{margin:0;font-size:13px;background:#fff59d;padding:4px 6px;display:inline-block}.ok{margin:0;font-size:13px;color:#00754A}
button{background:#00754A;color:#fff;border:0;border-radius:6px;padding:10px 16px;font-size:14px;cursor:pointer;white-space:nowrap}button:hover{background:#17392F}
.inativo{font-size:12px;font-weight:normal;background:#7f7f7f;color:#fff;border-radius:10px;padding:2px 8px;vertical-align:middle}.grupo{margin:28px 0 12px;font-size:20px;color:#00754A;border-bottom:2px solid #00754A;padding-bottom:4px}
.previa{padding:20px}textarea{position:absolute;left:-9999px;width:1px;height:1px}
</style></head><body><div class="topo"><h1>Conteúdo de proposta — ${esc(OFERTA_ROTULO[oferta])}</h1><p>Exportado em ${dois(agora.getDate())}/${dois(agora.getMonth() + 1)}/${agora.getFullYear()} · ${r.itens.length} ${r.itens.length === 1 ? "item" : "itens"} · ${pendencias} pendência(s)</p></div><main>${cartoes.join("\n")}</main><script>
document.addEventListener("click",function(e){var b=e.target.closest("button[data-copiar]");if(!b)return;var t=document.getElementById(b.getAttribute("data-copiar"));
function ok(){var o=b.textContent;b.textContent="Copiado!";setTimeout(function(){b.textContent=o},1500)}
function reserva(){t.focus();t.select();try{if(document.execCommand("copy"))ok();else alert("Não foi possível copiar.")}catch(x){alert("Não foi possível copiar.")}}
if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t.value).then(ok,reserva);else reserva()});
</script></body></html>`;
  const manifesto = [["oferta", "chave", "nome", "codigo_sku", "descritivo_sku", "arquivo", "pendencias", ...extras].join(";"),
    ...r.itens.map((it) => [it.oferta, it.chave, it.nome, it.codigoSku ?? "", it.descritivoSku ?? "", arquivoDe(it), it.pendencias.length, ...extras.map((k) => it.extrasManifesto?.[k] ?? "")].map(csv).join(";")),
    ...r.comum.map((it) => [it.oferta, it.chave, it.nome, "", "", "_comum.html", it.pendencias.length, ...extras.map(() => "")].map(csv).join(";"))].join("\r\n");
  return {
    nomeArquivo: `Conteudo_Proposta_${OFERTA_ARQUIVO[oferta]}_${data}.zip`, itens: r.itens.length, pendencias,
    arquivos: [...r.itens.map((it) => ({ nome: arquivoDe(it), conteudo: it.html })), { nome: "_comum.html", conteudo: comumHtml },
      { nome: "index.html", conteudo: index }, { nome: "manifesto.csv", conteudo: "\ufeff" + manifesto }],
  };
}

export async function gerarPacoteHtml(oferta: OfertaHtml, r: ResultadoConteudo, agora = new Date()): Promise<PacoteHtml & { bytes: Uint8Array }> {
  const p = montarPacoteHtml(oferta, r, agora);
  const zip = new JSZip();
  for (const a of p.arquivos) zip.file(a.nome, a.conteudo);
  return { ...p, bytes: await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" }) };
}
