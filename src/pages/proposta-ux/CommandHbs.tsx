import { useEffect, useState } from "react";
import { ArrowRight, BrainCircuit, Check, FileText, ShieldCheck, Sparkles, X } from "lucide-react";
import { Button, StatusPill } from "./ui";

const suggestions = [
  "Mostre o que está atrasado",
  "Prepare as cobranças vencidas",
  "Priorize minha semana",
  "Gere o documento necessário para este serviço",
];

export function CommandHbs({ open, onClose, onNavigate }: { open: boolean; onClose: () => void; onNavigate: (screen: "servico" | "financeiro") => void }) {
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  const run = (text: string) => {
    setQuery(text);
    setSubmitted(true);
    setConfirmed(false);
  };

  const close = () => {
    onClose();
    window.setTimeout(() => { setSubmitted(false); setConfirmed(false); setQuery(""); }, 150);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-background/70 p-0 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Comando Croquio">
      <button className="absolute inset-0 cursor-default" onClick={close} aria-label="Fechar Comando Croquio" />
      <div className="relative flex max-h-[92dvh] w-full max-w-[720px] flex-col overflow-hidden rounded-t-3xl border border-border bg-popover shadow-palette sm:rounded-3xl">
        <div className="flex items-center gap-3 border-b border-border px-5 py-4 sm:px-6">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-primary-foreground"><BrainCircuit className="h-5 w-5" /></span>
          <div className="flex-1">
            <h2 className="text-base font-semibold text-popover-foreground">Comando Croquio</h2>
            <p className="text-xs text-muted-foreground">Um único comando para toda a operação</p>
          </div>
          <StatusPill tone="info">Prévia</StatusPill>
          <button onClick={close} className="grid h-9 w-9 place-items-center rounded-lg text-muted-foreground hover:bg-surface-3 hover:text-foreground" aria-label="Fechar"><X className="h-5 w-5" /></button>
        </div>

        <div className="overflow-y-auto p-5 sm:p-6">
          {!submitted ? (
            <>
              <div className="mb-6">
                <p className="text-xl font-semibold tracking-[-0.025em] text-foreground">O que precisa ser resolvido?</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">Escreva em linguagem natural. O HBS identifica a área, reúne o contexto e apresenta a próxima ação.</p>
              </div>
              <form onSubmit={(event) => { event.preventDefault(); if (query.trim()) run(query); }}>
                <label htmlFor="hbs-command" className="sr-only">Escreva um comando</label>
                <textarea id="hbs-command" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ex.: Prepare as cobranças vencidas desta semana…" className="min-h-[112px] w-full resize-none rounded-2xl border border-input bg-background p-4 text-sm leading-6 text-foreground outline-none placeholder:text-muted-foreground-2 focus:border-accent focus:ring-2 focus:ring-ring/20" autoFocus />
                <div className="mt-3 flex justify-end"><Button type="submit" icon={Sparkles}>Interpretar comando</Button></div>
              </form>
              <div className="mt-6">
                <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Experimente um exemplo</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {suggestions.map((suggestion) => <button key={suggestion} onClick={() => run(suggestion)} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left text-xs font-medium text-card-foreground hover:border-accent/40 hover:bg-accent-soft">{suggestion}<ArrowRight className="h-3.5 w-3.5 flex-none text-accent" /></button>)}
                </div>
              </div>
            </>
          ) : (
            <div>
              <div className="rounded-2xl bg-surface-3 p-4 text-sm leading-6 text-foreground">“{query}”</div>
              <div className="my-5 flex items-center gap-2 text-xs font-medium text-success"><Check className="h-4 w-4" /> Contexto identificado automaticamente</div>
              <div className="rounded-2xl border border-border bg-card p-5">
                <div className="flex items-start gap-3">
                  <span className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-accent-soft text-accent"><FileText className="h-4 w-4" /></span>
                  <div>
                    <p className="text-sm font-semibold text-card-foreground">Encontrei 2 pendências que precisam de ação</p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">O Comando Croquio consultaria Clientes, Serviços e Financeiro sem pedir que você escolha um módulo.</p>
                  </div>
                </div>
                <div className="mt-5 space-y-3">
                  <div className="flex flex-col justify-between gap-2 rounded-xl bg-surface-2 p-4 sm:flex-row sm:items-center">
                    <div><p className="text-sm font-medium text-foreground">Regularização do Ed. Horizonte</p><p className="mt-1 text-xs text-muted-foreground">Protocolo atrasado · responsável: Jadson</p></div>
                    <StatusPill tone="danger">1 dia de atraso</StatusPill>
                  </div>
                  <div className="flex flex-col justify-between gap-2 rounded-xl bg-surface-2 p-4 sm:flex-row sm:items-center">
                    <div><p className="text-sm font-medium text-foreground">Condomínio Vista Parque</p><p className="mt-1 text-xs text-muted-foreground">2ª parcela · R$ 4.800,00</p></div>
                    <StatusPill tone="danger">5 dias de atraso</StatusPill>
                  </div>
                </div>
              </div>
              <div className="mt-4 flex items-start gap-3 rounded-xl border border-accent/20 bg-accent-soft p-4">
                <ShieldCheck className="mt-0.5 h-4 w-4 flex-none text-accent" />
                <p className="text-xs leading-5 text-muted-foreground"><strong className="font-semibold text-foreground">Você mantém o controle.</strong> Nenhum registro, cobrança ou documento é salvo sem sua confirmação final.</p>
              </div>
              {confirmed && <p className="mt-4 rounded-xl bg-success-soft p-3 text-center text-xs font-semibold text-success">Ação confirmada nesta simulação. Nenhum dado real foi alterado.</p>}
              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="secondary" onClick={() => { setSubmitted(false); setConfirmed(false); }}>Refazer comando</Button>
                <Button variant="secondary" onClick={() => { onNavigate(query.toLowerCase().includes("cobran") ? "financeiro" : "servico"); close(); }}>Ver contexto</Button>
                <Button icon={Check} onClick={() => setConfirmed(true)}>Confirmar ação sugerida</Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
