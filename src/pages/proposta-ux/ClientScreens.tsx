import { useState } from "react";
import { ArrowLeft, ArrowRight, Building2, FileText, Mail, MapPin, MoreHorizontal, Phone, Plus, Search, UserRound } from "lucide-react";
import { clients } from "./data";
import { Breadcrumb, Button, PageHeading, Panel, PanelHeader, StatusPill } from "./ui";
import { cn } from "@/lib/utils";

type Client = (typeof clients)[number];

const statusTone = (status: string) => status === "Concluído" ? "success" : status.includes("Aguardando") ? "warning" : "info";

export function ClientsScreen({ onOpenClient }: { onOpenClient: (client: Client) => void }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("Todos");
  const filtered = clients.filter((client) => {
    const matchesSearch = `${client.name} ${client.contact} ${client.city}`.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === "Todos" || (filter === "Pessoa física" ? client.type === filter : filter === "Pessoa jurídica" ? client.type === filter : client.status !== "Concluído");
    return matchesSearch && matchesFilter;
  });

  return (
    <div>
      <PageHeading eyebrow="Relacionamento" title="Clientes" description="Um cadastro único para contatos, imóveis, serviços, documentos e histórico financeiro." actions={<Button icon={Plus}>Novo cliente</Button>} />
      <Panel>
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:p-5 lg:flex-row lg:items-center">
          <label className="relative flex-1"><span className="sr-only">Buscar clientes</span><Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por nome, contato ou cidade…" className="h-10 w-full rounded-xl border border-input bg-background pl-10 pr-4 text-sm text-foreground outline-none placeholder:text-muted-foreground-2 focus:border-accent focus:ring-2 focus:ring-ring/20" /></label>
          <div className="flex gap-1 overflow-x-auto rounded-xl bg-surface-3 p-1">
            {["Todos", "Pessoa física", "Pessoa jurídica", "Com serviços ativos"].map((item) => <button key={item} onClick={() => setFilter(item)} className={cn("whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground", filter === item && "bg-card text-foreground shadow-soft")}>{item}</button>)}
          </div>
        </div>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left">
            <thead><tr className="border-b border-border bg-surface-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground"><th className="px-6 py-3.5">Cliente</th><th className="px-4 py-3.5">Contato</th><th className="px-4 py-3.5">Serviços</th><th className="px-4 py-3.5">Situação</th><th className="px-4 py-3.5 text-right">Em serviços</th><th className="w-12 px-4 py-3.5"><span className="sr-only">Abrir</span></th></tr></thead>
            <tbody className="divide-y divide-border">
              {filtered.map((client) => <tr key={client.id} onClick={() => onOpenClient(client)} className="group cursor-pointer transition-colors hover:bg-surface-2">
                <td className="px-6 py-4"><div className="flex items-center gap-3"><span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-avatar text-xs font-semibold text-primary-foreground">{client.initials}</span><div><p className="text-sm font-semibold text-card-foreground group-hover:text-accent">{client.name}</p><p className="mt-1 text-[11px] text-muted-foreground">{client.type} · {client.city}</p></div></div></td>
                <td className="px-4 py-4 text-xs text-muted-foreground">{client.contact}</td><td className="px-4 py-4 font-mono-hbs text-sm text-foreground">{client.services}</td><td className="px-4 py-4"><StatusPill tone={statusTone(client.status)}>{client.status}</StatusPill></td><td className="px-4 py-4 text-right font-mono-hbs text-sm font-semibold text-foreground">{client.value}</td><td className="px-4 py-4"><ArrowRight className="h-4 w-4 text-muted-foreground-2 group-hover:text-accent" /></td>
              </tr>)}
            </tbody>
          </table>
        </div>
        <div className="divide-y divide-border md:hidden">{filtered.map((client) => <button key={client.id} onClick={() => onOpenClient(client)} className="flex w-full items-center gap-3 p-4 text-left hover:bg-surface-2"><span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-avatar text-xs font-semibold text-primary-foreground">{client.initials}</span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-foreground">{client.name}</span><span className="mt-1 block text-[11px] text-muted-foreground">{client.services} serviço(s) · {client.value}</span></span><ArrowRight className="h-4 w-4 text-muted-foreground" /></button>)}</div>
        {filtered.length === 0 && <p className="p-10 text-center text-sm text-muted-foreground">Nenhum cliente encontrado para esta busca.</p>}
        <div className="border-t border-border px-5 py-3 text-xs text-muted-foreground">{filtered.length} de {clients.length} clientes nesta prévia</div>
      </Panel>
    </div>
  );
}

