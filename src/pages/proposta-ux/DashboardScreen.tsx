import { ArrowRight, BrainCircuit, CalendarDays, CircleDollarSign, Clock3, Layers3, Plus, UserPlus, Users, WalletCards } from "lucide-react";
import { priorities, upcoming, type UxScreen } from "./data";
import { Button, Metric, PageHeading, Panel, PanelHeader, StatusPill, TextLink } from "./ui";
import { cn } from "@/lib/utils";

export function DashboardScreen({ onNavigate, onCommand }: { onNavigate: (screen: UxScreen) => void; onCommand: () => void }) {
  return (
    <div>
      <PageHeading
        eyebrow="Segunda-feira, 14 de dezembro"
        title="Bom dia, Jadson."
        description="Sua operação tem 4 pendências importantes. Comece pelo que exige atenção agora."
        actions={<><Button variant="secondary" icon={UserPlus} onClick={() => onNavigate("clientes")}>Novo cliente</Button><Button icon={Plus} onClick={() => onNavigate("servicos")}>Novo serviço</Button></>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Metric label="Saldo disponível" value="R$ 38.250" note="R$ 6.840 recebidos neste mês" icon={WalletCards} tone="success" />
        <Metric label="A receber" value="R$ 24.600" note="R$ 4.800 vencidos" icon={CircleDollarSign} tone="danger" />
        <Metric label="Serviços ativos" value="12" note="1 serviço atrasado" icon={Layers3} />
        <Metric label="Prazos próximos" value="4" note="Nos próximos 7 dias" icon={Clock3} />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,0.85fr)]">
        <div className="space-y-5">
          <Panel>
            <PanelHeader title="Precisa da sua atenção" description="Prioridades organizadas pelo impacto na operação" action={<StatusPill tone="danger">4 pendências</StatusPill>} />
            <div className="divide-y divide-border">
              {priorities.map((item) => (
                <div key={item.id} className="group flex flex-col gap-4 px-5 py-4 transition-colors hover:bg-surface-2 sm:flex-row sm:items-center sm:px-6">
                  <span className={cn("grid h-10 w-10 flex-none place-items-center rounded-xl", item.tone === "danger" && "bg-destructive-soft text-destructive", item.tone === "warning" && "bg-warning-soft text-warning", item.tone === "info" && "bg-accent-soft text-accent")}><item.icon className="h-[18px] w-[18px]" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2"><p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{item.kind}</p></div>
                    <p className="text-sm font-semibold text-card-foreground">{item.title}</p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">{item.detail}</p>
                  </div>
                  <Button variant="secondary" className="h-9 flex-none px-3 text-xs" onClick={() => onNavigate(item.target)}>{item.action}<ArrowRight className="h-3.5 w-3.5" /></Button>
                </div>
              ))}
            </div>
          </Panel>

          <Panel className="overflow-hidden border-accent/25 bg-accent-soft/40">
            <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
              <span className="grid h-12 w-12 flex-none place-items-center rounded-2xl bg-primary text-primary-foreground"><BrainCircuit className="h-6 w-6" /></span>
              <div className="flex-1"><h2 className="text-base font-semibold text-foreground">Não sabe por onde começar?</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">Peça ao Comando Croquio para organizar suas prioridades. Ele encontra o contexto e propõe a próxima ação.</p></div>
              <Button icon={BrainCircuit} onClick={onCommand}>Priorizar meu dia</Button>
            </div>
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel>
            <PanelHeader title="Hoje" description="3 compromissos" action={<CalendarDays className="h-4 w-4 text-muted-foreground" />} />
            <div className="space-y-0 px-5 py-2 sm:px-6">
              {upcoming.map((item) => (
                <div key={item.time} className="flex gap-4 border-b border-border py-4 last:border-0">
                  <span className="w-11 flex-none pt-0.5 font-mono-hbs text-xs font-semibold text-accent">{item.time}</span>
                  <div><p className="text-xs font-semibold leading-5 text-card-foreground">{item.title}</p><p className="mt-1 text-[11px] leading-4 text-muted-foreground">{item.detail}</p></div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Resumo financeiro" description="Dezembro de 2026" action={<TextLink onClick={() => onNavigate("financeiro")}>Abrir financeiro</TextLink>} />
            <div className="p-5 sm:p-6">
              <div className="flex items-end justify-between"><div><p className="text-xs text-muted-foreground">Resultado previsto</p><p className="mt-1 font-mono-hbs text-2xl font-semibold tracking-[-0.03em] text-success">+ R$ 16.420</p></div><StatusPill tone="success">Positivo</StatusPill></div>
              <div className="mt-6 space-y-4">
                <div><div className="mb-2 flex justify-between text-xs"><span className="text-muted-foreground">Recebimentos</span><span className="font-mono-hbs font-semibold text-foreground">R$ 31.840</span></div><div className="h-2 rounded-full bg-bar-track"><div className="h-full w-[78%] rounded-full bg-success" /></div></div>
                <div><div className="mb-2 flex justify-between text-xs"><span className="text-muted-foreground">Pagamentos e repasses</span><span className="font-mono-hbs font-semibold text-foreground">R$ 15.420</span></div><div className="h-2 rounded-full bg-bar-track"><div className="h-full w-[42%] rounded-full bg-accent" /></div></div>
              </div>
            </div>
          </Panel>

          <button onClick={() => onNavigate("clientes")} className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-border bg-transparent p-4 text-left transition-colors hover:border-accent/40 hover:bg-accent-soft">
            <Users className="h-5 w-5 text-accent" /><span className="flex-1 text-xs font-medium text-muted-foreground">Ver relacionamentos e histórico dos clientes</span><ArrowRight className="h-4 w-4 text-accent" />
          </button>
        </div>
      </div>
    </div>
  );
}
