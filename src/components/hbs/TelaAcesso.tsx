import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import hbsLogo from '@/assets/hbs-logo.png';

const PONTOS = [
  { titulo: 'O trabalho no centro', texto: 'Etapas, checklist e próximo passo de cada serviço' },
  { titulo: 'Documentos com a sua marca', texto: 'Preenchidos com os dados que você já cadastrou' },
  { titulo: 'Cobrança que acompanha o serviço', texto: 'Parcelas do contrato viram cobranças com lembrete' },
];

/** Moldura das telas Entrar e Criar conta (molde docs/design/Entrar.dc.html): painel azul-marinho
 *  à esquerda, formulário à direita. */
export function TelaAcesso({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-0 overflow-y-auto bg-white">
      <div className="min-h-full flex flex-wrap">
        <section className="flex-[1_1_520px] bg-navy text-white px-8 py-10 md:px-16 md:py-14 flex flex-col justify-between gap-12">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-[11px] bg-white grid place-items-center p-1.5"><img src={hbsLogo} alt="" className="w-full h-auto" /></span>
            <div className="flex flex-col"><span className="font-bold text-[18px]">HBS Engineering</span><span className="text-[13px] text-[#9AA8BC]">Portal de Gestão</span></div>
          </div>
          <div className="flex flex-col gap-7 max-w-[520px]">
            <h1 className="text-[34px] md:text-[44px] leading-[1.1] font-extrabold -tracking-[.02em]">A operação da sua empresa de engenharia, em um só lugar.</h1>
            <p className="text-[17px] leading-relaxed text-[#C7D0DD]">Trabalhos, documentos e cobranças ligados entre si. Você abre o sistema e já sabe o que fazer.</p>
            <div className="flex flex-col gap-[18px]">
              {PONTOS.map(p => (
                <div key={p.titulo} className="flex gap-3.5 items-start">
                  <span className="w-9 h-9 flex-none rounded-[10px] bg-[#17263D] text-[#8FB4E8] grid place-items-center"><Check className="w-[18px] h-[18px]" strokeWidth={2.5} /></span>
                  <div className="flex flex-col gap-0.5"><span className="font-semibold">{p.titulo}</span><span className="text-[14px] text-[#9AA8BC]">{p.texto}</span></div>
                </div>
              ))}
            </div>
          </div>
          <span className="text-[13px] text-[#9AA8BC]">Feito para engenharia, laudos e regularização.</span>
        </section>
        <section className="flex-[1_1_440px] flex items-center justify-center px-8 py-14">
          <div className="w-full max-w-[400px] flex flex-col gap-6">{children}</div>
        </section>
      </div>
    </div>
  );
}

export const CAMPO_ACESSO = 'flex flex-col gap-1.5 text-[14px] font-semibold text-[#33404F]';
