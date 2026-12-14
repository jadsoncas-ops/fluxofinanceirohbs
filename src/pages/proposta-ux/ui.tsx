import type { ReactNode } from "react";
import { ArrowRight, ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-2xl border border-border bg-card shadow-soft", className)}>
      {children}
    </section>
  );
}

export function PanelHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
      <div>
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-card-foreground">{title}</h2>
        {description && <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeading({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        {eyebrow && <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">{eyebrow}</p>}
        <h1 className="text-[26px] font-semibold tracking-[-0.035em] text-foreground sm:text-[30px]">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Button({
  children,
  icon: Icon,
  variant = "primary",
  onClick,
  className,
  type = "button",
}: {
  children: ReactNode;
  icon?: LucideIcon;
  variant?: "primary" | "secondary" | "ghost";
  onClick?: () => void;
  className?: string;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      className={cn(
        "inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        variant === "primary" && "bg-primary text-primary-foreground hover:bg-primary-hover",
        variant === "secondary" && "border border-border bg-card text-foreground hover:border-border-hover hover:bg-surface-3",
        variant === "ghost" && "text-muted-foreground hover:bg-surface-3 hover:text-foreground",
        className,
      )}
    >
      {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function TextLink({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:text-accent-hover">
      {children}<ArrowRight className="h-3.5 w-3.5" />
    </button>
  );
}

export function StatusPill({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "success" | "warning" | "danger" | "info" }) {
  return (
    <span className={cn(
      "inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold",
      tone === "neutral" && "border-border bg-surface-3 text-muted-foreground",
      tone === "success" && "border-success/20 bg-success-soft text-success",
      tone === "warning" && "border-warning-border bg-warning-soft text-warning",
      tone === "danger" && "border-destructive/20 bg-destructive-soft text-destructive",
      tone === "info" && "border-accent/20 bg-accent-soft text-accent",
    )}>{children}</span>
  );
}

export function Metric({ label, value, note, icon: Icon, tone = "default" }: { label: string; value: string; note: string; icon: LucideIcon; tone?: "default" | "danger" | "success" }) {
  return (
    <Panel className="p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <span className={cn("grid h-8 w-8 place-items-center rounded-lg bg-surface-3 text-muted-foreground", tone === "danger" && "bg-destructive-soft text-destructive", tone === "success" && "bg-success-soft text-success")}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 font-mono-hbs text-[25px] font-semibold tracking-[-0.035em] text-card-foreground">{value}</p>
      <p className={cn("mt-1.5 text-[11px] text-muted-foreground", tone === "danger" && "text-destructive", tone === "success" && "text-success")}>{note}</p>
    </Panel>
  );
}

export function Breadcrumb({ items }: { items: { label: string; onClick?: () => void }[] }) {
  return (
    <nav aria-label="Navegação estrutural" className="mb-5 flex items-center gap-1.5 text-xs text-muted-foreground">
      {items.map((item, index) => (
        <span key={item.label} className="flex items-center gap-1.5">
          {index > 0 && <ChevronRight className="h-3 w-3 text-muted-foreground-2" />}
          {item.onClick ? <button onClick={item.onClick} className="hover:text-accent">{item.label}</button> : <span className="text-foreground">{item.label}</span>}
        </span>
      ))}
    </nav>
  );
}

export function EmptyPreviewNote({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-border bg-surface-2 px-4 py-3 text-xs leading-5 text-muted-foreground">{children}</p>;
}
