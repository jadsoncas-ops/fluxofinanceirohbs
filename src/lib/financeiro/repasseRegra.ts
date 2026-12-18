import type { Partner, Process, RegraRepasse, Transaction } from '@/lib/types';

/**
 * Repasse como regra do trabalho.
 *
 * O trabalho guarda "Fulano recebe 10% de cada parcela" ou "R$ 500 no total". A partir disso,
 * cada parcela ainda a receber ganha a sua conta a pagar ao parceiro, presa a ela (parentId).
 * Quando o cliente paga a parcela, o recebimento já mostra o repasse dela para pagar junto.
 *
 * Só mexe em repasses pendentes de parcelas pendentes. O que já foi pago, ou ficou preso a uma
 * parcela já recebida, não muda: no modo "valor", isso é descontado do total antes de dividir.
 */

export interface PlanoRepasses {
  criar: Transaction[];
  atualizar: Transaction[];
  remover: string[];
}

const centavos = (n: number) => Math.round(n * 100) / 100;

export const ehParcelaDoTrabalho = (t: Transaction, trabalhoId: string) =>
  t.processId === trabalhoId && !t.isRepasse && (t.tipo === 'A Receber' || t.tipo === 'Entrada');

const parcelaPendente = (t: Transaction) => t.tipo === 'A Receber' && t.status !== 'Concluído';

/** Quanto o parceiro recebe em cada parcela pendente, pela regra. */
export function valoresDaRegra(regra: RegraRepasse, pendentes: Transaction[], jaFixado: number): Map<string, number> {
  const r = new Map<string, number>();
  if (regra.modo === 'percentual') {
    for (const p of pendentes) r.set(p.id, centavos((p.valor * regra.valor) / 100));
    return r;
  }
  const restante = centavos(Math.max(0, regra.valor - jaFixado));
  const soma = pendentes.reduce((s, p) => s + p.valor, 0);
  if (soma <= 0) return r;
  let distribuido = 0;
  pendentes.forEach((p, i) => {
    const v = i === pendentes.length - 1 ? centavos(restante - distribuido) : centavos((restante * p.valor) / soma);
    distribuido = centavos(distribuido + v);
    r.set(p.id, v);
  });
  return r;
}

/** Total que a regra dá ao parceiro no trabalho, contando o que já foi pago ou fixado. */
export function totalDaRegra(regra: RegraRepasse, trabalho: Process, transacoes: Transaction[]): number {
  if (regra.modo === 'valor') return regra.valor;
  // Recebido parcialmente: a parcela paga guarda o que entrou e o "(Restante)" guarda o que falta,
  // então a soma das parcelas continua sendo o total combinado.
  const base = transacoes.filter(t => ehParcelaDoTrabalho(t, trabalho.id)).reduce((s, p) => s + p.valor, 0);
  return centavos((base * regra.valor) / 100);
}

export function planejarRepasses(
  trabalho: Process,
  transacoes: Transaction[],
  parceiros: Partner[],
  novoId: () => string = () => crypto.randomUUID(),
): PlanoRepasses {
  const plano: PlanoRepasses = { criar: [], atualizar: [], remover: [] };
  const regras = trabalho.repasses ?? [];
  const parcelas = transacoes.filter(t => ehParcelaDoTrabalho(t, trabalho.id));
  const pendentes = parcelas.filter(parcelaPendente).sort((a, b) => a.data.localeCompare(b.data));
  const idsPendentes = new Set(pendentes.map(p => p.id));
  const idsParcelas = new Set(parcelas.map(p => p.id));

  // Repasses que a regra controla: pendentes e presos a uma parcela pendente deste trabalho.
  const controlados = transacoes.filter(t => t.isRepasse && t.status !== 'Concluído' && t.parentId && idsPendentes.has(t.parentId));

  const partnerIdsComRegra = new Set(regras.map(r => r.partnerId));
  // Regra apagada: some o repasse pendente que ela tinha criado.
  for (const t of controlados) if (t.partnerId && !partnerIdsComRegra.has(t.partnerId)) plano.remover.push(t.id);

  for (const regra of regras) {
    const parceiro = parceiros.find(p => p.id === regra.partnerId);
    const nome = parceiro?.nome ?? 'Parceiro';
    // Já fixado: repasses deste parceiro no trabalho fora do controle da regra (pagos, presos a parcela recebida ou avulsos).
    const fixados = transacoes.filter(t =>
      t.isRepasse && t.partnerId === regra.partnerId &&
      (t.processId === trabalho.id || (t.parentId && idsParcelas.has(t.parentId))) &&
      !controlados.some(c => c.id === t.id));
    const jaFixado = fixados.reduce((s, t) => s + t.valor, 0);
    const valores = valoresDaRegra(regra, pendentes, jaFixado);

    for (const parcela of pendentes) {
      const desejado = valores.get(parcela.id) ?? 0;
      const existentes = controlados.filter(t => t.parentId === parcela.id && t.partnerId === regra.partnerId);
      const [primeiro, ...sobra] = existentes;
      plano.remover.push(...sobra.map(t => t.id));
      if (desejado <= 0) { if (primeiro) plano.remover.push(primeiro.id); continue; }
      const descricao = `Repasse — ${nome} — ${parcela.descricao.replace(/\s*\(Restante\)\s*$/i, '')}`;
      if (!primeiro) {
        plano.criar.push({
          id: novoId(), data: parcela.data, tipo: 'A Pagar', categoria: 'Comissão', descricao,
          valor: desejado, status: 'Pendente', isRepasse: true, partnerId: regra.partnerId,
          parentId: parcela.id, clienteId: parcela.clienteId ?? trabalho.clienteId, processId: trabalho.id,
        });
      } else if (primeiro.valor !== desejado || primeiro.data !== parcela.data || primeiro.processId !== trabalho.id) {
        plano.atualizar.push({ ...primeiro, valor: desejado, data: parcela.data, processId: trabalho.id, clienteId: primeiro.clienteId ?? parcela.clienteId ?? trabalho.clienteId });
      }
    }
  }
  return plano;
}

