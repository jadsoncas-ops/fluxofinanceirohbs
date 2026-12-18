import { Loader2 } from 'lucide-react';

/** Enquanto uma tela carregada sob demanda chega. Só aparece se demorar (conexão lenta). */
export function CarregandoTela() {
  return (
    <div role="status" className="min-h-[40vh] grid place-items-center text-muted-foreground animate-in fade-in delay-300 duration-300 fill-mode-backwards">
      <span className="flex items-center gap-2 text-[14px]"><Loader2 className="w-4 h-4 animate-spin" /> Carregando…</span>
    </div>
  );
}
