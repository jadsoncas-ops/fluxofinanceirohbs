export type TransactionType = 'Entrada' | 'Saída' | 'A Receber' | 'A Pagar';
export type TransactionStatus = 'Pendente' | 'Concluído' | 'Parcial';

export interface Transaction {
  id: string;
  data: string; // YYYY-MM-DD — vencimento/data prevista. Não muda quando o lançamento é concluído.
  tipo: TransactionType;
  categoria: string;
  descricao: string;
  valor: number;
  status: TransactionStatus;
  /** Data em que o dinheiro de fato entrou/saiu (YYYY-MM-DD) — só existe em lançamentos
   *  Concluído/Parcial. Diferente de `data` (vencimento): uma parcela vencida dia 1 e paga dia 25
   *  do mês anterior tem `data` = dia 1 e `dataConclusao` = dia 25. Toda leitura de "faturamento
   *  do mês"/"recebido este mês" deve usar `dataConclusao ?? data`, nunca só `data`. */
  dataConclusao?: string;
  isRepasse: boolean;
  parentId?: string; // Links repasse to parent transaction
  /** Parceiro que recebe este repasse — presente quando o repasse tem um parceiro cadastrado vinculado. */
  partnerId?: string | null;
  clienteId?: string | null; // Vinculo com o cliente
  processId?: string; // Vinculo com o processo específico (Suporte a múltiplos processos p/ mesmo cliente)
  previsaoData?: string; // Data esperada p/ o evento (YYYY-MM-DD)
  updatedAt?: number; // Flag visual de edição
  originalTotal?: number; // Memória do valor total do repasse original
  /** Conta em que o dinheiro entrou ou de onde saiu. Só vale para o que já aconteceu (Concluído) e entra no saldo calculado da conta. */
  contaId?: string;
}

export const CATEGORIAS_ENTRADA = [
  'Elaboração de Projeto',
  'Vistoria',
  'Regularização Parcial',
  'Regularização Total',
  'Administração de Obra',
];

export const CATEGORIAS_SAIDA = [
  'Impressão de projetos',
  'Pagamento de ART',
  'Despachante',
  'Comissão',
  'Custos operacionais',
  'Deslocamento/Combustível',
  'Outros',
];

export const CATEGORIAS_REPASSE = ['Impressão de projetos', 'Pagamento de ART', 'Despachante', 'Comissão', 'Custos operacionais'];

export function getCategorias(tipo: TransactionType): string[] {
  if (tipo === 'Entrada' || tipo === 'A Receber') return CATEGORIAS_ENTRADA;
  return CATEGORIAS_SAIDA;
}

export type ClientTipo = 'Pessoa física' | 'Pessoa jurídica' | 'Condomínio';
export type EstadoCivil = 'Solteiro(a)' | 'Casado(a)' | 'Divorciado(a)' | 'Viúvo(a)' | 'União Estável';
export type RegimeBens = 'Comunhão Parcial de Bens' | 'Comunhão Universal de Bens' | 'Separação Total de Bens' | 'Participação Final nos Aquestos';

/** Qualificação jurídica completa — usada na geração de documentos técnicos (Produção Técnica). Opcional: só é preciso preencher quando o cliente vai assinar um documento gerado. */
export interface QualificacaoJuridica {
  nacionalidade?: string;
  estadoCivil?: EstadoCivil;
  regimeBens?: RegimeBens;
  profissao?: string;
  rg?: string;
  filiacao?: string;
  conjuge?: {
    nome?: string;
    cpf?: string;
    nacionalidade?: string;
    profissao?: string;
    rg?: string;
    /** Se o cônjuge também assina os documentos gerados para este cliente. */
    assina?: boolean;
  } | null;
}

export interface Client {
  id: string;
  nome: string;
  tipo?: ClientTipo;
  /** CPF ou CNPJ, como o usuário digitou — sem máscara/validação nesta fase. */
  documento?: string | null;
  telefone?: {
    ddd: string | null;
    numero: string | null;
  } | null;
  endereco?: {
    rua: string | null;
    numero: string | null;
    complemento?: string | null;
    bairro: string | null;
    cidade: string | null;
    estado: string | null;
  } | null;
  descricao?: string | null;
  qualificacao?: QualificacaoJuridica;
  /** Um timestamp por vez que você marcou "já cobrei" esse cliente (WhatsApp ou manual) — histórico
   *  completo (1ª, 2ª, 3ª cobrança...), sem vínculo com parcela específica. Aparece na lista de
   *  atenção e no calendário da Agenda, no dia em que cada lembrete foi enviado. */
  lembretesCobranca?: number[];
  /** Foto do cliente, já comprimida no navegador antes de salvar (data URI) — mesmo padrão da logo
   *  da empresa e das fotos de avaliação; sem storage externo. */
  foto?: string | null;
  createdAt?: number;
}

/** Papel de uma pessoa num cliente/proposta/contrato/serviço — uma pessoa pode ter vários ao mesmo
 *  tempo (ex.: contratante E responsável financeiro); nunca presuma que todo participante é
 *  responsável financeiro ou assinante só por estar na lista. */
export type PapelParticipante =
  | 'Contratante'
  | 'Proprietário'
  | 'Coproprietário'
  | 'Representante'
  | 'Participante'
  | 'Assinante'
  | 'Responsável financeiro';

