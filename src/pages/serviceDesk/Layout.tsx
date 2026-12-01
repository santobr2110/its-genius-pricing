import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Headset, Calculator, FileText, FileSignature, MapPin, FolderOpen, DollarSign, Settings, ChevronDown, Receipt, Table as TableIcon, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import BUMenu from "@/components/BUMenu";
import ThemeToggle from "@/components/ThemeToggle";
import UserMenu from "@/components/auth/UserMenu";
import BackHomeButton from "@/components/BackHomeButton";
import { SD_BASE as BASE } from "./useSdState";

type Item = { to: string; label: string; icon: LucideIcon; desc?: string };
const FIN: Item[] = [
  { to: `${BASE}/financeiro`, label: "Resultado da Operação", icon: Receipt, desc: "Da venda ao lucro" },
  { to: `${BASE}/financeiro/impostos`, label: "Impostos & Markup", icon: Calculator, desc: "Produto fiscal e município" },
  { to: `${BASE}/financeiro/comissoes`, label: "Comissões", icon: TableIcon, desc: "Escala Selbetti" },
];
export const SD_CFG: Item[] = ["operacao:Parâmetros de Operação", "equipe-n1:Equipe N1", "equipe-n2:Equipe N2", "campo:Atendimento em Campo", "sla:SLA e Fila", "rotinas:Rotinas Preventivas", "endpoint:Ferramenta de Endpoint", "contrato:Contrato", "pendencias:Pendências"]
  .map((s) => { const [k, l] = s.split(":"); return { to: `${BASE}/configuracoes/${k}`, label: l, icon: Settings }; });
const btn = (a: boolean) => cn("gap-1.5 text-xs h-8", a && "border-primary/60 bg-primary/10 text-foreground");

function NavBtn({ to, label, icon: Icon, end }: Item & { end?: boolean }) {
  return <NavLink to={to} end={end}>{({ isActive }) => <Button variant="outline" size="sm" className={btn(isActive)}><Icon className="h-3.5 w-3.5" /><span className="hidden xl:inline">{label}</span></Button>}</NavLink>;
}
function NavMenu({ label, icon: Icon, items, prefix }: { label: string; icon: LucideIcon; items: Item[]; prefix: string }) {
  const nav = useNavigate(); const { pathname } = useLocation();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className={btn(pathname.startsWith(prefix))}><Icon className="h-3.5 w-3.5" /><span className="hidden xl:inline">{label}</span><ChevronDown className="h-3.5 w-3.5 opacity-70" /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel>{label}</DropdownMenuLabel><DropdownMenuSeparator />
        {items.map((i) => <DropdownMenuItem key={i.to} onSelect={() => nav(i.to)} className={cn(pathname === i.to && "bg-muted")}><div><p className="text-sm">{i.label}</p>{i.desc && <p className="text-[11px] text-muted-foreground">{i.desc}</p>}</div></DropdownMenuItem>)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function SdLayout() {
  const { can } = useAuth(); const { pathname } = useLocation();
  const naRaiz = pathname.replace(/\/+$/, "") === BASE;
  return (
    <div className="min-h-screen bg-muted/30">
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex flex-wrap min-h-12 max-w-[1600px] items-center gap-2 px-4 py-1.5">
          <BackHomeButton to={naRaiz ? "/" : BASE} />
          <div className="h-7 w-7 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0"><Headset className="h-4 w-4" /></div>
          <h1 className="font-bold text-foreground truncate text-sm">Smart Service Desk</h1>
          <div className="ml-auto flex flex-wrap min-w-0 max-w-full items-center gap-1.5">
            <BUMenu />
            <NavBtn to={BASE} label="Configurador" icon={Calculator} end />
            <NavBtn to={`${BASE}/sites`} label="Sites" icon={MapPin} />
            <NavBtn to={`${BASE}/resumo`} label="Resumo" icon={FileText} />
            <NavBtn to={`${BASE}/proposta`} label="Proposta" icon={FileSignature} />
            <NavBtn to={`${BASE}/cotacoes`} label="Cotações" icon={FolderOpen} />
            <NavMenu label="Financeiro" icon={DollarSign} items={FIN} prefix={`${BASE}/financeiro`} />
            {can("page.sd.params") && <NavMenu label="Configurações" icon={Settings} items={SD_CFG} prefix={`${BASE}/configuracoes`} />}
            <ThemeToggle /><UserMenu />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1400px] p-4"><Outlet /></main>
    </div>
  );
}
