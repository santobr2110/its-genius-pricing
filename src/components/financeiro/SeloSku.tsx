import { ehCodigoSku } from "@/lib/pricing/sku";

/** Selo exibido ao lado de um código de produto que ainda não tem SKU do Protheus (span: pode ficar dentro de parágrafo ou rótulo). */
export default function SeloSkuADefinir({ codigo }: { codigo: string | null | undefined }) {
  if (ehCodigoSku(codigo)) return null;
  return <span className="inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-normal text-muted-foreground">SKU a definir</span>;
}