export type ContextoParticipante = 'cliente' | 'proposta' | 'contrato' | 'servico';

/** Pessoa física/jurídica reutilizável entre clientes, propostas, contratos e serviços — ex.:
 *  cônjuge, sócio, coproprietário, representante legal. Diferente de `Client`: uma `Pessoa` não é
 *  necessariamente "o cliente" de uma carteira, é só alguém que participa de um ou mais contextos
 *  com um ou mais papéis (ver `Participante`). Quando a pessoa também é um cliente já cadastrado,
 *  `clienteId` aponta pra esse cadastro em vez de duplicá-lo (ver `ensurePessoaParaCliente` em
 *  storage.ts). */
export interface Pessoa {
  id: string;
  nome: string;
  tipo?: ClientTipo;
  documento?: string | null;
  telefone?: Client['telefone'];
  endereco?: Client['endereco'];
  qualificacao?: QualificacaoJuridica;
  foto?: string | null;
  observacoes?: string | null;
  /** Preenchido quando esta pessoa também é um Client cadastrado — ponte pra evitar cadastro
   *  duplicado da mesma pessoa. */
  clienteId?: string | null;
  createdAt: number;
  updatedAt: number;
}

/** Vínculo de uma Pessoa com um contexto (cliente/proposta/contrato/serviço) e o(s) papel(éis) que
 *  ela exerce ali. Uma mesma pessoa pode ter várias linhas (uma por contexto em que participa). */
export interface Participante {
  id: string;
  pessoaId: string;
  contextoTipo: ContextoParticipante;
  contextoId: string;
  papeis: PapelParticipante[];
  createdAt: number;
}

export type ProcessStatus = 'Levantamento' | 'Protocolo' | 'Exigência' | 'Finalizado';

/** Etapa do Kanban de Trabalhos — independente do ProcessStatus (que descreve a fase perante o órgão).
 *  Ordem reflete o fluxo real de regularização: aguarda o cliente, elabora o projeto/documentação,
 *  tramita separadamente na prefeitura e no cartório (prazos e exigências diferentes por órgão),
 *  pode voltar com pendência/exigência de qualquer um dos dois até concluir. HBS 2.1.1. */
export type TrabalhoEtapa =
  | 'Aguardando cliente'
  | 'Elaboração'
  | 'Tramitando prefeitura'
  | 'Tramitando cartório'
  | 'Pendência/Exigência'
  | 'Concluído';

export interface ProcessNote {
  id: string;
  data: number;
  texto: string;
}

/** Uma unidade autônoma dentro de um empreendimento (apartamento, sala, etc.) — mesma estrutura do cota_saas. */
export interface Unidade {
  id: string;
  pavimento: string;
  nome: string;
  tipo: string;
  banheiros: number;
  areaPrivativa: number;
  areaGaragem: number;
  areaComum: number;
  comodos?: string;
  /** false = não entra no quadro de fração ideal (ex.: guarita, área institucional). Default true. */
  autonoma?: boolean;
  /** false = a vaga de garagem desta unidade fica em outro pavimento — não citar na prosa deste. Default true. */
  garagemNoPavimento?: boolean;
  inscricao?: string;
  /** Usado só na Instituição Simplificada. */
  matriculaIndividual?: string;
  origemAquisicao?: string;
  /** CPF (normalizado) do proprietário desta unidade, para ligar a um item de proprietariosGerais. */
  proprietarioCpf?: string;
  /** Áreas que NÃO entram na descrição do pavimento no Memorial (continuam no Quadro de Fração Ideal).
   *  Ex.: garagem do Ap101 só no quadro. */
  memorialOcultar?: CampoDescricaoMemorial[];
  /** O mesmo que memorialOcultar, para a Instituição e a Convenção (cada uma com a sua escolha). */
  descricaoOcultar?: Partial<Record<DocumentoComDescricao, CampoDescricaoMemorial[]>>;
}

/** Documentos (além do Memorial) com descrição dos pavimentos ajustável. */
export type DocumentoComDescricao = 'instituicao' | 'convencao';

/** Valores citados na frase de áreas de cada pavimento do Memorial. */
export type CampoDescricaoMemorial = 'areaComum' | 'areaGaragem' | 'areaPrivativa' | 'soma' | 'fracaoPct';

/** Qualificação completa opcional — pra quando o proprietário (coproprietário, herdeiro etc.) não
 *  é um Client cadastrado no sistema, então não tem de onde puxar nacionalidade/estado civil/RG
 *  automaticamente. Sem isso, os documentos geravam só "NOME, inscrito no CPF nº X." pra qualquer
 *  proprietário que não fosse o cliente principal do trabalho. */
export interface ProprietarioGeral {
  nome: string;
  cpf: string;
  nacionalidade?: string;
  estadoCivil?: EstadoCivil;
  /** Nome do cônjuge, só pra compor "casado(a) com X" no texto — sem qualificação própria do
   *  cônjuge nem assinatura separada (se o cônjuge também precisa assinar, cadastre-o como mais
   *  um proprietário). */
  conjugeNome?: string;
  profissao?: string;
  rg?: string;
  /** Texto livre — "residente e domiciliado(a) em {endereco}" no documento. */
  endereco?: string;
}

