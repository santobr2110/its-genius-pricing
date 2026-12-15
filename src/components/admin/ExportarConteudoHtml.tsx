import { useState } from "react";
import { FileCode2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useTaxCodes } from "@/hooks/useTaxCodes";
import { descritivoSkuFactory } from "@/lib/pricing/taxRates";
import type { PermissionKey } from "@/lib/permissions";
import type { DescritivoSku, OfertaHtml, ResultadoConteudo } from "@/lib/conteudoHtml";

type Lib = typeof import("@/lib/conteudoHtml");

/** Baixa o .zip com o conteúdo de proposta em HTML (todos os itens ativos). Só para o administrador da oferta. */
export default function ExportarConteudoHtml({ permissao, oferta, montar, unidade = ["item exportado", "itens exportados"] }: {
  permissao: PermissionKey; oferta: OfertaHtml; unidade?: [string, string]; montar: (lib: Lib, descritivoSku: DescritivoSku) => ResultadoConteudo;
}) {
  const { can } = useAuth();
  const tax = useTaxCodes();
  const [busy, setBusy] = useState(false);
  if (!can(permissao)) return null;
  const exportar = async () => {
    setBusy(true);
    try {
      const lib = await import("@/lib/conteudoHtml");
      const pacote = await lib.gerarPacoteHtml(oferta, montar(lib, descritivoSkuFactory(tax.codes)));
      const url = URL.createObjectURL(new Blob([pacote.bytes as BlobPart], { type: "application/zip" }));
      const a = document.createElement("a"); a.href = url; a.download = pacote.nomeArquivo;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(`${pacote.itens} ${pacote.itens === 1 ? unidade[0] : unidade[1]}, ${pacote.pendencias} ${pacote.pendencias === 1 ? "pendência" : "pendências"}`);
    } catch (e) { toast.error(`Não foi possível exportar o conteúdo: ${(e as Error).message}`); }
    setBusy(false);
  };
  return (
    <Button size="sm" variant="outline" onClick={exportar} disabled={busy || tax.loading}>
      {busy ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <FileCode2 className="h-4 w-4 mr-1" />}{busy ? "Gerando…" : "Exportar conteúdo (HTML)"}
    </Button>
  );
}