/** Frase curta da regra: "10% de cada parcela" ou "R$ 500,00 no total". */
export function descreverRegra(regra: Pick<RegraRepasse, 'modo' | 'valor'>): string {
  if (regra.modo === 'percentual') return `${regra.valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}% de cada parcela`;
  return `${regra.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} no total`;
}

export interface RepasseAvulso {
  partnerId: string;
  /** Tudo o que foi lançado para o parceiro neste trabalho (pago ou não). */
  total: number;
  pago: number;
  quantidade: number;
}

/** Repasses lançados à mão (antes da regra) de parceiros que ainda não têm regra no trabalho. */
export function repassesSemRegra(trabalho: Process, transacoes: Transaction[]): RepasseAvulso[] {
  const comRegra = new Set((trabalho.repasses ?? []).map(r => r.partnerId));
  const idsParcelas = new Set(transacoes.filter(t => ehParcelaDoTrabalho(t, trabalho.id)).map(t => t.id));
  const grupos = new Map<string, RepasseAvulso>();
  for (const t of transacoes) {
    if (!t.isRepasse || !t.partnerId || comRegra.has(t.partnerId)) continue;
    if (t.processId !== trabalho.id && !(t.parentId && idsParcelas.has(t.parentId))) continue;
    const g = grupos.get(t.partnerId) ?? { partnerId: t.partnerId, total: 0, pago: 0, quantidade: 0 };
    g.total = centavos(g.total + t.valor);
    if (t.status === 'Concluído') g.pago = centavos(g.pago + t.valor);
    g.quantidade += 1;
    grupos.set(t.partnerId, g);
  }
  return Array.from(grupos.values());
}

/**
 * Transforma os repasses lançados à mão em regra do trabalho: "R$ (o total lançado) no total" por
 * parceiro. O que já foi pago fica, e o que está preso a uma parcela também (a regra ajusta os das
 * parcelas a receber). O que falta pagar e foi lançado solto, sem parcela, é apagado, e a regra recria esse mesmo valor dividido pelas parcelas a receber, para pagar junto com
 * cada uma. O total do parceiro não muda. Sem parcela a receber, nada é apagado (não haveria onde
 * prender) e a regra só registra o combinado.
 */
export function converterAvulsosEmRegra(trabalho: Process, transacoes: Transaction[], novoId: () => string = () => crypto.randomUUID()): { regras: RegraRepasse[]; remover: string[] } {
  const avulsos = repassesSemRegra(trabalho, transacoes);
  const parcelas = transacoes.filter(t => ehParcelaDoTrabalho(t, trabalho.id));
  const idsPendentes = new Set(parcelas.filter(parcelaPendente).map(p => p.id));
  const idsParcelas = new Set(parcelas.map(p => p.id));
  const parceiros = new Set(avulsos.map(a => a.partnerId));
  const remover = idsPendentes.size === 0 ? [] : transacoes.filter(t =>
    t.isRepasse && t.partnerId && parceiros.has(t.partnerId) && t.status !== 'Concluído' &&
    t.processId === trabalho.id && !(t.parentId && idsParcelas.has(t.parentId)),
  ).map(t => t.id);
  const regras: RegraRepasse[] = avulsos.map(a => ({ id: novoId(), partnerId: a.partnerId, modo: 'valor', valor: a.total }));
  return { regras: [...(trabalho.repasses ?? []), ...regras], remover };
}