/** Dados técnicos do empreendimento — só preenchidos quando o Trabalho vai gerar documentação técnica (Produção Técnica). */
/** Andamento do trabalho nas etapas do tipo de serviço (HBS v2). */
export interface FluxoTrabalho {
  etapaAtual?: string;
  /** etapaId -> data em que começou. */
  iniciadas?: Record<string, string>;
  /** etapaId -> data em que foi concluída. */
  concluidas?: Record<string, string>;
  /** "etapaId.itemId" -> data em que o item foi marcado à mão. */
  marcados?: Record<string, string>;
}

export interface ClausulasConvencao {
  /** Capítulos II a VIII. */
  corpo?: string[];
  /** Capítulo IX: só aparece quando o trabalho está marcado como condomínio de duas unidades. */
  duasUnidades?: string[];
  /** Cláusulas acrescentadas no fim, depois de todos os capítulos. */
  final?: string[];
}

export interface DadosTecnicosTrabalho {
  matricula?: string;
  /** Nº da ART/RRT do responsável técnico para este trabalho. */
  art?: string;
  /** Área do terreno, em m². */
  terreno?: number;
  formatoTerreno?: 'regular' | 'irregular';
  frente?: number;
  fundo?: number;
  lateralDireita?: number;
  lateralEsquerda?: number;
  /** Texto livre "medindo X de frente..." usado nos documentos quando o terreno é irregular. */
  medidas?: string;
  areasComuns?: string;
  /** Override do texto padrão de áreas comuns, quando o empreendimento tem particularidades. */
  areasComunsDescricao?: string;
  /** Seção "Das áreas e coisas de uso comum" da Especificação Simplificada reescrita para este trabalho
   *  (um item por parágrafo). Ausente = texto padrão + elementos da área comum do Memorial. */
  areasComunsSimplificada?: string[];
  /** true = documento não usa % de fração, só "área total" (empreendimentos sem condomínio). */
  semFracao?: boolean;
  /** Ativa o Capítulo IX da Convenção (regras específicas p/ condomínios de 2 unidades). */
  condominioDuasUnidades?: boolean;
  /** Cláusulas da Convenção editadas só neste trabalho. Parte ausente = texto padrão (convencaoArtigos.ts). */
  convencaoClausulas?: ClausulasConvencao;
  atosRegistraisRequerimento?: ('especificacao' | 'instituicao' | 'convencao' | 'inventario' | 'partilha' | 'transmissao' | 'doacao' | 'outros')[];
  proprietariosGerais?: ProprietarioGeral[];
  units: Unidade[];
  /** Ajustes manuais dos valores exibidos no Quadro de Fração Ideal, por unidade — usado quando o
   *  arredondamento automático precisa de correção pontual para bater com uma exigência específica do
   *  cartório. Chave: `Unidade.id`. Persiste até nova edição. */
  quadroFracaoOverrides?: Record<string, Partial<Record<'areaPrivativa' | 'areaGaragem' | 'areaComum' | 'soma' | 'fracaoM2' | 'fracaoPct', number>>>;
  /** Quantas casas decimais mostrar em cada coluna do Quadro de Fração Ideal — cada coluna tem sua
   *  própria precisão natural. Sem valor definido, usa o perfil padrão (ver `CASAS_PADRAO`). */
  quadroFracaoCasas?: Partial<Record<'areaPrivativa' | 'areaGaragem' | 'areaComum' | 'soma' | 'fracaoM2' | 'fracaoPct', number>>;
  /** Casas decimais das LINHAS do quadro, por coluna (a Verificação usa `quadroFracaoCasas`). Sem
   *  valor, usa `CASAS_PADRAO`. */
  quadroFracaoCasasLinhas?: Partial<Record<'areaPrivativa' | 'areaGaragem' | 'areaComum' | 'soma' | 'fracaoM2' | 'fracaoPct', number>>;
  /** true = coluna Privat. antes de Garagem (formato dos quadros anteriores a 21/08/2026). */
  quadroFracaoPrivativaPrimeiro?: boolean;
  /** true = não imprime a nota técnica de arredondamento embaixo do quadro. */
  quadroFracaoOcultarNota?: boolean;
  /** Casas decimais de cada valor na DESCRIÇÃO DOS PAVIMENTOS do Memorial — independente do quadro
   *  (ex.: quadro com 18,3602 e texto com 18,36). Sem valor, segue a precisão das linhas do quadro. */
  memorialCasasDescricao?: Partial<Record<CampoDescricaoMemorial, number>>;
  /** Ajustes na lista de documentos do trabalho, por cima da lista padrão do tipo de serviço
   *  (src/lib/producao/checklist.ts): documentos a mais e documentos que este trabalho não precisa. */
  checklistDocumentos?: { adicionados?: TipoDocumentoTecnico[]; removidos?: TipoDocumentoTecnico[] };
  /** HBS v2: andamento nas etapas do tipo de serviço (src/lib/trabalhos/fluxo.ts). Datas em ISO yyyy-mm-dd;
   *  ausente = etapa inferida da etapa do quadro (campo etapa do trabalho). */
  fluxo?: FluxoTrabalho;
  /** Casas decimais da descrição dos pavimentos na Instituição e na Convenção (padrão: 2 em tudo). */
  casasDescricaoDoc?: Partial<Record<DocumentoComDescricao, Partial<Record<CampoDescricaoMemorial, number>>>>;
}

