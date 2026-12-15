import type { TipoDocumentoTecnico, TrabalhoEtapa } from '@/lib/types';

/**
 * HBS v2 — tipos de serviço (docs/HBS-v2-especificacao.md, seção 7): cada tipo define as etapas e
 * o checklist de cada etapa. Os padrões vivem no código; cada empresa ajusta em Configurações ›
 * Serviços, que grava por cima em `hbs_app_settings` (chave `tipos_servico`, uma por empresa).
 * O trabalho guarda o progresso pelo id da etapa e do item, então editar um serviço não apaga
 * nada do que já foi marcado; etapa removida cai na etapa do quadro correspondente.
 *
 * Itens com `auto` se marcam sozinhos a partir de dados que o sistema já tem; os demais são
 * marcados à mão na página do trabalho (guardado em `tecnico.fluxo`, campo JSON que já existe).
 */
export type RegraAuto =
  | { tipo: 'documento'; slug: TipoDocumentoTecnico }
  | { tipo: 'protocolo_prefeitura' }
  | { tipo: 'protocolo_cartorio' }
  | { tipo: 'matricula' }
  | { tipo: 'pagamento_recebido' };

export interface ItemChecklistEtapa {
  id: string;
  label: string;
  /** Padrão true. Só os obrigatórios travam o "Avançar etapa". */
  obrigatorio?: boolean;
  /** Depende do cliente (documento, assinatura, pagamento) — a ação vira "Enviar lembrete". */
  doCliente?: boolean;
  auto?: RegraAuto;
}

export interface EtapaServico {
  id: string;
  nome: string;
  /** Etapa do quadro antigo que corresponde a esta — mantém Início, Kanban e relatórios coerentes. */
  /** Ausente na Entrega: o quadro antigo só vira "Concluído" quando a Entrega termina. */
  kanban?: TrabalhoEtapa;
  checklist: ItemChecklistEtapa[];
}

export interface TipoServico {
  id: string;
  nome: string;
  etapas: EtapaServico[];
  /** Documentos sugeridos para o trabalho. Ausente = lista padrão do código (producao/checklist.ts). */
  documentos?: TipoDocumentoTecnico[];
  /** Nomes que o serviço já teve: trabalhos gravados com o nome antigo continuam achando o serviço. */
  nomesAnteriores?: string[];
  /** Escondido das listas de novo trabalho; trabalhos que já usam continuam funcionando. */
  oculto?: boolean;
  /** Criado pela empresa (não existe nos padrões do código). */
  personalizado?: boolean;
}

/** O que a empresa gravou: serviços padrão alterados (mesmo id) e serviços próprios. */
export interface ServicosDaEmpresa {
  servicos: TipoServico[];
}

const contratacao = (extra: ItemChecklistEtapa[] = []): EtapaServico => ({
  id: 'contratacao', nome: 'Contratação', kanban: 'Aguardando cliente',
  checklist: [
    { id: 'contrato', label: 'Contrato assinado', doCliente: true },
    { id: 'entrada', label: 'Entrada recebida', doCliente: true, obrigatorio: false, auto: { tipo: 'pagamento_recebido' } },
    { id: 'docs_pessoais', label: 'Documentos pessoais do proprietário', doCliente: true },
    ...extra,
  ],
});

const entrega = (itens: ItemChecklistEtapa[] = []): EtapaServico => ({
  id: 'entrega', nome: 'Entrega',
  checklist: [...itens, { id: 'entregue', label: 'Documentos entregues ao cliente' }],
});

const levantamento: EtapaServico = {
  id: 'levantamento', nome: 'Levantamento', kanban: 'Elaboração',
  checklist: [
    { id: 'visita', label: 'Visita técnica feita' },
    { id: 'fotos', label: 'Fotos e medidas do imóvel', obrigatorio: false },
  ],
};

const cartorio = (requerimento: TipoDocumentoTecnico): EtapaServico => ({
  id: 'cartorio', nome: 'Cartório', kanban: 'Tramitando cartório',
  checklist: [
    { id: 'requerimento', label: 'Requerimento pronto', auto: { tipo: 'documento', slug: requerimento } },
    { id: 'prenotacao', label: 'Protocolo / prenotação no cartório', auto: { tipo: 'protocolo_cartorio' } },
    { id: 'matricula', label: 'Matrícula atualizada emitida', auto: { tipo: 'matricula' } },
  ],
});

