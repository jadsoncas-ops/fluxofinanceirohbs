import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { StatusTone } from '@/lib/statusTone';

const TONS: Record<StatusTone, string> = {
  blue: 'bg-tone-blue-bg text-tone-blue-fg',
  green: 'bg-tone-green-bg text-tone-green-fg',
  yellow: 'bg-tone-yellow-bg text-tone-yellow-fg',
  red: 'bg-tone-red-bg text-tone-red-fg',
  gray: 'bg-tone-gray-bg text-tone-gray-fg',
};

/** Chip de status do HBS v2: pílula de 24 px com bolinha de 6 px na cor do texto. O tom vem
 *  sempre de `toneDe()` / `tonePrazo()` (src/lib/statusTone.ts), nunca escolhido na tela. */
export function StatusChip({ tone, children, className }: { tone: StatusTone; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full text-[12px] font-semibold whitespace-nowrap', TONS[tone], className)}>
      <span className="w-1.5 h-1.5 rounded-full bg-current flex-none" aria-hidden />
      {children}
    </span>
  );
}