export interface Process {
  id: string;
  clienteId: string;
  objeto: string;
  status: ProcessStatus;
  /** Etapa no Kanban de Trabalhos. Novos trabalhos entram em 'Elaboração'. */
  etapa?: TrabalhoEtapa;
  /** Tipo do trabalho — usado como rótulo no Kanban (ex.: "Regularização de imóvel", "Projeto arquitetônico"). */
  tipoTrabalho?: string;
  endereco?: string;
  prazo?: string; // YYYY-MM-DD
  protocolo?: string;
  dataProtocolo?: string;
  valorContrato?: number;
  driveLink?: string;
  isArchived?: boolean;
  notas: ProcessNote[];
  /** Presente apenas quando este trabalho envolve geração de documentação técnica (Produção Técnica). */
  tecnico?: DadosTecnicosTrabalho;
  /** Preenchido quando o trabalho nasceu de um contrato aprovado no módulo Comercial. */
  contratoId?: string;
  /** Presente apenas quando este trabalho gera um Requerimento de Averbação (Produção Técnica). */
  averbacao?: AverbacaoData;
  /** Presente apenas quando este trabalho gera uma Procuração (Produção Técnica). */
  procuracao?: ProcuracaoData;
  /** Presente apenas quando este trabalho gera uma Carta de Reforma Simples (Produção Técnica). */
  cartaReforma?: CartaReformaData;
  /** Presente apenas quando este trabalho gera uma Declaração de Anuência (Produção Técnica). */
  anuencia?: AnuenciaData;
  /** Presente apenas quando este trabalho gera uma Declaração de Descarte de Entulhos (Produção Técnica). */
  descarteEntulhos?: DescarteEntulhosData;
  /** Presente apenas quando este trabalho gera o Quadro ABNT NBR 12721 (Produção Técnica). */
  abnt?: AbntData;
  /** Trâmite em cartório — presente só nos trabalhos que vão a registro. */
  registro?: RegistroImobiliario;
  /** Anotações livres sobre o trabalho — não é histórico de eventos nem tarefa. */
  observacoes?: string;
  /** Parceiros que recebem parte deste trabalho. A conta a pagar de cada parcela sai daqui
   *  (lib/financeiro/repasseRegra.ts) e fica presa à parcela, para ser paga junto com ela. */
  repasses?: RegraRepasse[];
  createdAt: number;
  updatedAt: number;
}

/** "Fulano recebe 10% de cada parcela" (modo percentual, valor = 10) ou "R$ 500 no total"
 *  (modo valor, valor = 500, dividido entre as parcelas na proporção de cada uma). */
export interface RegraRepasse {
  id: string;
  partnerId: string;
  modo: 'percentual' | 'valor';
  valor: number;
}

/** Parceiro que recebe repasses da HBS (comissionado, indicador, prestador terceirizado). */
export interface Partner {
  id: string;
  nome: string;
  documento?: string | null;
  contato?: string | null;
  observacao?: string | null;
  createdAt: number;
}

export type AccountType = 'Conta Corrente' | 'Poupança' | 'Conta Digital' | 'Caixa' | 'Investimento';

export type AccountMovimentacaoTipo = 'Aporte' | 'Retirada';

export interface AccountMovimentacao {
  id: string;
  tipo: AccountMovimentacaoTipo;
  valor: number;
  /** Data no formato YYYY-MM-DD, mesmo padrão de Transaction.data/Task.prazo. */
  data: string;
  observacao?: string;
  createdAt: number;
}

export interface Account {
  id: string;
  nome: string;
  tipo: AccountType;
  /** Saldo atual da conta — mantido manualmente pelo usuário (sem reconciliação automática com lançamentos nesta fase). */
  saldo: number;
  ativo: boolean;
  createdAt: number;
  /** Histórico de aportes/retiradas com data — cada um já reflete no saldo acima quando registrado
   *  via registrarMovimentacaoConta(). Editar o saldo diretamente (openEdit) não gera movimentação. */
  movimentacoes?: AccountMovimentacao[];
}

export type DocumentSituacao = 'Vigente' | 'Pendente' | 'Entregue' | 'Modelo' | 'Em produção' | 'Em revisão' | 'Rascunho' | 'Desatualizado' | 'Concluído' | 'Aprovado' | 'Enviado' | 'Arquivado';

/** Os tipos de documento técnico que a Produção Técnica sabe gerar (motor portado do cota_saas + geradores nativos da HBS). */
export type TipoDocumentoTecnico =
  | 'memorial'
  | 'abnt'
  | 'instituicao'
  | 'convencao'
  | 'instituicao_simplificada'
  | 'laudo'
  | 'requerimento'
  | 'requerimento_averbacao'
  | 'procuracao'
  | 'carta_reforma'
  | 'declaracao_anuencia'
  | 'descarte_entulhos';

export type TipoAtoAverbacao = 'averbacao_construcao' | 'averbacao_ampliacao' | 'averbacao_reforma' | 'regularizacao_existente';

