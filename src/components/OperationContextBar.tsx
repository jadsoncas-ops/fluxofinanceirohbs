import { ArrowRight, CheckCircle2 } from 'lucide-react';

interface Props {
  eyebrow: string;
  title: string;
  description: string;
  next: string;
  onNext?: () => void;
}

export function OperationContextBar({ eyebrow, title, description, next, onNext }: Props) {
  return (
    <section className="rounded-2xl border border-border bg-card px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <span className="w-8 h-8 rounded-xl bg-success-soft text-success grid place-items-center flex-none"><CheckCircle2 className="w-4 h-4" /></span>
        <div className="min-w-0"><div className="text-[12px] uppercase tracking-[.12em] text-accent font-semibold">{eyebrow}</div><div className="text-[13px] font-semibold truncate mt-0.5">{title}</div><div className="text-[12.5px] text-mute-2 truncate mt-0.5">{description}</div></div>
      </div>
      <button onClick={onNext} disabled={!onNext} className="h-8 px-3 rounded-lg bg-surface-2 border border-border text-[12.5px] font-semibold flex items-center gap-1.5 hover:border-accent/50 transition-colors disabled:cursor-default"><span>{next}</span>{onNext && <ArrowRight className="w-3.5 h-3.5" />}</button>
    </section>
  );
}