export function ClientDetailScreen({ client, onBack, onOpenService, onOpenDocuments }: { client: Client; onBack: () => void; onOpenService: () => void; onOpenDocuments: () => void }) {
  const [tab, setTab] = useState("Resumo");
  const tabs = ["Resumo", "Imóveis", "Serviços", "Propostas e contratos", "Documentos", "Financeiro", "Histórico"];
  return (
    <div>
      <Breadcrumb items={[{ label: "Clientes", onClick: onBack }, { label: client.name }]} />
      <div className="mb-5 flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6 lg:flex-row lg:items-center">
        <span className="grid h-16 w-16 flex-none place-items-center rounded-2xl bg-avatar text-lg font-semibold text-primary-foreground">{client.initials}</span>
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-semibold tracking-[-0.03em] text-card-foreground">{client.name}</h1><StatusPill tone="success">Cliente ativo</StatusPill></div><p className="mt-1.5 text-sm text-muted-foreground">{client.type} · Cliente desde março de 2026</p><div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" />{client.contact}</span><span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{client.city}</span></div></div>
        <div className="flex gap-2"><Button variant="secondary" icon={FileText} onClick={onOpenDocuments}>Novo documento</Button><Button icon={Plus} onClick={onOpenService}>Novo serviço</Button></div>
      </div>
      <div className="mb-5 flex gap-1 overflow-x-auto border-b border-border">{tabs.map((item) => <button key={item} onClick={() => setTab(item)} className={cn("whitespace-nowrap border-b-2 border-transparent px-4 py-3 text-xs font-medium text-muted-foreground hover:text-foreground", tab === item && "border-accent text-accent")}>{item}</button>)}</div>
      {tab === "Resumo" && <div className="grid items-start gap-5 lg:grid-cols-[1.3fr_0.8fr]">
        <div className="space-y-5"><Panel><PanelHeader title="Serviços recentes" action={<button onClick={onOpenService} className="text-xs font-semibold text-accent">Ver todos</button>} /><button onClick={onOpenService} className="group flex w-full items-center gap-4 p-5 text-left hover:bg-surface-2 sm:px-6"><span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-accent-soft text-accent"><Building2 className="h-5 w-5" /></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-foreground group-hover:text-accent">Regularização do Ed. Horizonte</span><span className="mt-1 block text-xs text-muted-foreground">HBS-048 · Protocolo no cartório</span></span><StatusPill tone="danger">Atrasado</StatusPill><ArrowRight className="hidden h-4 w-4 text-muted-foreground sm:block" /></button></Panel>
        <Panel><PanelHeader title="Imóvel vinculado" /><div className="flex items-start gap-4 p-5 sm:p-6"><MapPin className="mt-0.5 h-5 w-5 text-accent" /><div><p className="text-sm font-semibold text-foreground">Edifício Horizonte</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Av. T-63, 1.250 · Setor Bueno<br />Goiânia, GO · Matrícula 48.216</p></div></div></Panel></div>
        <div className="space-y-5"><Panel><PanelHeader title="Contato principal" /><div className="space-y-4 p-5 text-xs sm:p-6"><p className="flex items-center gap-3 text-muted-foreground"><UserRound className="h-4 w-4 text-accent" />{client.name}</p><p className="flex items-center gap-3 text-muted-foreground"><Phone className="h-4 w-4 text-accent" />{client.contact}</p><p className="flex items-center gap-3 text-muted-foreground"><Mail className="h-4 w-4 text-accent" />marina.duarte@email.com</p></div></Panel><Panel><PanelHeader title="Financeiro do cliente" /><div className="grid grid-cols-2 gap-4 p-5 sm:p-6"><div><p className="text-[11px] text-muted-foreground">Total em serviços</p><p className="mt-1 font-mono-hbs text-lg font-semibold text-foreground">{client.value}</p></div><div><p className="text-[11px] text-muted-foreground">A receber</p><p className="mt-1 font-mono-hbs text-lg font-semibold text-warning">R$ 6.200</p></div></div></Panel></div>
      </div>}
      {tab !== "Resumo" && <Panel className="p-8 text-center sm:p-12"><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent"><ArrowLeft className="h-5 w-5" /></span><h2 className="mt-4 text-base font-semibold text-foreground">{tab} de {client.name}</h2><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">Nesta arquitetura, esta informação fica dentro da ficha do cliente, sem exigir um novo cadastro ou uma busca em outro módulo.</p><Button variant="secondary" className="mt-5" onClick={() => setTab("Resumo")}>Voltar ao resumo</Button></Panel>}
    </div>
  );
}
