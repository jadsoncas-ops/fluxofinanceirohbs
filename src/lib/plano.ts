/**
 * Planos da assinatura (fase H). A empresa paga por Pix na conta de quem opera a plataforma, que
 * registra o pagamento no painel da plataforma. Atraso não apaga nada: depois da tolerância a
 * empresa fica somente leitura. A regra de verdade está no banco (hbs_empresa_pode_gravar); aqui
 * é só para mostrar a situação e avisar antes.
 */
export type Plano = 'teste' | 'essencial' | 'escritorio' | 'empresa' | 'cortesia';

export const PLANOS: { id: Plano; nome: string; para: string; inclui: string }[] = [
  { id: 'essencial', nome: 'Essencial', para: 'Profissional autônomo', inclui: '1 usuário; clientes, trabalhos, documentos e cobrança com Pix' },
  { id: 'escritorio', nome: 'Escritório', para: '2 a 5 pessoas', inclui: 'Até 5 usuários; conciliação do extrato; modelos de documento' },
  { id: 'empresa', nome: 'Empresa', para: 'Mais de 5 pessoas', inclui: 'Usuários ilimitados; relatórios; suporte prioritário' },
];

export const NOME_DO_PLANO: Record<Plano, string> = {
  teste: 'Teste grátis', essencial: 'Essencial', escritorio: 'Escritório', empresa: 'Empresa', cortesia: 'Cortesia',
};

/** Dias de tolerância depois do vencimento (igual à função do banco). */
export const TOLERANCIA_DIAS = 7;

export interface DadosPlano { plano?: Plano | string | null; teste_ate?: string | null; pago_ate?: string | null }

export type EstadoPlano = 'cortesia' | 'teste' | 'em_dia' | 'tolerancia' | 'somente_leitura';

export interface SituacaoPlano {
  estado: EstadoPlano;
  /** Até quando grava sem aviso (fim do teste ou "pago até"). */
  ate?: string;
  /** Dias até `ate` (negativo = já passou). */
  dias?: number;
  /** Último dia em que ainda grava (ate + tolerância). */
  bloqueiaEm?: string;
  /** Mostrar aviso no topo do sistema. */
  avisar: boolean;
}

const dia = (iso: string) => Date.parse(`${iso}T12:00:00`);
const somarDias = (iso: string, n: number) => new Date(dia(iso) + n * 86_400_000).toISOString().slice(0, 10);

export function situacaoDoPlano(e: DadosPlano, hoje: string): SituacaoPlano {
  if (!e.plano || e.plano === 'cortesia') return { estado: 'cortesia', avisar: false };
  const ate = [e.teste_ate, e.pago_ate].filter((v): v is string => !!v).sort().pop();
  if (!ate) return { estado: 'somente_leitura', avisar: true };
  const dias = Math.round((dia(ate) - dia(hoje)) / 86_400_000);
  const bloqueiaEm = somarDias(ate, TOLERANCIA_DIAS);
  const pago = !!e.pago_ate && e.pago_ate >= (e.teste_ate ?? '');
  if (dias >= 0) return { estado: pago ? 'em_dia' : 'teste', ate, dias, bloqueiaEm, avisar: dias <= 7 };
  if (dias >= -TOLERANCIA_DIAS && pago) return { estado: 'tolerancia', ate, dias, bloqueiaEm, avisar: true };
  return { estado: 'somente_leitura', ate, dias, bloqueiaEm, avisar: true };
}

export function textoDaSituacao(s: SituacaoPlano): string {
  const d = (iso?: string) => (iso ? iso.split('-').reverse().join('/') : '');
  switch (s.estado) {
    case 'cortesia': return 'Plano cortesia, sem vencimento.';
    case 'teste': return s.dias === 0 ? 'O teste grátis termina hoje.' : `Teste grátis até ${d(s.ate)} (${s.dias} ${s.dias === 1 ? 'dia' : 'dias'}).`;
    case 'em_dia': return s.dias! <= 7 ? `A assinatura vence em ${d(s.ate)}.` : `Assinatura em dia até ${d(s.ate)}.`;
    case 'tolerancia': return `A assinatura venceu em ${d(s.ate)}. Regularize até ${d(s.bloqueiaEm)} para não ficar somente leitura.`;
    case 'somente_leitura': return 'Sistema em somente leitura: seus dados estão seguros e você pode ver e exportar tudo. Regularize a assinatura para voltar a editar.';
  }
}
