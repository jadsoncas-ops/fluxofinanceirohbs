import type {
  Account, AvaliacaoAluguel, Client, Compromisso, CompanyConfig, Contrato, DocumentRecord, HistoricoEvent,
  Participante, Partner, Pessoa, Process, Proposta, PropostaResultado, Task, Transaction, TipoDocumentoTecnico,
} from '@/lib/types';

/** Escritório fictício da demonstração (/demo). Tudo é inventado: nomes, documentos, telefones
 *  (DDD 00, que não existe) e endereços. As datas partem do dia em que a demonstração abre, então
 *  ela nunca envelhece: sempre há parcela vencendo, trabalho parado e exigência no prazo. */
export interface BaseDemo {
  transactions: Transaction[]; clients: Client[]; processes: Process[]; tasks: Task[]; accounts: Account[];
  partners: Partner[]; documents: DocumentRecord[]; propostas: Proposta[]; contratos: Contrato[];
  historico: HistoricoEvent[]; compromissos: Compromisso[]; avaliacoes: AvaliacaoAluguel[];
  pessoas: Pessoa[]; participantes: Participante[]; companyConfig: CompanyConfig;
}

const DIA = 86400000;
const CIDADE = 'Vitória da Conquista';

export function montarBaseDemo(agora: Date): BaseDemo {
  const meioDia = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), 12).getTime();
  const ts = (dias: number) => meioDia + dias * DIA;
  /** Próximo dia útil a partir de `dias` (compromisso e tarefa não caem no fim de semana). */
  const util = (dias: number) => { let x = dias; while ([0, 6].includes(new Date(ts(x)).getDay())) x++; return x; };
  const d = (dias: number) => { const x = new Date(ts(dias)); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

  // ---------------------------------------------------------------- empresa
  const companyConfig: CompanyConfig = {
    nomeFantasia: 'Traço Engenharia e Regularização',
    razaoSocial: 'Traço Engenharia e Regularização Ltda',
    cnpj: '11.222.333/0001-81',
    endereco: 'Av. Exemplo, 1000, sala 204, Centro',
    cidade: CIDADE,
    telefone: '(00) 3000-0000',
    email: 'contato@exemplo.com',
    responsavelNome: 'Marina Duarte Lopes',
    responsavelCrea: 'CREA-BA 0512345678',
    responsavelTitulo: 'Engenheira Civil',
    contratado: 'empresa',
    validadePropostaDias: 30,
  };

  // ---------------------------------------------------------------- clientes
  const end = (rua: string, numero: string, bairro: string) => ({ rua, numero, bairro, cidade: CIDADE, estado: 'BA' });
  const tel = (n: number) => ({ ddd: '00', numero: `90000-${String(n).padStart(4, '0')}` });
  const cli = (id: string, nome: string, extra: Partial<Client>, criadoHa: number): Client => ({ id, nome, tipo: 'Pessoa física', createdAt: ts(-criadoHa), ...extra });
  const clients: Client[] = [
    cli('demo-c1', 'Antônio Carlos Ribeiro', { documento: '100.000.001-91', telefone: tel(1), endereco: end('Rua das Palmeiras', '214', 'Candeias'),
      qualificacao: { nacionalidade: 'brasileiro', estadoCivil: 'Casado(a)', regimeBens: 'Comunhão Parcial de Bens', profissao: 'comerciante', rg: '10.000.001 SSP/BA',
        conjuge: { nome: 'Helena Souza Ribeiro', cpf: '100.000.002-72', nacionalidade: 'brasileira', profissao: 'professora', rg: '10.000.002 SSP/BA', assina: true } } }, 70),
    cli('demo-c2', 'Juliana Moreira Santos', { documento: '100.000.003-53', telefone: tel(2), endereco: end('Rua Sete de Setembro', '88', 'Recreio'),
      qualificacao: { nacionalidade: 'brasileira', profissao: 'enfermeira' } }, 40),
    cli('demo-c3', 'Roberto Andrade Neves', { documento: '100.000.004-34', telefone: tel(3), endereco: end('Rua Bahia', '1.020', 'Brasil'),
      qualificacao: { nacionalidade: 'brasileiro', estadoCivil: 'Solteiro(a)', profissao: 'engenheiro agrônomo', rg: '10.000.004 SSP/BA' } }, 110),
    cli('demo-c4', 'Condomínio Residencial Jardim das Acácias', { tipo: 'Condomínio', documento: '22.333.444/0001-05', telefone: tel(4), endereco: end('Rua das Acácias', '500', 'Boa Vista'),
      descricao: 'Síndico: Paulo Mendes' }, 55),
    cli('demo-c5', 'Padaria Pão Dourado Ltda', { tipo: 'Pessoa jurídica', documento: '33.444.555/0001-10', telefone: tel(5), endereco: end('Av. Brumado', '1.500', 'Jurema') }, 180),
    cli('demo-c6', 'Fernando Lima Costa', { documento: '100.000.005-15', telefone: tel(6), endereco: end('Rua Ceará', '45', 'Ibirapuera'),
      qualificacao: { nacionalidade: 'brasileiro', estadoCivil: 'Solteiro(a)', profissao: 'motorista', rg: '10.000.005 SSP/BA' } }, 25),
    cli('demo-c7', 'Luciana Ferreira Prado', { documento: '100.000.006-04', telefone: tel(7), endereco: end('Rua Itabuna', '310', 'Felícia') }, 14),
    cli('demo-c8', 'Marcos Vinícius Teixeira', { documento: '100.000.007-87', telefone: tel(8), endereco: end('Rua Pernambuco', '77', 'Centro'),
      qualificacao: { nacionalidade: 'brasileiro', estadoCivil: 'Divorciado(a)', profissao: 'empresário', rg: '10.000.007 SSP/BA' } }, 85),
    cli('demo-c9', 'Patrícia Gomes Almeida', { documento: '100.000.008-68', telefone: tel(9), endereco: end('Rua Goiás', '12', 'Alto Maron') }, 200),
    cli('demo-c10', 'Eduardo Nascimento Rocha', { documento: '100.000.009-49', telefone: tel(10), endereco: end('Rua Paraná', '640', 'Patagônia') }, 8),
  ];

  // ---------------------------------------------------------------- parceiros
  const partners: Partner[] = [
    { id: 'demo-pa1', nome: 'Ágil Despachos (despachante)', contato: '(00) 90000-0101', observacao: 'Protocolos na prefeitura e no cartório.', createdAt: ts(-200) },
    { id: 'demo-pa2', nome: 'Topografia Exata', contato: '(00) 90000-0102', observacao: 'Levantamentos planialtimétricos.', createdAt: ts(-150) },
  ];

  // ---------------------------------------------------------------- trabalhos
  const REG = 'Regularização de imóvel';
  const trab = (id: string, clienteId: string, objeto: string, o: Partial<Process> & { criadoHa: number; mexidoHa: number }): Process => {
    const { criadoHa, mexidoHa, ...resto } = o;
    return { id, clienteId, objeto, status: 'Levantamento', notas: [], createdAt: ts(-criadoHa), updatedAt: ts(-mexidoHa), ...resto };
  };
  const tec = (fluxo: NonNullable<Process['tecnico']>['fluxo'], extra: Partial<NonNullable<Process['tecnico']>> = {}): Process['tecnico'] => ({ units: [], fluxo, ...extra });
  /** Casa térrea com lote regular: o que o memorial e o laudo precisam para sair completos. */
  const casa = (id: string, frente: number, fundo: number, area: number, comodos: string) => ({
    formatoTerreno: 'regular' as const, frente, fundo, lateralDireita: fundo, lateralEsquerda: fundo, terreno: frente * fundo,
    units: [{ id, pavimento: 'Térreo', nome: 'Casa', tipo: 'Casa', banheiros: 2, areaPrivativa: area, areaGaragem: 0, areaComum: 0, comodos }],
  });
  const contratacaoOk = (h: number) => ({ 'contratacao.contrato': d(-h), 'contratacao.docs_pessoais': d(-h + 2), 'contratacao.matricula_escritura': d(-h + 3), 'contratacao.iptu': d(-h + 3) });

  const processes: Process[] = [
    trab('demo-t1', 'demo-c1', 'Regularização de casa residencial — Rua das Palmeiras, 214', {
      tipoTrabalho: REG, etapa: 'Tramitando prefeitura', status: 'Protocolo', valorContrato: 6800, contratoId: 'demo-ct1',
      endereco: 'Rua das Palmeiras, 214, Candeias', protocolo: '2026/004812', dataProtocolo: d(-18), prazo: d(40), criadoHa: 62, mexidoHa: 4,
      tecnico: tec({ etapaAtual: 'prefeitura', concluidas: { contratacao: d(-58), levantamento: d(-45), documentos: d(-20) },
        marcados: { ...contratacaoOk(60), 'levantamento.visita': d(-50), 'levantamento.fotos': d(-50), 'documentos.art': d(-21) } }, { matricula: '45.871', art: 'BA20260012345', ...casa('demo-u-t1', 12, 30, 142.6, 'varanda, sala de estar e jantar, cozinha, área de serviço, 3 quartos sendo 1 suíte e 2 banheiros') }),
      notas: [{ id: 'demo-n1', data: ts(-4), texto: 'Liguei na prefeitura: processo está com o fiscal para vistoria.' }],
    }),
    trab('demo-t2', 'demo-c2', 'Regularização de ampliação — Rua Sete de Setembro, 88', {
      tipoTrabalho: REG, etapa: 'Elaboração', status: 'Levantamento', valorContrato: 4500, endereco: 'Rua Sete de Setembro, 88, Recreio', prazo: d(25), criadoHa: 38, mexidoHa: 2,
      tecnico: tec({ etapaAtual: 'documentos', concluidas: { contratacao: d(-33), levantamento: d(-24) },
        marcados: { ...contratacaoOk(36), 'levantamento.visita': d(-26) } }, { matricula: '38.204', terreno: 250 }),
    }),
    trab('demo-t3', 'demo-c3', 'Averbação de construção — Rua Bahia, 1.020', {
      tipoTrabalho: REG, etapa: 'Pendência/Exigência', status: 'Exigência', valorContrato: 9200, contratoId: 'demo-ct2',
      endereco: 'Rua Bahia, 1.020, Brasil', protocolo: '2026/002210', dataProtocolo: d(-70), prazo: d(30), criadoHa: 105, mexidoHa: 3,
      registro: { oficio: '1º Ofício', protocolo: '124.587', dataPrenotacao: d(-24), prazoPrenotacaoDias: 30,
        exigencias: [{ id: 'demo-ex1', descricao: 'Apresentar certidão negativa de débitos municipais do imóvel e ART com assinatura reconhecida.', prazo: d(6), status: 'Aberta',
          documentosFaltantes: ['Certidão negativa de débitos municipais'], criadaEm: ts(-3) }] },
      tecnico: tec({ etapaAtual: 'cartorio', concluidas: { contratacao: d(-100), levantamento: d(-90), documentos: d(-75), prefeitura: d(-30) },
        marcados: { ...contratacaoOk(102), 'levantamento.visita': d(-95), 'documentos.art': d(-76), 'prefeitura.taxas': d(-60), 'prefeitura.habitese': d(-31) } }, { matricula: '21.993', art: 'BA20260009876', ...casa('demo-u-t3', 14, 30, 168.3, 'garagem coberta, sala, cozinha, área de serviço, 3 quartos sendo 1 suíte e 2 banheiros') }),
    }),
    trab('demo-t4', 'demo-c4', 'Instituição de condomínio — Residencial Jardim das Acácias', {
      tipoTrabalho: 'Instituição de condomínio', etapa: 'Elaboração', status: 'Levantamento', valorContrato: 18000, contratoId: 'demo-ct3',
      endereco: 'Rua das Acácias, 500, Boa Vista', prazo: d(60), criadoHa: 52, mexidoHa: 1,
      tecnico: tec({ etapaAtual: 'calculos', concluidas: { contratacao: d(-48), levantamento: d(-30) },
        marcados: { 'contratacao.contrato': d(-50), 'contratacao.docs_pessoais': d(-48), 'contratacao.matricula_mae': d(-48), 'levantamento.visita': d(-35) } }, {
        matricula: '52.330', terreno: 1200,
        units: [1, 2, 3, 4].map(n => ({ id: `demo-u${n}`, pavimento: 'Térreo', nome: `Casa ${String(n).padStart(2, '0')}`, tipo: 'Casa', banheiros: 2, areaPrivativa: 118.4, areaGaragem: 12.5, areaComum: 31.25 })),
      }),
    }),
    trab('demo-t5', 'demo-c5', 'As Built da loja — Av. Brumado, 1.500', {
      tipoTrabalho: 'As Built', etapa: 'Concluído', status: 'Finalizado', valorContrato: 3200, endereco: 'Av. Brumado, 1.500, Jurema', criadoHa: 175, mexidoHa: 118,
      tecnico: tec({ etapaAtual: 'concluido' }),
    }),
    trab('demo-t6', 'demo-c6', 'Regularização de casa — Rua Ceará, 45', {
      tipoTrabalho: REG, etapa: 'Aguardando cliente', status: 'Levantamento', valorContrato: 5400, endereco: 'Rua Ceará, 45, Ibirapuera', criadoHa: 24, mexidoHa: 16,
      tecnico: tec({ etapaAtual: 'contratacao', marcados: { 'contratacao.contrato': d(-22), 'contratacao.docs_pessoais': d(-20) } }),
    }),
    trab('demo-t7', 'demo-c7', 'Vistoria e laudo de habitabilidade — Rua Itabuna, 310', {
      tipoTrabalho: 'Vistoria', etapa: 'Elaboração', status: 'Levantamento', valorContrato: 1800, endereco: 'Rua Itabuna, 310, Felícia', prazo: d(4), criadoHa: 13, mexidoHa: 5,
      tecnico: tec({ etapaAtual: 'laudo', concluidas: { agendamento: d(-11), vistoria: d(-5) },
        marcados: { 'agendamento.contrato': d(-12), 'agendamento.data': d(-11), 'vistoria.realizada': d(-5), 'vistoria.fotos': d(-5) } }),
    }),
    trab('demo-t8', 'demo-c8', 'Regularização e averbação — Rua Pernambuco, 77', {
      tipoTrabalho: REG, etapa: 'Tramitando cartório', status: 'Protocolo', valorContrato: 7500,
      endereco: 'Rua Pernambuco, 77, Centro', protocolo: '2026/003377', dataProtocolo: d(-48), prazo: d(35), criadoHa: 82, mexidoHa: 9,
      registro: { oficio: '2º Ofício', protocolo: '88.412', dataPrenotacao: d(-9), prazoPrenotacaoDias: 30 },
      tecnico: tec({ etapaAtual: 'cartorio', concluidas: { contratacao: d(-78), levantamento: d(-70), documentos: d(-52), prefeitura: d(-12) },
        marcados: { ...contratacaoOk(80), 'levantamento.visita': d(-72), 'documentos.art': d(-53), 'prefeitura.taxas': d(-40), 'prefeitura.habitese': d(-13) } }, { matricula: '33.718', art: 'BA20260011122', ...casa('demo-u-t8', 10, 30, 118.9, 'sala, cozinha, área de serviço, 2 quartos e 2 banheiros') }),
    }),
    trab('demo-t9', 'demo-c9', 'Projeto arquitetônico de reforma — Rua Goiás, 12', {
      tipoTrabalho: 'Projeto arquitetônico', etapa: 'Concluído', status: 'Finalizado', valorContrato: 8000, endereco: 'Rua Goiás, 12, Alto Maron', criadoHa: 195, mexidoHa: 75,
      tecnico: tec({ etapaAtual: 'concluido' }),
    }),
  ];

  // ---------------------------------------------------------------- financeiro
  const trabDe = new Map(processes.map(p => [p.id, p]));
  const categoria = (p: Process) => p.tipoTrabalho || 'Serviço técnico';
  let n = 0;
  const transactions: Transaction[] = [];
  /** Parcela de um trabalho: `pagaHa` = há quantos dias foi recebida (ou undefined se ainda não). */
  const parcela = (trabalhoId: string, descricao: string, valor: number, vence: number, pagaHa?: number) => {
    const p = trabDe.get(trabalhoId)!;
    const t: Transaction = {
      id: `demo-tx${++n}`, descricao, valor, data: d(vence), tipo: 'A Receber', categoria: categoria(p),
      status: pagaHa === undefined ? 'Pendente' : 'Concluído', ...(pagaHa === undefined ? {} : { dataConclusao: d(-pagaHa) }),
      isRepasse: false, clienteId: p.clienteId, processId: p.id,
    };
    transactions.push(t);
    return t;
  };
  const despesa = (descricao: string, valor: number, vence: number, categoriaSaida: string, paga: boolean) => {
    transactions.push({ id: `demo-tx${++n}`, descricao, valor, data: d(vence), tipo: paga ? 'Saída' : 'A Pagar', categoria: categoriaSaida,
      status: paga ? 'Concluído' : 'Pendente', ...(paga ? { dataConclusao: d(vence) } : {}), isRepasse: false, clienteId: null });
  };
  const repasse = (trabalhoId: string, partnerId: string, descricao: string, valor: number, vence: number, paga: boolean) => {
    const p = trabDe.get(trabalhoId)!;
    transactions.push({ id: `demo-tx${++n}`, descricao, valor, data: d(vence), tipo: paga ? 'Saída' : 'A Pagar', categoria: 'Despachante',
      status: paga ? 'Concluído' : 'Pendente', ...(paga ? { dataConclusao: d(vence) } : {}), isRepasse: true, partnerId, clienteId: p.clienteId, processId: p.id });
  };

  // Recebido nos últimos 6 meses e o que ainda vai entrar (há parcelas vencidas para cobrar).
  parcela('demo-t9', 'Projeto de reforma — 1ª parcela', 2000, -170, 170);
  parcela('demo-t9', 'Projeto de reforma — 2ª parcela', 2000, -140, 139);
  parcela('demo-t9', 'Projeto de reforma — 3ª parcela', 2000, -110, 108);
  parcela('demo-t9', 'Projeto de reforma — 4ª parcela', 2000, -80, 80);
  parcela('demo-t5', 'As Built — entrada', 1600, -160, 160);
  parcela('demo-t5', 'As Built — na entrega', 1600, -120, 118);
  const ct2a = parcela('demo-t3', 'Averbação — entrada (40%)', 3680, -100, 100);
  const ct2b = parcela('demo-t3', 'Averbação — no protocolo da prefeitura (30%)', 2760, -70, 66);
  const ct2c = parcela('demo-t3', 'Averbação — no protocolo do cartório (30%)', 2760, -9);
  parcela('demo-t8', 'Regularização — entrada (40%)', 3000, -80, 80);
  parcela('demo-t8', 'Regularização — no protocolo da prefeitura (30%)', 2250, -46, 44);
  parcela('demo-t8', 'Regularização — no registro (30%)', 2250, 18);
  const ct1a = parcela('demo-t1', 'Regularização — entrada (40%)', 2720, -60, 60);
  const ct1b = parcela('demo-t1', 'Regularização — no protocolo (30%)', 2040, -18, 17);
  const ct1c = parcela('demo-t1', 'Regularização — na aprovação (30%)', 2040, 28);
  const ct3a = parcela('demo-t4', 'Instituição — entrada', 6000, -48, 47);
  const ct3b = parcela('demo-t4', 'Instituição — entrega dos cálculos', 6000, 5);
  const ct3c = parcela('demo-t4', 'Instituição — no registro', 6000, 70);
  parcela('demo-t2', 'Regularização — entrada (40%)', 1800, -36, 35);
  parcela('demo-t2', 'Regularização — no protocolo (60%)', 2700, 30);
  parcela('demo-t2', 'Taxa da prefeitura paga pelo escritório (reembolso)', 350, -12, 10);
  parcela('demo-t6', 'Regularização — entrada (40%)', 2160, -22, 21);
  parcela('demo-t6', 'Regularização — no protocolo (60%)', 3240, 45);
  parcela('demo-t7', 'Vistoria — 50% na contratação', 900, -13, 12);
  parcela('demo-t7', 'Vistoria — 50% na entrega do laudo', 900, -3);

  // Repasses a parceiros (despachante e topógrafo).
  repasse('demo-t3', 'demo-pa1', 'Despachante — protocolo no cartório', 900, -24, true);
  repasse('demo-t8', 'demo-pa1', 'Despachante — protocolo no cartório', 750, 12, false);
  repasse('demo-t4', 'demo-pa2', 'Topografia — levantamento planialtimétrico', 1800, -32, true);
  repasse('demo-t4', 'demo-pa2', 'Topografia — locação das unidades', 1200, 8, false);

  // Despesas do escritório: todo mês, e as do mês que vem já lançadas.
  for (let m = 6; m >= 0; m--) {
    const base = -m * 30;
    const passou = (dia: number) => base + dia <= 0;
    despesa('Aluguel do escritório', 1400, base + 5, 'Custos operacionais', passou(5));
    despesa('Licenças de software (CAD)', 320, base + 10, 'Custos operacionais', passou(10));
    despesa('Contador', 480, base + 15, 'Custos operacionais', passou(15));
    despesa('Internet e telefone', 190, base + 12, 'Custos operacionais', passou(12));
    if (m > 0) despesa('Combustível — visitas técnicas', [280, 340, 310, 390, 260, 300][m - 1], base + 20, 'Deslocamento/Combustível', true);
    if (m % 2 === 0 && m > 0) despesa('Plotagem de pranchas', 160, base + 18, 'Impressão de projetos', true);
    if (m === 2 || m === 4) despesa('Taxa de ART', 105.4, base + 8, 'Pagamento de ART', true);
  }
  despesa('Aluguel do escritório', 1400, 35, 'Custos operacionais', false);

  // ---------------------------------------------------------------- comercial
  const resultado = (preco: number): PropostaResultado => {
    const custoTecnico = Math.round(preco * 0.36);
    const custoProtocolos = 195;
    const custoTotal = custoTecnico + custoProtocolos;
    const imposto = Math.round(preco * 0.05);
    return { custoTecnico, custoProtocolos, custoTotal, lucro: preco - custoTotal - imposto, imposto, comissao: 0, precoVenda: preco, margem: ((preco - custoTotal) / preco) * 100 };
  };
  const itensRegularizacao = [
    { etapaId: 'levantamento', nome: 'Levantamento Cadastral', grupo: 'Módulo Projeto', visitas: 1, horas: 6 },
    { etapaId: 'arq', nome: 'Elaboração de Projeto Legal (Plantas, Cortes e Fachadas)', grupo: 'Módulo Projeto', visitas: 0, horas: 16 },
    { etapaId: 'situacao', nome: 'Planta de Situação', grupo: 'Módulo Projeto', visitas: 0, horas: 3 },
    { etapaId: 'calculos', nome: 'Cálculo para Aprovação', grupo: 'Módulo Projeto', visitas: 0, horas: 3 },
  ];
  const proposta = (id: string, codigo: string, titulo: string, preco: number, status: Proposta['status'], criadaHa: number, o: Partial<Proposta> = {}): Proposta => ({
    id, codigo, titulo, clienteId: null, itens: itensRegularizacao, custoHoraBase: 95, lucroPercent: 30, impostosPercent: 5, comissaoPercent: 0,
    custosProtocolo: { art: true, assinatura: true }, resultado: resultado(preco), prazoDias: 60, status,
    formaPagamento: '40% na contratação, 30% no protocolo e 30% na aprovação',
    ...(status !== 'Rascunho' ? { enviadaEm: ts(-criadaHa + 1) } : {}), createdAt: ts(-criadaHa), updatedAt: ts(-criadaHa + 2), ...o,
  });
  const propostas: Proposta[] = [
    proposta('demo-pr1', 'PRP-0001', 'Regularização de casa residencial', 6800, 'Aprovada', 66, { clienteId: 'demo-c1', trabalhoId: 'demo-t1' }),
    proposta('demo-pr2', 'PRP-0002', 'Averbação de construção', 9200, 'Aprovada', 112, { clienteId: 'demo-c3', trabalhoId: 'demo-t3' }),
    proposta('demo-pr3', 'PRP-0003', 'Instituição de condomínio — 4 casas', 18000, 'Aprovada', 58, { clienteId: 'demo-c4', trabalhoId: 'demo-t4', prazoDias: 90, formaPagamento: '3 parcelas iguais' }),
    proposta('demo-pr4', 'PRP-0004', 'Regularização e averbação', 7500, 'Aprovada', 88, { clienteId: 'demo-c8', trabalhoId: 'demo-t8' }),
    proposta('demo-pr5', 'PRP-0005', 'Regularização de casa com ampliação', 5900, 'Enviada', 6, { clienteId: 'demo-c10' }),
    proposta('demo-pr6', 'PRP-0006', 'Regularização de imóvel comercial', 4200, 'Enviada', 46, { prospect: { nome: 'Sandra Pires Moura', contato: '(00) 90000-0201' } }),
    proposta('demo-pr7', 'PRP-0007', 'Instituição de condomínio — 8 apartamentos', 22000, 'Em aprovação', 4, { prospect: { nome: 'Construtora Horizonte Ltda', contato: '(00) 90000-0202' }, prazoDias: 120 }),
    proposta('demo-pr8', 'PRP-0008', 'Regularização de galpão', 3900, 'Perdida', 70, { prospect: { nome: 'Gilberto Souza Lima', contato: '(00) 90000-0203' } }),
    proposta('demo-pr9', 'PRP-0009', 'Projeto de reforma da cozinha e área gourmet', 6500, 'Rascunho', 1, { clienteId: 'demo-c9' }),
  ];
  const vinculo = (t: Transaction, descricao: string) => ({ id: `${t.id}-p`, descricao, valor: t.valor, vencimento: t.data, transactionId: t.id });
  const contratos: Contrato[] = [
    { id: 'demo-ct1', codigo: 'CTR-0001', propostaId: 'demo-pr1', clienteId: 'demo-c1', trabalhoId: 'demo-t1', valor: 6800, status: 'Ativo', assinadoEm: ts(-61),
      parcelas: [vinculo(ct1a, 'Entrada (40%)'), vinculo(ct1b, 'No protocolo (30%)'), vinculo(ct1c, 'Na aprovação (30%)')], createdAt: ts(-62), updatedAt: ts(-61) },
    { id: 'demo-ct2', codigo: 'CTR-0002', propostaId: 'demo-pr2', clienteId: 'demo-c3', trabalhoId: 'demo-t3', valor: 9200, status: 'Ativo', assinadoEm: ts(-104),
      parcelas: [vinculo(ct2a, 'Entrada (40%)'), vinculo(ct2b, 'No protocolo da prefeitura (30%)'), vinculo(ct2c, 'No protocolo do cartório (30%)')], createdAt: ts(-105), updatedAt: ts(-104) },
    { id: 'demo-ct3', codigo: 'CTR-0003', propostaId: 'demo-pr3', clienteId: 'demo-c4', trabalhoId: 'demo-t4', valor: 18000, status: 'Ativo', assinadoEm: ts(-50),
      parcelas: [vinculo(ct3a, 'Entrada'), vinculo(ct3b, 'Entrega dos cálculos'), vinculo(ct3c, 'No registro')], createdAt: ts(-52), updatedAt: ts(-50) },
  ];

  // ---------------------------------------------------------------- documentos
  const NOMES: Partial<Record<TipoDocumentoTecnico, string>> = {
    memorial: 'Memorial descritivo', laudo: 'Laudo de habitabilidade', procuracao: 'Procuração', requerimento_averbacao: 'Requerimento de averbação', abnt: 'Quadro NBR 12721',
  };
  const documents: DocumentRecord[] = [];
  const doc = (processId: string, tipo: TipoDocumentoTecnico, situacao: DocumentRecord['situacao'], ha: number) => {
    const p = trabDe.get(processId)!;
    documents.push({ id: `demo-d${documents.length + 1}`, nome: `${NOMES[tipo]} — ${p.objeto.split(' — ')[1] ?? p.objeto}`, clienteId: p.clienteId, processId, tipoTecnico: tipo,
      versao: '1', situacao, createdAt: ts(-ha - 3), updatedAt: ts(-ha) });
  };
  doc('demo-t1', 'procuracao', 'Aprovado', 50); doc('demo-t1', 'memorial', 'Aprovado', 24); doc('demo-t1', 'laudo', 'Aprovado', 22);
  doc('demo-t3', 'procuracao', 'Aprovado', 98); doc('demo-t8', 'procuracao', 'Aprovado', 76);
  doc('demo-t3', 'memorial', 'Aprovado', 78); doc('demo-t3', 'laudo', 'Aprovado', 76); doc('demo-t3', 'requerimento_averbacao', 'Aprovado', 26);
  doc('demo-t8', 'memorial', 'Aprovado', 55); doc('demo-t8', 'laudo', 'Aprovado', 54); doc('demo-t8', 'requerimento_averbacao', 'Aprovado', 10);
  doc('demo-t2', 'memorial', 'Em revisão', 2);
  doc('demo-t4', 'abnt', 'Rascunho', 1);
  doc('demo-t5', 'memorial', 'Entregue', 120);

  // ---------------------------------------------------------------- agenda, tarefas e histórico
  const tasks: Task[] = [
    { id: 'demo-k1', titulo: 'Conferir frações ideais com o síndico', status: 'Pendente', prioridade: 'Alta', prazo: d(util(2)), processId: 'demo-t4', clienteId: 'demo-c4', createdAt: ts(-3), updatedAt: ts(-3) },
    { id: 'demo-k2', titulo: 'Emitir certidão negativa municipal (exigência do cartório)', status: 'Em Andamento', prioridade: 'Alta', prazo: d(util(4)), processId: 'demo-t3', clienteId: 'demo-c3', createdAt: ts(-3), updatedAt: ts(-1) },
    { id: 'demo-k3', titulo: 'Fechar laudo de habitabilidade', status: 'Pendente', prioridade: 'Média', prazo: d(util(3)), processId: 'demo-t7', clienteId: 'demo-c7', createdAt: ts(-5), updatedAt: ts(-5) },
    { id: 'demo-k5', titulo: 'Revisar memorial da Juliana', status: 'Concluída', prioridade: 'Média', prazo: d(-1), processId: 'demo-t2', clienteId: 'demo-c2', createdAt: ts(-6), updatedAt: ts(-1), completedAt: ts(-1) },
  ];
  const compromissos: Compromisso[] = [
    { id: 'demo-a1', titulo: 'Visita técnica — Rua Paraná, 640', data: d(util(1)), horaInicio: '09:00', horaFim: '10:30', clienteId: 'demo-c10', cor: 'azul', createdAt: ts(-4), updatedAt: ts(-4) },
    { id: 'demo-a2', titulo: 'Reunião com o síndico', data: d(util(2)), horaInicio: '18:30', horaFim: '19:30', comQuem: 'Paulo Mendes', clienteId: 'demo-c4', processId: 'demo-t4', cor: 'verde', createdAt: ts(-3), updatedAt: ts(-3) },
    { id: 'demo-a3', titulo: 'Entregar documentos no 1º Ofício', data: d(util(3)), horaInicio: '14:00', comQuem: 'Cartório', clienteId: 'demo-c3', processId: 'demo-t3', cor: 'laranja', createdAt: ts(-2), updatedAt: ts(-2) },
    { id: 'demo-a4', titulo: 'Apresentar proposta à Construtora Horizonte', data: d(util(6)), horaInicio: '10:00', horaFim: '11:00', comQuem: 'Construtora Horizonte', cor: 'roxo', createdAt: ts(-4), updatedAt: ts(-4) },
  ];
  const ev = (texto: string, modulo: HistoricoEvent['modulo'], ha: number, o: Partial<HistoricoEvent> = {}): HistoricoEvent =>
    ({ id: `demo-h${ha}-${texto.length}`, modulo, texto, createdAt: ts(-ha) - 3600000, ...o });
  const historico: HistoricoEvent[] = [
    ev('Exigência registrada pelo 1º Ofício: certidão negativa municipal e ART com firma reconhecida.', 'Cartório', 3, { clienteId: 'demo-c3', trabalhoId: 'demo-t3' }),
    ev('Proposta PRP-0007 enviada para aprovação da Construtora Horizonte.', 'Comercial', 4, { propostaId: 'demo-pr7' }),
    ev('Memorial descritivo gerado e enviado para revisão.', 'Produção Técnica', 2, { clienteId: 'demo-c2', trabalhoId: 'demo-t2' }),
    ev('Prenotação no 2º Ofício, protocolo 88.412.', 'Cartório', 9, { clienteId: 'demo-c8', trabalhoId: 'demo-t8' }),
    ev('Recebido R$ 2.040,00 — Regularização, no protocolo (30%).', 'Financeiro', 17, { clienteId: 'demo-c1', trabalhoId: 'demo-t1' }),
    ev('Protocolo 2026/004812 na prefeitura.', 'Trabalhos', 18, { clienteId: 'demo-c1', trabalhoId: 'demo-t1' }),
    ev('Vistoria realizada, 42 fotos registradas.', 'Trabalhos', 5, { clienteId: 'demo-c7', trabalhoId: 'demo-t7' }),
    ev('Cálculos das frações iniciados.', 'Trabalhos', 1, { clienteId: 'demo-c4', trabalhoId: 'demo-t4' }),
  ];

  return {
    transactions, clients, processes, tasks, accounts: [], partners, documents, propostas, contratos,
    historico, compromissos, avaliacoes: [], pessoas: [], participantes: [], companyConfig,
  };
}
