import { supabase } from '@/integrations/supabase/client';

/** Modo demonstração: um escritório fictício carregado só no navegador, para mostrar o sistema
 *  sem expor clientes reais. Entra-se por /demo; vale só para a aba (sessionStorage) e nada do
 *  que se faz nele chega ao banco: o cliente do Supabase fica travado antes de o app começar. */
export const CHAVE_DEMO = 'croquio:demonstracao';

export function emDemonstracao(): boolean {
  try { return sessionStorage.getItem(CHAVE_DEMO) === '1'; } catch { return false; }
}

/** Chamado no início de main.tsx: /demo liga o modo e mostra o Início. */
export function ligarDemonstracaoSePedida(): boolean {
  if (window.location.pathname === '/demo') {
    try { sessionStorage.setItem(CHAVE_DEMO, '1'); } catch { /* sem sessionStorage: segue normal */ }
    window.history.replaceState(null, '', '/');
  }
  return emDemonstracao();
}

export function sairDaDemonstracao() {
  try { sessionStorage.removeItem(CHAVE_DEMO); } catch { /* nada */ }
  window.location.replace('/login');
}

const ERRO_DEMO = { message: 'Na demonstração isto fica desligado.' };

/** Resposta que aceita qualquer encadeamento (.select().eq().order()…) e, aguardada, não faz nada. */
function consultaVazia(resultado: unknown): unknown {
  const alvo = function () { /* proxy */ };
  const p: unknown = new Proxy(alvo, {
    get(_t, prop) {
      if (prop === 'then') return (ok?: (v: unknown) => unknown, falha?: (e: unknown) => unknown) => Promise.resolve(resultado).then(ok, falha);
      if (prop === 'catch' || prop === 'finally') return (fn?: () => unknown) => Promise.resolve(resultado)[prop as 'finally'](fn);
      return () => p;
    },
    apply() { return p; },
  });
  return p;
}

/** Troca, no próprio cliente do Supabase, tudo o que lê ou grava dados por respostas vazias:
 *  tabelas, funções do banco, tempo real, arquivos e IA. A sessão de quem estiver logado na
 *  máquina continua intacta, mas nenhuma chamada sai do navegador. */
export function travarBancoNaDemonstracao() {
  const vazio = { data: null, error: null, count: 0, status: 200, statusText: 'demo' };
  const travar = (nome: string, valor: unknown) => Object.defineProperty(supabase, nome, { value: valor, configurable: true, writable: true });
  travar('from', () => consultaVazia(vazio));
  travar('schema', () => ({ from: () => consultaVazia(vazio), rpc: () => consultaVazia(vazio) }));
  travar('rpc', () => consultaVazia(vazio));
  travar('channel', () => consultaVazia(vazio));
  travar('removeChannel', async () => 'ok');
  travar('removeAllChannels', async () => []);
  travar('functions', { invoke: async () => ({ data: null, error: ERRO_DEMO }) });
  travar('storage', { from: () => consultaVazia({ data: null, error: ERRO_DEMO }) });
}
