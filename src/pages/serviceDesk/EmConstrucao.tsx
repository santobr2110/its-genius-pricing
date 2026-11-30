import { Headset } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export function SdEmConstrucao({ titulo = "Em construção" }: { titulo?: string }) {
  return (
    <Card className="mx-auto max-w-3xl">
      <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
        <Headset className="h-10 w-10 text-primary" />
        <h1 className="text-xl font-semibold">{titulo}</h1>
        <p className="text-sm text-muted-foreground">Esta parte do Smart Service Desk chega na próxima fase.</p>
      </CardContent>
    </Card>
  );
}
