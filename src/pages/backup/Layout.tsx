import { NavLink, Outlet, useLocation } from "react-router-dom";
import { Calculator, DatabaseBackup, FileText, Settings, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import BUMenu from "@/components/BUMenu";
import ThemeToggle from "@/components/ThemeToggle";
import UserMenu from "@/components/auth/UserMenu";
import BackHomeButton from "@/components/BackHomeButton";
import { BKP_BASE } from "./useBkpState";

function NavBtn({ to, label, icon: Icon, end }: { to: string; label: string; icon: LucideIcon; end?: boolean }) {
  return (
    <NavLink to={to} end={end}>
      {({ isActive }) => (
        <Button variant="outline" size="sm" className={cn("gap-1.5 text-xs h-8", isActive && "border-primary/60 bg-primary/10 text-foreground")}>
          <Icon className="h-3.5 w-3.5" /><span className="hidden lg:inline">{label}</span>
        </Button>
      )}
    </NavLink>
  );
}

export default function BkpLayout() {
  const { can } = useAuth();
  const { pathname } = useLocation();
  const naRaiz = pathname.replace(/\/+$/, "") === BKP_BASE;
  return (
    <div className="min-h-screen bg-muted/30">
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex min-h-12 max-w-[1600px] items-center gap-2 px-4 py-1.5">
          <BackHomeButton to={naRaiz ? "/" : BKP_BASE} />
          <div className="h-7 w-7 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0"><DatabaseBackup className="h-4 w-4" /></div>
          <h1 className="font-bold text-foreground truncate text-sm">Smart Flow · Gestão de Backup</h1>
          <div className="ml-auto flex items-center gap-1.5">
            <BUMenu />
            <NavBtn to={BKP_BASE} label="Configurador" icon={Calculator} end />
            <NavBtn to={`${BKP_BASE}/resumo`} label="Resumo" icon={FileText} />
            {can("page.bkp.admin") && <NavBtn to={`${BKP_BASE}/configuracoes`} label="Configurações" icon={Settings} />}
            <ThemeToggle />
            <UserMenu />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1400px] p-4">
        <Outlet />
      </main>
    </div>
  );
}