/** Dados do Requerimento de Averbação — usado quando o Trabalho NÃO envolve instituição de condomínio
 *  (averbação de construção/ampliação/reforma ou regularização de construção existente perante o RI).
 *  Persistido no Trabalho para permitir reabrir, editar e regenerar sem perder o preenchimento. */
/** Proprietário/requerente adicional do requerimento de averbação — co-proprietários, ex-cônjuges
 *  (divorciados que continuam donos juntos), herdeiros. O requerente principal segue nos campos
 *  `requerente*` de AverbacaoData; estes entram além dele, no texto e nas assinaturas. */
export interface RequerenteAdicional {
  nome: string;
  nacionalidade?: string;
  rg?: string;
  documento?: string;
  estadoCivil?: EstadoCivil;
  profissao?: string;
  conjugeNome?: string;
  endereco?: string;
}

export interface AverbacaoData {
  requerenteNome?: string;
  requerenteDocumento?: string;
  requerenteEstadoCivil?: EstadoCivil;
  requerenteProfissao?: string;
  requerenteConjugeNome?: string;
  requerenteEndereco?: string;
  coRequerentes?: RequerenteAdicional[];
  /** Preenchidos apenas quando o requerente é pessoa jurídica. */
  representanteNome?: string;
  representanteCpf?: string;
  representanteQualificacao?: string;

  matricula?: string;
  cartorio?: string;
  imovelEndereco?: string;
  imovelNumero?: string;
  imovelComplemento?: string;
  imovelBairro?: string;
  imovelCidade?: string;
  imovelEstado?: string;
  inscricaoMunicipal?: string;

  tipoAto?: TipoAtoAverbacao;
  areaConstruida?: number;
  pavimentos?: number;
  finalidade?: string;
  anoConstrucao?: string;
  /** Valor atribuído à construção/obra para fins registrais — NÃO é valor de terreno nem valor de mercado do imóvel. */
  valorConstrucao?: number;

  temAlvara?: boolean;
  temHabiteSe?: boolean;
  temArt?: boolean;
  temRrt?: boolean;
  temTrt?: boolean;
  temCertidao?: boolean;
  temPlantasAprovadas?: boolean;
  outrosDocumentos?: string;

  dataDocumento?: string; // YYYY-MM-DD
}

/** Procuração do proprietário para a HBS representá-lo junto à Prefeitura. Persistida no Trabalho. */
export interface ProcuracaoData {
  outorganteNome?: string;
  outorganteNacionalidade?: string;
  outorganteEstadoCivil?: EstadoCivil;
  outorganteProfissao?: string;
  outorganteRg?: string;
  outorganteCpf?: string;
  outorganteEndereco?: string;
  /** Demais proprietários que também outorgam (o primeiro continua nos campos outorgante*). */
  outorgantesExtras?: ProprietarioGeral[];
  /** Descrição do processo/imóvel objeto da procuração (endereço ou inscrição imobiliária). */
  objetoProcesso?: string;
  cidade?: string;
  dataDocumento?: string; // YYYY-MM-DD
}

/** Carta de solicitação de licença para reforma simples, com lista de serviços editável. */
export interface CartaReformaData {
  servicos?: string[];
  observacoes?: string;
  cidade?: string;
  dataDocumento?: string; // YYYY-MM-DD
}

/** Declaração de anuência do confrontante à demarcação de área do imóvel do cliente. */
export interface AnuenciaData {
  declaranteNome?: string;
  declaranteCpf?: string;
  /** Demais confrontantes que assinam juntos (cônjuge, coproprietários do imóvel vizinho). */
  declarantesExtras?: { nome?: string; cpf?: string }[];
  proprietarioNome?: string;
  imovelEndereco?: string;
  matricula?: string;
  cartorio?: string;
  comarca?: string;
  cidade?: string;
  dataDocumento?: string; // YYYY-MM-DD
}

/** Declaração de destinação de resíduos, usada em processos de demolição. */
export interface DescarteEntulhosData {
  cidade?: string;
  dataDocumento?: string; // YYYY-MM-DD
}

/** Quadro ABNT NBR 12721 (IV-A/IV-B) — valor de referência e justificativa adotados para o cálculo. */
export interface AbntData {
  tipoReferencia?: 'cub' | 'adotado';
  valor?: string;
  referencia?: string;
  justificativaComplemento?: string;
}

export interface DocumentRecord {
  id: string;
  /** Nome do arquivo, com extensão (ex.: "Contrato de prestação de serviços.pdf"). */
  nome: string;
  clienteId?: string | null;
  processId?: string | null;
  /** Presente quando este documento é gerado pela Produção Técnica (não um upload avulso). */
  tipoTecnico?: TipoDocumentoTecnico;
  versao?: string;
  /** Número oficial (ex.: MEM-2026-0007), gerado pelo banco no primeiro salvamento. */
  numero?: string;
  situacao: DocumentSituacao;
  /** Link externo (Drive, etc.) — sem upload de arquivo real nesta fase. */
  link?: string;
  createdAt: number;
  updatedAt: number;
}

