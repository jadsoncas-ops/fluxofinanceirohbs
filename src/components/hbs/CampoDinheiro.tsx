import * as React from 'react';
import { Input } from '@/components/ui/input';
import { lerValor } from '@/lib/novoServico';

/** Converte o que está no estado (número, '1500.5', '1.500,50' ou '') em número, ou null se vazio. */
export function valorDoCampo(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  return lerValor(v);
}

/** Texto mostrado no campo: 'R$ 1.500,50' (ou sem o 'R$'). */
export function formatarCampoDinheiro(n: number | null, comPrefixo = true): string {
  if (n === null) return '';
  const t = n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return comPrefixo ? `R$ ${t}` : t;
}

/** Lê o que a pessoa digitou como centavos ('150050' → 1500.50). Devolve '' quando não há dígito. */
export function digitadoParaValor(texto: string): string {
  const digitos = texto.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (!digitos) return '';
  return String(Number(digitos) / 100);
}

type Props = Omit<React.ComponentProps<'input'>, 'value' | 'onChange' | 'type'> & {
  value: string | number | null | undefined;
  /** Recebe o valor como texto com ponto decimal ('1500.5') ou '' quando o campo fica vazio. */
  onChange: (valor: string) => void;
  /** Esconde o 'R$' quando a tela já mostra o símbolo ao lado. */
  semPrefixo?: boolean;
  /** Usa um <input> simples, só com o className recebido, em vez do Input padrão. */
  nativo?: boolean;
};

/**
 * Campo de dinheiro de todo o app: mostra 'R$ 1.500,00', abre o teclado numérico no celular e
 * lê a digitação como centavos (digitar 1 5 0 0 0 0 dá R$ 1.500,00), sem depender do navegador
 * para entender vírgula ou ponto.
 */
export const CampoDinheiro = React.forwardRef<HTMLInputElement, Props>(
  ({ value, onChange, semPrefixo, nativo, placeholder, ...props }, ref) => {
    const comum = {
      ref,
      type: 'text',
      inputMode: 'numeric' as const,
      autoComplete: 'off',
      value: formatarCampoDinheiro(valorDoCampo(value), !semPrefixo),
      placeholder: placeholder ?? (semPrefixo ? '0,00' : 'R$ 0,00'),
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange(digitadoParaValor(e.target.value)),
      onFocus: (e: React.FocusEvent<HTMLInputElement>) => { const el = e.currentTarget; requestAnimationFrame(() => el.setSelectionRange(el.value.length, el.value.length)); },
    };
    // `nativo`: telas que já estilizam um <input> próprio (painéis HBS) mantêm o visual delas.
    return nativo ? <input {...comum} {...props} /> : <Input {...comum} {...props} />;
  },
);
CampoDinheiro.displayName = 'CampoDinheiro';
