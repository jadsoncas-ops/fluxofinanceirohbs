import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  BrainCircuit,
  ChevronDown,
  FileBarChart,
  Home,
  Layers3,
  Menu,
  Search,
  Users,
  WalletCards,
  X,
  type LucideIcon,
} from "lucide-react";
import hbsLogo from "@/assets/hbs-logo.png";
import { cn } from "@/lib/utils";
import { clients, services, type UxScreen } from "./data";
import { DashboardScreen } from "./DashboardScreen";
import { ClientDetailScreen, ClientsScreen } from "./ClientScreens";
import { ServiceDetailScreen, ServicesScreen } from "./ServiceScreens";
import { FinanceScreen } from "./FinanceScreen";
import { ManagementScreen } from "./ManagementScreen";
import { CommandHbs } from "./CommandHbs";

const navItems: { id: UxScreen; label: string; icon: LucideIcon }[] = [
  { id: "inicio", label: "Início", icon: Home },
  { id: "clientes", label: "Clientes", icon: Users },
  { id: "servicos", label: "Serviços", icon: Layers3 },
  { id: "financeiro", label: "Financeiro", icon: WalletCards },
  { id: "gestao", label: "Gestão", icon: FileBarChart },
];

const screenTitles: Record<UxScreen, string> = {
  inicio: "Início",
  clientes: "Clientes",
  cliente: "Ficha do cliente",
  servicos: "Serviços",
  servico: "Ficha do serviço",
  financeiro: "Financeiro",
  gestao: "Gestão",
};