/** Dados da empresa e do responsável técnico — usados como cabeçalho/rodapé em todo documento gerado. */
export interface CompanyConfig {
  nomeFantasia?: string;
  razaoSocial?: string;
  cnpj?: string;
  inscricaoMunicipal?: string;
  endereco?: string;
  /** Cidade padrão dos documentos (procuração, cartas, declarações). */
  cidade?: string;
  telefone?: string;
  email?: string;
  site?: string;
  instagram?: string;
  logoUrl?: string;
  corPrimaria?: string;
  chavePix?: string;
  numeracaoDocumentos?: string;
  responsavelNome?: string;
  responsavelCrea?: string;
  responsavelTitulo?: string;
  /** Qualificação completa do contratado, como abre o contrato (começando pelo nome: "Fulano, brasileiro, casado,
   *  engenheiro civil, CREA…, CPF…, RG…, endereço…, telefone, e-mail"). Fica só aqui, no banco — nunca no código. */
  contratadoQualificacao?: string;
  /** Quem o contrato traz como contratado. Sem escolha, é a empresa quando ela tem razão social e CNPJ. */
  contratado?: 'empresa' | 'profissional';
  /** Validade padrão de uma proposta comercial, em dias. */
  validadePropostaDias?: number;
  /** Id da Account (ver src/pages/financeiro/ContasPage.tsx) marcada como "conta reserva da
   *  empresa" — o saldo real dessa conta é o que aparece como Reserva no Início. Sem fórmula:
   *  só sobe/desce quando você de fato transfere dinheiro pra ela ou tira dela. */
  contaReservaId?: string;
  /** Conta sugerida ao registrar um recebimento ou pagamento (a última usada). */
  contaPadraoId?: string;
}

/** Configuração da precificação — custos operacionais, horas produtivas e taxas de protocolo usadas no cálculo de toda proposta. */
export interface PrecificacaoConfig {
  custosDiretos: { id: string; descricao: string; valor: number; tipo: 'fixo' | 'variavel' }[];
  custosIndiretos: { id: string; descricao: string; valor: number; tipo: 'fixo' | 'variavel' }[];
  horasDisponiveis: number;
  horasNaoFaturaveis: number;
  custosProtocolo: { art: number; assinatura: number };
  lucroPercentPadrao: number;
  impostosPercentPadrao: number;
  comissaoPercentPadrao: number;
}

export type PropostaStatus = 'Rascunho' | 'Enviada' | 'Em aprovação' | 'Aprovada' | 'Perdida';

export interface PropostaItem {
  etapaId: string;
  nome: string;
  grupo: string;
  visitas: number;
  horas: number;
}

export interface PropostaResultado {
  custoTecnico: number;
  custoProtocolos: number;
  custoTotal: number;
  lucro: number;
  imposto: number;
  comissao: number;
  precoVenda: number;
  margem: number;
  /** Preço combinado direto com o cliente (proposta feita a partir do trabalho): custo e margem não foram calculados. */
  valorFechado?: boolean;
}

/** Uma condição de pagamento da proposta (ex.: "Entrada", "No protocolo") — soma deve fechar com resultado.precoVenda. */
export interface PropostaParcela {
  descricao: string;
  valor: number;
  /** YYYY-MM-DD — só nas propostas feitas a partir do trabalho. Com `marco`, é a previsão para o Financeiro. */
  vencimento?: string;
  /** Vence quando a etapa da descrição acontece ("Na assinatura do contrato"), e não numa data. */
  marco?: boolean;
}

/** Interessado que ainda não é cliente cadastrado — o orçamento sai em nome dele; vira cliente só se a proposta for aprovada. */
export interface PropostaProspect {
  nome: string;
  documento?: string;
  contato?: string;
}

/** Uma proposta comercial — nasce de um cliente existente (ou só do nome de um interessado, em `prospect`)
 *  e pode terminar em Contrato. Sempre tem `clienteId` OU `prospect`; contrato/trabalho exigem cliente cadastrado. */
export interface Proposta {
  id: string;
  codigo: string; // PRP-0001
  clienteId: string | null;
  /** Preenchido quando a proposta é para alguém sem cadastro; some quando o cliente é cadastrado e vinculado. */
  prospect?: PropostaProspect;
  /** Preenchido se a proposta parte de (ou gera) um trabalho específico. */
  trabalhoId?: string | null;
  titulo: string;
  itens: PropostaItem[];
  custoHoraBase: number;
  lucroPercent: number;
  impostosPercent: number;
  comissaoPercent: number;
  custosProtocolo: { art: boolean; assinatura: boolean };
  resultado: PropostaResultado;
  prazoDias?: number;
  /** Nota sobre parceiro (ex.: despachante) cujo honorário está embutido no valor total, mas que
   *  atua de forma independente — deixa explícito, sem tom agressivo, que o pagamento é só pra
   *  HBS e que a HBS não responde pelo serviço do parceiro. Opcional, editável por proposta. */
  observacaoParceiro?: string;
  /** @deprecated substituído por parcelasPagamento — mantido só para propostas antigas já salvas. */
  formaPagamento?: string;
  parcelasPagamento?: PropostaParcela[];
  status: PropostaStatus;
  enviadaEm?: number;
  /** 'cerebro' quando a proposta nasceu de um rascunho do Cérebro HBS (confirmado aqui mesmo, sem
   *  edição de formulário); ausente/'manual' pras propostas criadas do jeito tradicional. Só rotula
   *  a origem — não muda nenhuma regra de precificação/fluxo. */
  origem?: 'manual' | 'cerebro';
  createdAt: number;
  updatedAt: number;
}

