import type { Client, Process, Transaction } from '@/lib/types';
import type { StatusTone } from '@/lib/statusTone';
import { dataEfetiva } from '@/lib/financials';

/** Tela principal do Financeiro no HBS v2 (molde docs/design/Financeiro.dc.html): as cobranças de
 *  clientes em quatro abas. Só lê lançamentos que já existem; nada novo no banco. */

export type AbaCobranca = 'atraso' | 'prox' | 'receber' | 'pago';

export interface LinhaCobranca {
  t: Transaction;
  cliente?: Client;
  trabalho?: Process;
  /** "Regularização de imóvel · Casa da Rua X · parcela 1 de 3" ou a descrição do lançamento. */
  detalhe: string;
  chip: { tone: StatusTone; texto: string };
  aberta: boolean;
}

export interface ResumoAba { id: AbaCobranca; total: number; quantidade: number; linhas: LinhaCobranca[] }

const DIA = 86400000;
const dias = (de: string, ate: string) => Math.round((Date.parse(ate + 'T12:00:00') - Date.parse(de + 'T12:00:00')) / DIA);
const dataCurta = (iso: string) => iso.split('-').reverse().slice(0, 2).join('/');
export const ehCobranca = (t: Transaction) => (t.tipo === 'A Receber' || t.tipo === 'Entrada') && !t.isRepasse;

export function montarCobrancas(d: { hoje: string; transacoes: Transaction[]; clientes: Client[]; trabalhos: Process[] }): Record<AbaCobranca, ResumoAba> {
  const { hoje } = d;
  const daqui7 = new Date(Date.parse(hoje + 'T12:00:00') + 7 * DIA).toISOString().slice(0, 10);
  const mes = hoje.slice(0, 7);
  const cobrancas = d.transacoes.filter(ehCobranca);

  // Número da parcela dentro do trabalho (pela data de vencimento).
  const porTrabalho = new Map<string, Transaction[]>();
  cobrancas.forEach(t => { if (t.processId) porTrabalho.set(t.processId, [...(porTrabalho.get(t.processId) || []), t]); });
  porTrabalho.forEach(lista => lista.sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id)));

  function linha(t: Transaction): LinhaCobranca {
    const trabalho = d.trabalhos.find(p => p.id === t.processId);
    const cliente = d.clientes.find(c => c.id === (t.clienteId || trabalho?.clienteId));
    const aberta = t.status !== 'Concluído';
    let detalhe = t.descricao;
    if (trabalho) {
      const lista = porTrabalho.get(trabalho.id) || [t];
      const parcela = lista.length > 1 ? `parcela ${lista.indexOf(t) + 1} de ${lista.length}` : 'parcela única';
      detalhe = [trabalho.tipoTrabalho, trabalho.objeto, parcela].filter(Boolean).join(' · ');
    }
    let chip: LinhaCobranca['chip'];
    if (!aberta) chip = { tone: 'green', texto: `Recebido ${dataCurta(dataEfetiva(t))}` };
    else if (t.data < hoje) { const n = dias(t.data, hoje); chip = { tone: 'red', texto: `Vencida há ${n} ${n === 1 ? 'dia' : 'dias'}` }; }
    else if (t.data === hoje) chip = { tone: 'yellow', texto: 'Vence hoje' };
    else if (t.data <= daqui7) chip = { tone: 'blue', texto: `Vence ${dataCurta(t.data)}` };
    else chip = { tone: 'gray', texto: `Vence ${dataCurta(t.data)}` };
    if (aberta && t.status === 'Parcial') chip = { tone: 'yellow', texto: `Parcial · ${chip.texto.toLowerCase()}` };
    return { t, cliente, trabalho, detalhe, chip, aberta };
  }

  const abertas = cobrancas.filter(t => t.status !== 'Concluído').sort((a, b) => a.data.localeCompare(b.data));
  const resumo = (id: AbaCobranca, lista: Transaction[]): ResumoAba => ({ id, total: lista.reduce((s, t) => s + t.valor, 0), quantidade: lista.length, linhas: lista.map(linha) });

  return {
    atraso: resumo('atraso', abertas.filter(t => t.data < hoje)),
    prox: resumo('prox', abertas.filter(t => t.data >= hoje && t.data <= daqui7)),
    receber: resumo('receber', abertas),
    pago: resumo('pago', cobrancas.filter(t => t.status === 'Concluído' && dataEfetiva(t).slice(0, 7) === mes).sort((a, b) => dataEfetiva(b).localeCompare(dataEfetiva(a)))),
  };
}
