import type { ContratoParcela, Process, Proposta, PropostaItem, PropostaParcela, Transaction } from '@/lib/types';
import { aplicarForma, type FormaPagamento } from './formasPagamento';
import { ETAPAS_PADRAO, GRUPOS, TEMPOS_PADRAO_INICIAIS } from './precificacao';

/**
 * Proposta que nasce de um trabalho já cadastrado: o cliente, o serviço e o valor combinado vêm do
 * trabalho, e o preço é o que foi fechado com o cliente (não passa pelo cálculo de horas e margem).
 */

const GRUPO_OUTROS = 'Outros serviços';
const PREFIXO_OUTRO = 'outro-';

const centavos = (v: number) => Math.round(v * 100);
const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Escopo que costuma entrar em cada serviço. A primeira regra que bate com o nome do serviço vale. */
const ESCOPO_POR_SERVICO: [RegExp, string[]][] = [
  [/instituicao|desmembramento/, ['levantamento', 'arq', 'situacao', 'calculos', 'pranchas', 'fracao-ideal', 'inst-convencao', 'nbr12721', 'protocolos', 'acompanhamento']],
  [/convencao/, ['inst-convencao', 'acompanhamento']],
  [/averbacao/, ['levantamento', 'memorial-descritivo', 'certidao-tributos', 'protocolos', 'acompanhamento']],
  [/regularizacao/, ['levantamento', 'arq', 'situacao', 'calculos', 'pranchas', 'memorial-descritivo', 'certidao-tributos', 'protocolos', 'acompanhamento']],
  [/licenca|alvara/, ['levantamento', 'arq', 'situacao', 'calculos', 'pranchas', 'memorial-descritivo', 'acompanhamento']],
  [/projeto|as built/, ['levantamento', 'arq', 'situacao', 'calculos', 'pranchas']],
];

/** Serviço desconhecido (ex.: Vistoria) entra pelo próprio nome, para o escopo não sair vazio nem inventado. */
export function escopoSugerido(servico: string): { etapas: string[]; outros: string[] } {
  const alvo = semAcento(servico);
  const regra = ESCOPO_POR_SERVICO.find(([r]) => r.test(alvo));
  return regra ? { etapas: regra[1], outros: [] } : { etapas: [], outros: servico.trim() ? [servico.trim()] : [] };
}

export function montarItens(etapas: string[], outros: string[]): PropostaItem[] {
  const padrao = ETAPAS_PADRAO.filter(e => etapas.includes(e.id)).map(e => ({
    etapaId: e.id, nome: e.nome, grupo: e.grupo,
    visitas: TEMPOS_PADRAO_INICIAIS[e.id]?.v || 0, horas: TEMPOS_PADRAO_INICIAIS[e.id]?.h || 0,
  }));
  const livres = outros.map(o => o.trim()).filter(Boolean)
    .map((nome, i) => ({ etapaId: `${PREFIXO_OUTRO}${i + 1}`, nome, grupo: GRUPO_OUTROS, visitas: 0, horas: 0 }));
  return [...padrao, ...livres];
}

export function lerItens(itens: PropostaItem[]): { etapas: string[]; outros: string[] } {
  const conhecidos = new Set(ETAPAS_PADRAO.map(e => e.id));
  return {
    etapas: itens.filter(i => conhecidos.has(i.etapaId)).map(i => i.etapaId),
    outros: itens.filter(i => !conhecidos.has(i.etapaId)).map(i => i.nome),
  };
}

/** Grupos na ordem da proposta impressa; os serviços escritos à mão ficam no fim. */
export function gruposDaProposta(itens: PropostaItem[]): string[] {
  return [...GRUPOS, ...new Set(itens.map(i => i.grupo).filter(g => g === GRUPO_OUTROS))];
}

/** O que o cliente paga neste trabalho (pago ou não), por vencimento. Repasse a parceiro fica de fora. */
export function cobrancasDoTrabalho(transacoes: Transaction[], trabalhoId: string): Transaction[] {
  return transacoes
    .filter(t => t.processId === trabalhoId && !t.isRepasse && (t.tipo === 'A Receber' || t.tipo === 'Entrada'))
    .sort((a, b) => a.data.localeCompare(b.data));
}

const nomeParcela = (i: number, total: number) => (total === 1 ? 'Pagamento único' : `Parcela ${i + 1} de ${total}`);

/** Condições de pagamento que a proposta já traz: as cobranças lançadas, se fecham com o valor; senão, a forma de pagamento padrão da empresa. */
export function parcelasIniciais(cobrancas: Transaction[], valor: number, hoje: string, forma: FormaPagamento): PropostaParcela[] {
  const soma = cobrancas.reduce((s, t) => s + centavos(t.valor), 0);
  if (cobrancas.length > 0 && soma === centavos(valor)) {
    return cobrancas.map((t, i) => ({ descricao: nomeParcela(i, cobrancas.length), valor: t.valor, vencimento: t.data }));
  }
  return aplicarForma(forma, valor, hoje);
}

/** A cobrança de cada parcela, ou `null` se não forem as mesmas. Parcela com data casa por valor e vencimento;
 *  a que vence numa etapa tem só previsão, então casa pelo valor (a de vencimento mais próximo primeiro). */
function casarCobrancas(parcelas: PropostaParcela[], cobrancas: Transaction[]): Transaction[] | null {
  if (parcelas.length !== cobrancas.length) return null;
  const livres = [...cobrancas].sort((a, b) => a.data.localeCompare(b.data));
  const par = new Map<PropostaParcela, Transaction>();
  for (const p of [...parcelas.filter(x => !x.marco), ...parcelas.filter(x => x.marco)]) {
    const i = livres.findIndex(t => centavos(t.valor) === centavos(p.valor) && (p.marco || t.data === (p.vencimento || '')));
    if (i < 0) return null;
    par.set(p, livres.splice(i, 1)[0]);
  }
  return parcelas.map(p => par.get(p)!);
}

/** As cobranças lançadas são exatamente as parcelas combinadas? */
export function cobrancasBatem(parcelas: PropostaParcela[], cobrancas: Transaction[]): boolean {
  return casarCobrancas(parcelas, cobrancas) !== null;
}

/** Parcelas do contrato: as que o cliente aprovou, ligadas às cobranças que já existem quando são as mesmas. */
export function parcelasParaContrato(parcelas: PropostaParcela[], cobrancas: Transaction[], novoId: () => string): ContratoParcela[] {
  const pares = casarCobrancas(parcelas, cobrancas);
  return parcelas.map((p, i) => ({
    id: novoId(), descricao: p.descricao, valor: p.valor, vencimento: pares ? pares[i].data : p.vencimento,
    ...(p.marco ? { marco: true } : {}), ...(pares ? { transactionId: pares[i].id } : {}),
  }));
}

/** A proposta em andamento deste trabalho (a mais recente que não foi perdida). */
export function propostaDoTrabalho(propostas: Proposta[], trabalho: Pick<Process, 'id'>): Proposta | null {
  return propostas
    .filter(p => p.trabalhoId === trabalho.id && p.status !== 'Perdida')
    .sort((a, b) => b.createdAt - a.createdAt)[0] || null;
}
