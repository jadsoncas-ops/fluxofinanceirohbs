import { useMemo, useState } from 'react';
import { getTransactions } from '@/lib/storage';
import { categoriasPara, chaveCategoria, nomeCategoria } from '@/lib/financeiro/categorias';
import type { TransactionType } from '@/lib/types';
import { cn } from '@/lib/utils';

const OUTRA = '__outra__';

/**
 * Categoria de um lançamento: lista da empresa (serviços, as criadas e as já usadas) e, no fim,
 * "Outra…", que abre um campo para escrever. O que for escrito fica no lançamento e passa a
 * aparecer na lista das próximas vezes.
 */
export function CampoCategoria({ tipo, value, onChange, className, id }: {
  tipo: TransactionType;
  value: string;
  onChange: (v: string) => void;
  className?: string;
  id?: string;
}) {
  const lista = useMemo(() => categoriasPara(tipo, getTransactions()), [tipo]);
  // O valor atual fica como foi gravado (lançamento antigo pode ter ícone no nome); se não estiver na
  // lista (ex.: categoria oculta), entra como opção.
  const mesma = (c: string) => chaveCategoria(c) === chaveCategoria(value);
  const opcoes = !value ? lista : lista.some(mesma) ? lista.map(c => (mesma(c) ? value : c)) : [value, ...lista];
  const [escrevendo, setEscrevendo] = useState(false);
  const [texto, setTexto] = useState('');

  if (escrevendo) {
    const confirmar = () => {
      const t = nomeCategoria(texto);
      if (t) onChange(t);
      setEscrevendo(false);
      setTexto('');
    };
    return (
      <div className="flex gap-2 min-w-0">
        <input
          id={id}
          autoFocus
          className={cn(className, 'flex-1 min-w-0')}
          value={texto}
          onChange={e => setTexto(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); confirmar(); } if (e.key === 'Escape') { e.preventDefault(); setEscrevendo(false); } }}
          placeholder="Ex.: Laudo de vizinhança"
          aria-label="Nova categoria"
        />
        <button type="button" onClick={confirmar} className="h-10 px-3 rounded-lg bg-primary text-primary-foreground text-[13px] font-semibold flex-none">Usar</button>
        <button type="button" onClick={() => setEscrevendo(false)} className="h-10 px-3 rounded-lg border border-border text-[13px] flex-none">Voltar</button>
      </div>
    );
  }

  return (
    <select
      id={id}
      className={cn(className, 'w-full min-w-0')}
      value={value}
      onChange={e => { if (e.target.value === OUTRA) setEscrevendo(true); else onChange(e.target.value); }}
    >
      {!value && <option value="">Selecione</option>}
      {opcoes.map(c => <option key={c} value={c}>{nomeCategoria(c)}</option>)}
      <option value={OUTRA}>Outra… (escrever)</option>
    </select>
  );
}
