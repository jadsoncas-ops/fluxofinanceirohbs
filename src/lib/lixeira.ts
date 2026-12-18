import { toast } from 'sonner';
import { restaurarDaLixeira, type Lixeira } from '@/lib/storage';

/** Quanto tempo o aviso "Desfazer" fica na tela. */
export const TEMPO_DESFAZER_MS = 8000;
/** Quantos dias um item fica na lixeira. */
export const DIAS_NA_LIXEIRA = 30;

export type TipoLixeira =
  | 'Movimentação' | 'Cliente' | 'Trabalho' | 'Tarefa' | 'Conta' | 'Parceiro' | 'Documento'
  | 'Proposta' | 'Compromisso' | 'Avaliação' | 'Financeiro inteiro';

/**
 * Exclui pela lixeira e mostra "Excluído. Desfazer".
 * `apagar` recebe a referência da lixeira e chama as funções deleteX do storage com ela;
 * várias chamadas com a mesma referência viram um item só (ex.: trabalho + documentos dele).
 */
export function excluirComDesfazer(tipo: TipoLixeira, rotulo: string, apagar: (lixeira: Lixeira) => void, aviso?: string): void {
  const lixeira: Lixeira = { id: crypto.randomUUID(), tipo, rotulo };
  apagar(lixeira);
  const feminino = ['Movimentação', 'Tarefa', 'Conta', 'Proposta', 'Avaliação'].includes(tipo);
  toast.success(aviso ?? `${tipo} ${feminino ? 'excluída' : 'excluído'}.`, {
    description: `Fica ${DIAS_NA_LIXEIRA} dias na lixeira.`,
    duration: TEMPO_DESFAZER_MS,
    action: { label: 'Desfazer', onClick: () => { void restaurar(lixeira.id); } },
  });
}

const ouvintesRestauracao = new Set<() => void>();
/** Avisa quando algo voltou da lixeira (o AppShell redesenha a tela aberta). */
export function onRestauracao(cb: () => void): () => void {
  ouvintesRestauracao.add(cb);
  return () => { ouvintesRestauracao.delete(cb); };
}

/** Devolve um item da lixeira, com aviso de sucesso ou de erro. Retorna se deu certo. */
export async function restaurar(id: string): Promise<boolean> {
  const carregando = toast.loading('Trazendo de volta…');
  try {
    await restaurarDaLixeira(id);
    toast.success('Pronto, voltou.', { id: carregando });
    ouvintesRestauracao.forEach(cb => cb());
    return true;
  } catch (e) {
    console.error(e);
    const msg = e instanceof Error ? e.message : (e as { message?: string })?.message;
    toast.error(msg || 'Não foi possível desfazer.', { id: carregando });
    return false;
  }
}
