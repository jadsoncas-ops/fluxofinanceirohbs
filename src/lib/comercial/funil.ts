import { Proposta, Contrato } from '@/lib/types';

export interface FunilStage {
  n: string;
  nome: string;
  qtd: number;
  valor: number;
}

export interface FunilComercial {
  stages: FunilStage[];
  maxQtd: number;
}

/** Funil comercial — extraído de ComercialPage.tsx (Fase 2, HBS 2.0) pra ser reaproveitado também
 *  no card "Funil Comercial" do Dashboard, sem duplicar a consulta/soma em dois lugares. Mesmos 5
 *  estágios de sempre: não existe conceito de "lead" antes da Proposta no modelo de dados, então o
 *  funil começa nela — nenhum estágio novo foi inventado. */
export function computeFunilComercial(propostas: Proposta[], contratos: Contrato[]) {
  const now = new Date();

  const oportunidades = propostas;
  const orcamentos = propostas.filter(p => p.status === 'Rascunho');
  const enviadas = propostas.filter(p => p.status === 'Enviada');
  const emAprovacao = propostas.filter(p => p.status === 'Em aprovação');
  const contratosNoMes = contratos.filter(c => {
    const d = new Date(c.createdAt);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });

  const sum = (list: Proposta[]) => list.reduce((s, p) => s + p.resultado.precoVenda, 0);
  const stages: FunilStage[] = [
    { n: '01', nome: 'Oportunidades', qtd: oportunidades.length, valor: sum(oportunidades) },
    { n: '02', nome: 'Orçamentos', qtd: orcamentos.length, valor: sum(orcamentos) },
    { n: '03', nome: 'Propostas enviadas', qtd: enviadas.length, valor: sum(enviadas) },
    { n: '04', nome: 'Em aprovação', qtd: emAprovacao.length, valor: sum(emAprovacao) },
    { n: '05', nome: 'Contratos no mês', qtd: contratosNoMes.length, valor: contratosNoMes.reduce((s, c) => s + c.valor, 0) },
  ];
  const maxQtd = Math.max(1, ...stages.map(s => s.qtd));
  const funil: FunilComercial = { stages, maxQtd };

  const propostasAbertas = propostas.filter(p => p.status === 'Enviada' || p.status === 'Em aprovação' || p.status === 'Rascunho');
  const totalAberto = propostasAbertas.reduce((s, p) => s + p.resultado.precoVenda, 0);

  const decididas = propostas.filter(p => p.status === 'Aprovada' || p.status === 'Perdida');
  const aprovadas = propostas.filter(p => p.status === 'Aprovada');
  const conversao = decididas.length > 0 ? Math.round((aprovadas.length / decididas.length) * 100) : null;

  return { funil, propostasAbertas, totalAberto, conversao };
}
