import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { LEGAL } from '@/lib/legal';

/** Moldura das páginas públicas de Termos e Privacidade: abrem sem login. */
export function PaginaLegal({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="fixed inset-0 overflow-y-auto bg-white text-papel-tinta">
      <article className="max-w-[760px] mx-auto px-6 py-12 flex flex-col gap-5 text-[15.5px] leading-relaxed [&_h2]:text-[19px] [&_h2]:font-bold [&_h2]:mt-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5">
        <Link to="/login" className="text-[14px] font-semibold text-blue">← Voltar</Link>
        <h1 className="text-[30px] font-extrabold -tracking-[.01em]">{titulo}</h1>
        <p className="text-[13.5px] text-muted-foreground">{LEGAL.produto} · versão de {LEGAL.versao.split('-').reverse().join('/')}</p>
        {children}
      </article>
    </div>
  );
}