export type ContratoStatus = 'Ativo' | 'Concluído' | 'Cancelado';

export interface ContratoParcela {
  id: string;
  descricao: string;
  valor: number;
  vencimento?: string; // YYYY-MM-DD
  /** Vence na etapa da descrição; `vencimento` passa a ser só a previsão e não aparece no contrato. */
  marco?: boolean;
  /** Vínculo com o lançamento financeiro (Transaction) gerado a partir desta parcela. */
  transactionId?: string;
}

/** Cláusulas mudadas em um contrato: só a diferença para o texto padrão (ver contratoAjustes.ts). */
export interface AjustesClausulas {
  /** Linha padrão reescrita; `null` = removida. */
  textos?: Record<string, string | null>;
  /** Parágrafos acrescentados logo abaixo de uma linha padrão. */
  depois?: Record<string, string[]>;
  /** Cláusulas padrão removidas por inteiro. */
  removidas?: string[];
}

/** Partes do contrato que o profissional costuma ajustar por serviço (objeto, fases, prazo e limite de responsabilidade). */
export interface TextoContrato {
  /** Parágrafo inteiro da cláusula I (Objeto). */
  objeto?: string;
  /** Itens da cláusula II (Fases), um por linha. */
  fases?: string[];
  /** Alínea (c) da cláusula III — prazo de entrega. */
  prazoEntrega?: string;
  /** Parágrafo único da cláusula III — limite de responsabilidade. Vazio = não aparece. */
  paragrafoUnico?: string;
  /** Acrescenta duas linhas de testemunha ao final (dão força de título executivo ao contrato). */
  testemunhas?: boolean;
  /** Data que sai no contrato (AAAA-MM-DD). Sem ela, sai a data do dia em que for aberto. */
  data?: string;
  clausulas?: AjustesClausulas;
}

/** Um contrato — nasce sempre de uma Proposta aprovada. */
export interface Contrato {
  id: string;
  codigo: string; // CTR-0001
  propostaId: string;
  clienteId: string;
  trabalhoId?: string | null;
  valor: number;
  parcelas: ContratoParcela[];
  /** Outros contratantes além do cliente principal (`clienteId`) — pessoas do cadastro ou digitadas, guardadas como
   *  foto da qualificação no momento do contrato. Entram no documento do contrato (responsabilidade solidária);
   *  financeiro e cobrança continuam no cliente principal. */
  contratantesAdicionais?: RequerenteAdicional[];
  /** Trechos do contrato que mudam de serviço para serviço; o resto do texto é fixo. Campo vazio = usa o padrão
   *  gerado a partir da proposta. */
  textoPersonalizado?: TextoContrato;
  status: ContratoStatus;
  assinadoEm?: number;
  /** Herdado da Proposta de origem (ver `Proposta.origem`) — 'cerebro' quando a proposta que gerou
   *  este contrato nasceu de um rascunho do Cérebro HBS. */
  origem?: 'manual' | 'cerebro';
  createdAt: number;
  updatedAt: number;
}

export type HistoricoModulo = 'Comercial' | 'Financeiro' | 'Trabalhos' | 'Produção Técnica' | 'Clientes' | 'Cartório';

export interface HistoricoEvent {
  id: string;
  modulo: HistoricoModulo;
  texto: string;
  clienteId?: string | null;
  trabalhoId?: string | null;
  propostaId?: string | null;
  contratoId?: string | null;
  createdAt: number;
}

export type TaskStatus = 'Pendente' | 'Em Andamento' | 'Concluída';
export type TaskPriority = 'Baixa' | 'Média' | 'Alta';

export interface Task {
  id: string;
  titulo: string;
  descricao?: string;
  status: TaskStatus;
  prioridade: TaskPriority;
  prazo?: string; // YYYY-MM-DD
  processId?: string | null;
  clienteId?: string | null;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
}

/** Reunião/visita agendada com horário — diferente de Task (que é "o que precisa ser feito", sem hora). */
export interface Compromisso {
  id: string;
  titulo: string;
  data: string; // YYYY-MM-DD
  horaInicio?: string; // HH:MM
  horaFim?: string; // HH:MM
  comQuem?: string;
  clienteId?: string | null;
  processId?: string | null;
  cor: string; // uma das chaves de CORES_COMPROMISSO
  createdAt: number;
  updatedAt: number;
}

export const CORES_COMPROMISSO: Record<string, string> = {
  roxo: '262 60% 56%',
  verde: '152 45% 40%',
  azul: '213 70% 52%',
  laranja: '25 85% 55%',
  rosa: '330 65% 58%',
  ambar: '38 80% 50%',
};

// ----------------------------------------------------------------------------
// Avaliações de aluguel (Prefeitura/CIUB) — independente de Clientes/Trabalhos
// ----------------------------------------------------------------------------

export type StatusAvaliacao = 'Rascunho' | 'Concluído';

/** Um imóvel de referência usado no Anexo III (Tabela de Homogeneização). */
export interface ComparavelAvaliacao {
  id: string;
  endereco?: string;
  estadoConservacao?: string;
  areaConstruida?: number;
  anunciante?: string;
  valorAluguel?: number;
  /** Link do anúncio/fonte — importante quando o comparável veio de busca assistida por IA. */
  fonte?: string;
}