export default function PropostaUxPage() {
  const [screen, setScreen] = useState<UxScreen>("inicio");
  const [selectedClient, setSelectedClient] = useState<(typeof clients)[number]>(clients[0]);
  const [selectedService, setSelectedService] = useState<(typeof services)[number]>(services[0]);
  const [commandOpen, setCommandOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  const navigate = useCallback((next: UxScreen) => {
    setScreen(next);
    setMobileMenuOpen(false);
    mainRef.current?.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((current) => !current);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const openClient = (client: (typeof clients)[number]) => { setSelectedClient(client); navigate("cliente"); };
  const openService = (service: (typeof services)[number]) => { setSelectedService(service); navigate("servico"); };
  const openDefaultService = () => { setSelectedService(services[0]); navigate("servico"); };
  const activeArea: UxScreen = screen === "cliente" ? "clientes" : screen === "servico" ? "servicos" : screen;

  return (
    <div className="dark h-dvh overflow-hidden bg-background text-foreground">
      <div className="flex h-full">
        <aside className="hidden w-[236px] flex-none flex-col border-r border-border bg-sidebar lg:flex xl:w-[248px]">
          <div className="flex h-[72px] items-center border-b border-border px-6">
            <img src={hbsLogo} alt="HBS Engineering" className="h-8 w-auto dark:invert dark:brightness-200" />
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-5">
            <button onClick={() => setCommandOpen(true)} className="mb-6 flex w-full items-center gap-3 rounded-xl bg-primary px-4 py-3 text-left text-primary-foreground transition-colors hover:bg-primary-hover">
              <BrainCircuit className="h-5 w-5 flex-none" />
              <span className="flex-1"><span className="block text-sm font-semibold">Comando Croquio</span><span className="mt-0.5 block text-[10px] opacity-75">Peça. Revise. Confirme.</span></span>
            </button>
            <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground-2">Workspace</p>
            <nav className="space-y-1" aria-label="Áreas principais da prévia">
              {navItems.map((item) => <button key={item.id} onClick={() => navigate(item.id)} className={cn("flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-3 hover:text-foreground", activeArea === item.id && "bg-accent-soft text-accent")}><item.icon className="h-[18px] w-[18px]" /><span className="flex-1 text-left">{item.label}</span>{item.id === "inicio" && <span className="rounded-full bg-destructive-soft px-2 py-0.5 font-mono-hbs text-[10px] font-semibold text-destructive">4</span>}</button>)}
            </nav>
          </div>
          <div className="border-t border-border p-4">
            <div className="rounded-xl bg-surface-2 p-3">
              <div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-avatar text-xs font-semibold text-primary-foreground">JC</span><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-foreground">Jadson Castro</p><p className="mt-0.5 truncate text-[10px] text-muted-foreground">HBS Construção Civil</p></div><ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /></div>
            </div>
            <Link to="/login" className="mt-3 block text-center text-[11px] font-medium text-muted-foreground hover:text-accent">Sair da prévia</Link>
          </div>
        </aside>

        {mobileMenuOpen && <div className="fixed inset-0 z-50 bg-background/70 backdrop-blur-sm lg:hidden"><button className="absolute inset-0" onClick={() => setMobileMenuOpen(false)} aria-label="Fechar menu" /><aside className="relative h-full w-[280px] border-r border-border bg-sidebar p-5 shadow-palette"><div className="mb-8 flex items-center justify-between"><img src={hbsLogo} alt="HBS Engineering" className="h-8 dark:invert dark:brightness-200" /><button onClick={() => setMobileMenuOpen(false)} className="grid h-9 w-9 place-items-center rounded-lg text-muted-foreground hover:bg-surface-3" aria-label="Fechar menu"><X className="h-5 w-5" /></button></div><button onClick={() => { setCommandOpen(true); setMobileMenuOpen(false); }} className="mb-6 flex w-full items-center gap-3 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"><BrainCircuit className="h-5 w-5" />Comando Croquio</button><nav className="space-y-1">{navItems.map((item) => <button key={item.id} onClick={() => navigate(item.id)} className={cn("flex h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted-foreground", activeArea === item.id && "bg-accent-soft text-accent")}><item.icon className="h-5 w-5" />{item.label}</button>)}</nav><Link to="/login" className="absolute bottom-6 left-8 text-xs text-muted-foreground">Sair da prévia</Link></aside></div>}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-[64px] flex-none items-center gap-3 border-b border-border bg-background/90 px-4 backdrop-blur-md sm:px-6 lg:h-[72px] lg:px-8">
            <button onClick={() => setMobileMenuOpen(true)} className="grid h-9 w-9 flex-none place-items-center rounded-lg border border-border text-muted-foreground lg:hidden" aria-label="Abrir menu"><Menu className="h-5 w-5" /></button>
            <div className="min-w-0"><p className="truncate text-sm font-semibold text-foreground">{screenTitles[screen]}</p><p className="mt-0.5 hidden text-[11px] text-muted-foreground sm:block">Proposta de arquitetura visual e funcional</p></div>
            <button onClick={() => setCommandOpen(true)} className="ml-auto hidden h-9 w-[280px] items-center gap-2.5 rounded-xl border border-border bg-card px-3 text-left text-xs text-muted-foreground transition-colors hover:border-accent/40 md:flex"><Search className="h-4 w-4" /><span className="flex-1">Buscar ou pedir algo ao HBS…</span><kbd className="rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono-hbs text-[10px]">⌘ K</kbd></button>
            <button onClick={() => setCommandOpen(true)} className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-primary text-primary-foreground md:hidden" aria-label="Abrir Comando Croquio"><BrainCircuit className="h-4 w-4" /></button>
            <button onClick={() => navigate("inicio")} className="relative grid h-9 w-9 flex-none place-items-center rounded-xl border border-border text-muted-foreground hover:text-foreground" aria-label="Ver pendências"><Bell className="h-4 w-4" /><span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-destructive" /></button>
            <span className="hidden h-9 items-center rounded-full border border-accent/20 bg-accent-soft px-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-accent sm:flex">Prévia interativa</span>
          </header>
          <div className="flex-none border-b border-border bg-surface-2 px-4 py-2 text-center text-[11px] leading-4 text-muted-foreground sm:px-6">Dados fictícios · nenhuma ação desta prévia altera o sistema ou o banco de dados</div>
          <main ref={mainRef} className="flex-1 overflow-y-auto pb-24 lg:pb-0">
            <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
              {screen === "inicio" && <DashboardScreen onNavigate={navigate} onCommand={() => setCommandOpen(true)} />}
              {screen === "clientes" && <ClientsScreen onOpenClient={openClient} />}
              {screen === "cliente" && <ClientDetailScreen client={selectedClient} onBack={() => navigate("clientes")} onOpenService={openDefaultService} onOpenDocuments={() => navigate("gestao")} />}
              {screen === "servicos" && <ServicesScreen onOpenService={openService} />}
              {screen === "servico" && <ServiceDetailScreen service={selectedService} onBack={() => navigate("servicos")} onOpenClient={() => openClient(clients[0])} onOpenDocuments={() => navigate("gestao")} />}
              {screen === "financeiro" && <FinanceScreen onCommand={() => setCommandOpen(true)} onOpenService={openDefaultService} />}
              {screen === "gestao" && <ManagementScreen onOpenService={openDefaultService} />}
            </div>
          </main>
          <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-popover/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden" aria-label="Navegação móvel da prévia">{navItems.map((item) => <button key={item.id} onClick={() => navigate(item.id)} className={cn("flex min-h-[62px] flex-col items-center justify-center gap-1 text-[9px] font-medium text-muted-foreground", activeArea === item.id && "text-accent")}><item.icon className="h-[18px] w-[18px]" />{item.label}</button>)}</nav>
        </div>
      </div>
      <CommandHbs open={commandOpen} onClose={() => setCommandOpen(false)} onNavigate={navigate} />
    </div>
  );
}