export const TIPOS_SERVICO_PADRAO: TipoServico[] = [
  {
    id: 'regularizacao', nome: 'Regularização de imóvel',
    etapas: [
      contratacao([{ id: 'matricula_escritura', label: 'Matrícula ou escritura do imóvel', doCliente: true }, { id: 'iptu', label: 'IPTU / inscrição imobiliária', doCliente: true }]),
      levantamento,
      { id: 'documentos', nome: 'Projeto e documentos', kanban: 'Elaboração', checklist: [
        { id: 'procuracao', label: 'Procuração', obrigatorio: false, auto: { tipo: 'documento', slug: 'procuracao' } },
        { id: 'memorial', label: 'Memorial descritivo', auto: { tipo: 'documento', slug: 'memorial' } },
        { id: 'laudo', label: 'Laudo de habitabilidade', auto: { tipo: 'documento', slug: 'laudo' } },
        { id: 'art', label: 'ART/RRT emitida' },
      ] },
      { id: 'prefeitura', nome: 'Prefeitura', kanban: 'Tramitando prefeitura', checklist: [
        { id: 'protocolo', label: 'Protocolo na prefeitura', auto: { tipo: 'protocolo_prefeitura' } },
        { id: 'taxas', label: 'Taxas pagas', doCliente: true },
        { id: 'habitese', label: 'Habite-se / alvará emitido' },
      ] },
      cartorio('requerimento_averbacao'),
      entrega(),
    ],
  },
  {
    id: 'instituicao', nome: 'Instituição de condomínio',
    etapas: [
      contratacao([{ id: 'matricula_mae', label: 'Matrícula-mãe do imóvel', doCliente: true }]),
      levantamento,
      { id: 'calculos', nome: 'Cálculos', kanban: 'Elaboração', checklist: [
        { id: 'nbr', label: 'Quadro NBR 12721', auto: { tipo: 'documento', slug: 'abnt' } },
        { id: 'fracoes', label: 'Frações ideais conferidas' },
      ] },
      { id: 'documentos', nome: 'Documentos', kanban: 'Elaboração', checklist: [
        { id: 'memorial', label: 'Memorial descritivo', auto: { tipo: 'documento', slug: 'memorial' } },
        { id: 'instituicao', label: 'Instituição de condomínio', auto: { tipo: 'documento', slug: 'instituicao' } },
        { id: 'convencao', label: 'Convenção de condomínio', auto: { tipo: 'documento', slug: 'convencao' } },
        { id: 'assinaturas', label: 'Documentos assinados pelos proprietários', doCliente: true },
      ] },
      cartorio('requerimento'),
      entrega(),
    ],
  },
  {
    id: 'convencao', nome: 'Convenção de condomínio',
    etapas: [
      contratacao(),
      { id: 'elaboracao', nome: 'Elaboração', kanban: 'Elaboração', checklist: [
        { id: 'convencao', label: 'Convenção de condomínio', auto: { tipo: 'documento', slug: 'convencao' } },
      ] },
      { id: 'aprovacao', nome: 'Aprovação dos condôminos', kanban: 'Aguardando cliente', checklist: [
        { id: 'assembleia', label: 'Aprovada em assembleia / assinada', doCliente: true },
      ] },
      cartorio('requerimento'),
      entrega(),
    ],
  },
  {
    id: 'projeto', nome: 'Projeto arquitetônico',
    etapas: [
      contratacao(),
      levantamento,
      { id: 'estudo', nome: 'Estudo preliminar', kanban: 'Elaboração', checklist: [
        { id: 'estudo_aprovado', label: 'Estudo aprovado pelo cliente', doCliente: true },
      ] },
      { id: 'projeto', nome: 'Projeto', kanban: 'Elaboração', checklist: [
        { id: 'pranchas', label: 'Pranchas finalizadas' },
        { id: 'memorial', label: 'Memorial descritivo', auto: { tipo: 'documento', slug: 'memorial' } },
        { id: 'art', label: 'ART/RRT emitida' },
      ] },
      { id: 'prefeitura', nome: 'Prefeitura', kanban: 'Tramitando prefeitura', checklist: [
        { id: 'protocolo', label: 'Protocolo na prefeitura', auto: { tipo: 'protocolo_prefeitura' } },
        { id: 'alvara', label: 'Alvará emitido' },
      ] },
      entrega(),
    ],
  },
  {
    id: 'asbuilt', nome: 'As Built',
    etapas: [
      contratacao(),
      levantamento,
      { id: 'desenho', nome: 'Desenho e laudo', kanban: 'Elaboração', checklist: [
        { id: 'pranchas', label: 'Pranchas finalizadas' },
        { id: 'memorial', label: 'Memorial descritivo', auto: { tipo: 'documento', slug: 'memorial' } },
        { id: 'laudo', label: 'Laudo de habitabilidade', obrigatorio: false, auto: { tipo: 'documento', slug: 'laudo' } },
        { id: 'art', label: 'ART/RRT emitida' },
      ] },
      entrega(),
    ],
  },
  {
    id: 'vistoria', nome: 'Vistoria',
    etapas: [
      { id: 'agendamento', nome: 'Agendamento', kanban: 'Aguardando cliente', checklist: [
        { id: 'contrato', label: 'Contratação confirmada', doCliente: true },
        { id: 'data', label: 'Data da vistoria marcada' },
      ] },
      { id: 'vistoria', nome: 'Vistoria', kanban: 'Elaboração', checklist: [
        { id: 'realizada', label: 'Vistoria realizada' },
        { id: 'fotos', label: 'Fotos registradas', obrigatorio: false },
      ] },
      { id: 'laudo', nome: 'Laudo', kanban: 'Elaboração', checklist: [
        { id: 'laudo', label: 'Laudo emitido', auto: { tipo: 'documento', slug: 'laudo' } },
        { id: 'art', label: 'ART/RRT emitida' },
      ] },
      entrega(),
    ],
  },
];