/** Laudo técnico de avaliação de aluguel de imóvel urbano — modelo usado pelo Jádson como
 *  avaliador técnico da CIUB para a Prefeitura de Itabuna. Não está vinculado a Cliente/Trabalho
 *  da HBS: o "solicitante" aqui é uma Secretaria Municipal. */
export interface AvaliacaoAluguel {
  id: string;

  /** Logo timbrada exibida no topo do documento (Prefeitura/Secretaria/CIUB) — não é a logo da HBS.
   *  Guardada como data URI (base64), preenchida pelo usuário direto na tela da avaliação. */
  logoUrl?: string;

  entidadeSolicitante?: string;
  secretariaSolicitante?: string;
  secretariaDestinataria?: string;
  tipoLaudo?: string;
  finalidade?: string;

  enderecoImovel?: string;
  municipioUf?: string;
  grauFundamentacao?: string;
  proprietario?: string;
  metodologiaAplicada?: string;
  tipoImovel?: string;
  areaConstruida?: number;
  dataReferencia?: string; // ISO datetime
  /** Ex.: "funcionamento do CREAS — Centro de Referência Especializado de Assistência Social". */
  destinacaoUso?: string;

  usoPredominante?: string;
  tipologia?: string;
  numeroPavimentos?: number;
  padraoConstrutivo?: string;
  estadoConservacao?: string;
  /** Observações extras sobre o imóvel (ex.: itens excluídos da locação). Opcional. */
  observacoesAdicionais?: string;

  responsavelNome?: string;
  responsavelRegistro?: string;
  colaboradorNome?: string;
  colaboradorRegistro?: string;
  /** Avaliador da Comissão de Avaliação e Aluguel — quem valida e assina o laudo final. */
  avaliadorNome?: string;
  avaliadorRegistro?: string;

  fatorRedutorPercent: number;
  comparaveis: ComparavelAvaliacao[];

  /** Anexo IV — Registro fotográfico. Fotos guardadas como data URI (base64), sem storage externo. */
  fotos: FotoAvaliacao[];
  /** Quantas fotos por página impressa: '2' = par lado a lado (fotos maiores, formato horizontal),
   *  '4' = grade 2x2 (fotos menores, formato vertical). */
  fotosPorPagina: '2' | '4';

  cidadeAssinatura?: string;
  dataAssinatura?: string; // YYYY-MM-DD
  status: StatusAvaliacao;

  createdAt: number;
  updatedAt: number;
}

export interface FotoAvaliacao {
  id: string;
  url: string;
  legenda?: string;
}

// ----------------------------------------------------------------------------
// Trâmite em cartório de registro de imóveis (Trabalhos que geram registro)
// ----------------------------------------------------------------------------

/** Um ofício de registro de imóveis. */
export type Oficio = '1º Ofício' | '2º Ofício' | '3º Ofício' | 'Outro';

export type ExigenciaStatus = 'Aberta' | 'Cumprida' | 'Dispensada';

/** Uma prorrogação de prazo concedida pelo ofício — da prenotação ou de uma exigência. Fica como histórico. */
export interface ProrrogacaoPrazo {
  id: string;
  /** Quando a prorrogação foi registrada aqui (timestamp). */
  em: number;
  /** ISO yyyy-mm-dd — limite antes da prorrogação. */
  de: string;
  /** ISO yyyy-mm-dd — novo limite. */
  ate: string;
  motivo?: string;
}

export interface Exigencia {
  id: string;
  /** Texto da exigência como veio do registrador. */
  descricao: string;
  /** ISO yyyy-mm-dd — prazo dado pelo ofício para cumprimento. */
  prazo?: string;
  status: ExigenciaStatus;
  /** Documentos que faltam para cumprir (texto livre, um por item). */
  documentosFaltantes?: string[];
  criadaEm: number;
  cumpridaEm?: number;
  /** Prorrogações do prazo desta exigência (o `prazo` acima já é o limite vigente). */
  prorrogacoes?: ProrrogacaoPrazo[];
}

/** Trâmite em cartório de registro de imóveis. Opcional: só trabalhos que registram têm isso. */
export interface RegistroImobiliario {
  oficio?: Oficio;
  /** Nº do protocolo/prenotação, como aparece na guia. */
  protocolo?: string;
  /** ISO yyyy-mm-dd — data do protocolo. */
  dataProtocolo?: string;
  /** ISO yyyy-mm-dd — início da prenotação. O prazo legal é de 30 dias (Lei 6.015/73, art. 205). */
  dataPrenotacao?: string;
  /** Sobrescreve os 30 dias quando o ofício deu prazo diferente. Prorrogar a prenotação soma aqui
   *  (dias contados de `dataPrenotacao`), então alertas e Dashboard já enxergam o novo limite. */
  prazoPrenotacaoDias?: number;
  /** Histórico de prorrogações da prenotação. */
  prorrogacoes?: ProrrogacaoPrazo[];
  exigencias?: Exigencia[];
  /** Nº da matrícula emitida — preenchido quando o registro sai. */
  matricula?: string;
  matriculaEmitidaEm?: string;
}