/** Para Consultoria, Serviço técnico e qualquer tipo sem modelo próprio. */
export const TIPO_GENERICO: TipoServico = {
  id: 'generico', nome: 'Serviço técnico',
  etapas: [
    contratacao(),
    { id: 'execucao', nome: 'Execução', kanban: 'Elaboração', checklist: [{ id: 'executado', label: 'Serviço executado' }] },
    entrega(),
  ],
};

function semAcento(t: string) {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Nomes que aparecem na lista de novo trabalho sem ter fluxo próprio (usam o genérico). */
export const SERVICOS_SEM_FLUXO = ['Consultoria', 'Serviço técnico'];

let daEmpresa: ServicosDaEmpresa = { servicos: [] };

/** Chamado pelo storage ao carregar ou quando outra pessoa salva. */
export function definirServicosDaEmpresa(valor: ServicosDaEmpresa | null | undefined) {
  daEmpresa = { servicos: Array.isArray(valor?.servicos) ? valor!.servicos : [] };
}

export function servicosDaEmpresa(): ServicosDaEmpresa {
  return daEmpresa;
}

/** Padrões com as alterações da empresa por cima, seguidos dos serviços próprios. Inclui ocultos. */
export function catalogoDeServicos(valor: ServicosDaEmpresa = daEmpresa): TipoServico[] {
  const porId = new Map(valor.servicos.map(s => [s.id, s]));
  const padroes = TIPOS_SERVICO_PADRAO.map(p => porId.get(p.id) ? { ...p, ...porId.get(p.id)!, personalizado: false } : p);
  const proprios = valor.servicos.filter(s => !TIPOS_SERVICO_PADRAO.some(p => p.id === s.id)).map(s => ({ ...s, personalizado: true }));
  return [...padroes, ...proprios];
}

/** Nomes para escolher num trabalho novo: serviços visíveis + os genéricos. */
export function nomesDeServicos(): string[] {
  const nomes = catalogoDeServicos().filter(s => !s.oculto).map(s => s.nome);
  return [...nomes, ...SERVICOS_SEM_FLUXO.filter(n => !nomes.some(x => semAcento(x) === semAcento(n)))];
}

/** Tipo de serviço do trabalho, pelo nome gravado em `tipo_trabalho` (atual ou antigo). */
export function tipoDoTrabalho(tipoTrabalho?: string): TipoServico {
  if (!tipoTrabalho) return TIPO_GENERICO;
  const alvo = semAcento(tipoTrabalho);
  const catalogo = catalogoDeServicos();
  return catalogo.find(t => semAcento(t.nome) === alvo)
    || catalogo.find(t => t.nomesAnteriores?.some(n => semAcento(n) === alvo))
    || TIPO_GENERICO;
}
