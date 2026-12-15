/**
 * Modelos de documento editáveis (fase F, 2ª parte). Cada documento tem trechos de texto com
 * campos variáveis, como {{cliente.nome}}. O texto do código é o padrão; a empresa reescreve o
 * trecho em Configurações › Modelos e a versão dela vale em todos os documentos novos daquele tipo.
 * Grava em `hbs_app_settings` (chave `modelos_documento`, uma por empresa), sem migração.
 * Documento já aprovado não muda: a versão aprovada fica congelada (fase C).
 *
 * Formato do texto: parágrafos separados por linha em branco; um parágrafo em que toda linha
 * começa com "- " vira lista com marcadores, e com "1. ", "2. "… vira lista numerada.
 */

export interface CampoModelo {
  chave: string;
  descricao: string;
  exemplo: string;
}

export interface TrechoModelo {
  id: string;
  titulo: string;
  padrao: string;
  campos: string[];
}

export interface ModeloDocumento {
  slug: string;
  nome: string;
  trechos: TrechoModelo[];
}

/** { [slug do documento]: { [id do trecho]: texto da empresa } } */
export type ModelosDaEmpresa = Record<string, Record<string, string>>;

export const CAMPOS: Record<string, CampoModelo> = {
  'empresa.nome': { chave: 'empresa.nome', descricao: 'Nome da empresa', exemplo: 'Sua Engenharia' },
  'responsavel.nome': { chave: 'responsavel.nome', descricao: 'Nome do responsável técnico', exemplo: 'Maria Souza' },
  'responsavel.titulo': { chave: 'responsavel.titulo', descricao: 'Formação do responsável', exemplo: 'Engenheira civil' },
  'responsavel.registro': { chave: 'responsavel.registro', descricao: 'Registro profissional (CREA/CAU)', exemplo: 'CREA-BA 000000000' },
  'outorgado.qualificacao': { chave: 'outorgado.qualificacao', descricao: 'Qualificação completa de quem recebe a procuração', exemplo: 'MARIA SOUZA, engenheira civil, CREA-BA 000000000, com endereço profissional à Rua A, 10' },
  'outorgante.qualificacao': { chave: 'outorgante.qualificacao', descricao: 'Qualificação completa do cliente que outorga', exemplo: 'JOÃO SILVA, brasileiro, casado, CPF nº 000.000.000-00, residente à Rua B, 20.' },
  'imovel.objeto': { chave: 'imovel.objeto', descricao: 'Endereço ou inscrição do imóvel', exemplo: 'Rua B, 20, Centro' },
  'cidade': { chave: 'cidade', descricao: 'Cidade do documento', exemplo: 'Itabuna' },
  'data': { chave: 'data', descricao: 'Data do documento', exemplo: '15/12/2026' },
  confrontantes: { chave: 'confrontantes', descricao: 'Confrontante(s) com CPF', exemplo: 'Ana Lima, inscrito(a) no CPF sob nº 000.000.000-00' },
  'confrontante.nome': { chave: 'confrontante.nome', descricao: 'Nome do confrontante', exemplo: 'Ana Lima' },
  'confrontante.cpf': { chave: 'confrontante.cpf', descricao: 'CPF do confrontante', exemplo: '000.000.000-00' },
  'proprietario.nome': { chave: 'proprietario.nome', descricao: 'Nome do proprietário', exemplo: 'João Silva' },
  'imovel.endereco': { chave: 'imovel.endereco', descricao: 'Endereço do imóvel', exemplo: 'Rua B, 20, Centro' },
  'imovel.matricula': { chave: 'imovel.matricula', descricao: 'Número da matrícula', exemplo: '12.345' },
  'cartorio': { chave: 'cartorio', descricao: 'Cartório de registro', exemplo: '1º Ofício de Registro de Imóveis' },
  'comarca': { chave: 'comarca', descricao: 'Comarca', exemplo: 'Itabuna' },
  'imovel.descricao': { chave: 'imovel.descricao', descricao: 'Descrição do imóvel e seus ambientes', exemplo: 'imóvel residencial com 2 quartos, sala, cozinha e banheiro' },
};

const EMPRESA = ['empresa.nome', 'responsavel.nome', 'responsavel.titulo', 'responsavel.registro'];

export const MODELOS: ModeloDocumento[] = [
  {
    slug: 'procuracao',
    nome: 'Procuração',
    trechos: [
      { id: 'outorgado', titulo: 'Outorgado', campos: ['outorgado.qualificacao', ...EMPRESA], padrao: '{{outorgado.qualificacao}}.' },
      {
        id: 'poderes', titulo: 'Poderes', campos: ['imovel.objeto', ...EMPRESA],
        padrao: '[[O OUTORGANTE nomeia e constitui seu|OS OUTORGANTES nomeiam e constituem seu]] bastante procurador o OUTORGADO, conferindo-lhe poderes para [[representá-lo|representá-los]], exclusivamente, junto à Prefeitura Municipal, no âmbito do processo administrativo referente ao imóvel localizado em {{imovel.objeto}}.',
      },
      { id: 'validade', titulo: 'Validade', campos: [], padrao: '**Validade:** até a conclusão do referido processo administrativo.' },
    ],
  },
  {
    slug: 'carta_reforma',
    nome: 'Carta de reforma simples',
    trechos: [
      {
        id: 'abertura', titulo: 'Abertura (antes da lista de serviços)', campos: ['cidade', ...EMPRESA],
        padrao: 'Prezados,\n\nVenho por meio desta apresentar a descrição dos serviços referentes à reforma simples a ser realizada no imóvel em questão, para fins de análise e emissão da devida licença junto à Prefeitura Municipal de {{cidade}}.\n\nA intervenção possui caráter de manutenção predial, sem alteração de área construída e sem modificação estrutural, compreendendo a execução dos seguintes serviços:',
      },
      {
        id: 'fechamento', titulo: 'Fechamento (depois da lista de serviços)', campos: ['cidade', ...EMPRESA],
        padrao: 'Ressaltamos que os serviços têm finalidade de conservação, adequação e melhoria das condições de uso do imóvel, não implicando ampliação, demolição estrutural ou alteração da configuração arquitetônica existente.',
      },
      {
        id: 'despedida', titulo: 'Despedida', campos: EMPRESA,
        padrao: 'Sem mais para o momento, colocamo-nos à disposição para quaisquer esclarecimentos que se façam necessários.\n\nAtenciosamente,',
      },
    ],
  },
  {
    slug: 'declaracao_anuencia',
    nome: 'Declaração de anuência',
    trechos: [
      {
        id: 'corpo', titulo: 'Texto da declaração',
        campos: ['confrontantes', 'confrontante.nome', 'confrontante.cpf', 'proprietario.nome', 'imovel.endereco', 'imovel.matricula', 'cartorio', 'comarca'],
        padrao: '[[Eu|Nós]], {{confrontantes}}, na qualidade de [[confrontante, declaro que estou ciente e anuo|confrontantes, declaramos que estamos cientes e anuímos]] à demarcação da área do imóvel de propriedade de {{proprietario.nome}}, situado à {{imovel.endereco}}, objeto da matrícula nº {{imovel.matricula}} do {{cartorio}} da Comarca de {{comarca}}.\n\n[[Declaro|Declaramos]], ainda, que não existe invasão, sobreposição, litígio ou qualquer oposição quanto aos limites confrontantes apresentados.\n\nPor ser expressão da verdade, [[firmo|firmamos]] a presente.',
      },
    ],
  },
  {
    slug: 'descarte_entulhos',
    nome: 'Declaração de descarte de entulhos',
    trechos: [
      {
        id: 'corpo', titulo: 'Texto da declaração', campos: ['cidade', ...EMPRESA],
        padrao: 'Declaro, para os devidos fins, que todo o material proveniente da demolição será coletado, transportado e destinado de forma adequada por empresa especializada em remoção de entulhos, regularmente licenciada para o manejo de resíduos da construção civil.\n\nA coleta e o transporte serão realizados conforme as normas ambientais e municipais vigentes, garantindo que nenhum resíduo será descartado em vias públicas, terrenos baldios ou locais não autorizados, sendo encaminhado exclusivamente para área licenciada.',
      },
    ],
  },
  {
    slug: 'laudo',
    nome: 'Laudo de habitabilidade',
    trechos: [
      {
        id: 'abertura', titulo: 'Abertura', campos: EMPRESA,
        padrao: 'Em atendimento à solicitação, apresento laudo técnico do imóvel em questão, com intuito de verificação de seu estado atual de habitabilidade.',
      },
      {
        id: 'procedimentos', titulo: '1. Procedimentos adotados', campos: ['cidade', ...EMPRESA],
        padrao: 'A inspeção foi conduzida através da verificação da conformidade do imóvel em relação aos requisitos exigidos e das recomendações da legislação vigente: Código de Obras e Plano Diretor Municipal.',
      },
      {
        id: 'conformidade', titulo: '2. Declaração de conformidade', campos: ['cidade', ...EMPRESA],
        padrao: 'Declaro, portanto, que o imóvel descrito está em conformidade com o relatório acima, atende as condições abaixo:\n\n1. Não está localizado em área de risco, em Áreas de Proteção Ambiental, várzeas ou áreas de preservação permanente (APP);\n2. Está localizado em loteamento regular e liberado para construção;\n3. A atividade desenvolvida no local está de acordo com a lei de uso e ocupação do solo;\n4. Não se trata de ÁREA PÚBLICA;\n5. Apresenta condições de segurança, habitabilidade e higiene, ou seja, está em condições para expedição do habite-se de que trata a Lei em vigor.',
      },
    ],
  },
];

let daEmpresa: ModelosDaEmpresa = {};

export function definirModelosDaEmpresa(valor: ModelosDaEmpresa | null | undefined) {
  daEmpresa = valor && typeof valor === 'object' && !Array.isArray(valor) ? valor : {};
}

export function modelosDaEmpresa(): ModelosDaEmpresa {
  return daEmpresa;
}

export function modeloDe(slug: string): ModeloDocumento | undefined {
  return MODELOS.find(m => m.slug === slug);
}

/** Texto do trecho: o da empresa, se ela reescreveu; senão o padrão. */
export function textoDoTrecho(slug: string, trechoId: string, valor: ModelosDaEmpresa = daEmpresa): string {
  const proprio = valor[slug]?.[trechoId];
  if (typeof proprio === 'string' && proprio.trim()) return proprio;
  return modeloDe(slug)?.trechos.find(t => t.id === trechoId)?.padrao ?? '';
}

/** Troca cada {{campo}} pelo valor. Campo sem valor aparece como [Descrição], para a revisão pegar. */
/**
 * Singular e plural no mesmo texto: [[o proprietário declara|os proprietários declaram]]. Sai a
 * primeira forma com uma pessoa e a segunda com mais de uma (valor PLURAL = 'sim').
 */
export const PLURAL = 'plural';

export function preencher(texto: string, valores: Record<string, string | undefined>): string {
  const plural = valores[PLURAL] === 'sim';
  return texto.replace(/\[\[([^|\]]*)\|([^\]]*)\]\]/g, (_m, um: string, varios: string) => (plural ? varios : um)).replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_m, chave: string) => {
    const v = valores[chave];
    if (v !== undefined && v.trim() !== '') return v;
    return `[${CAMPOS[chave]?.descricao ?? chave}]`;
  });
}

/** Campos usados no texto que não existem: o editor avisa antes de salvar. */
export function camposDesconhecidos(texto: string, permitidos: string[]): string[] {
  const usados = [...texto.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map(m => m[1]);
  return [...new Set(usados.filter(c => !permitidos.includes(c)))];
}

export type BlocoTexto =
  | { tipo: 'paragrafo'; partes: ParteTexto[] }
  | { tipo: 'lista'; numerada: boolean; itens: ParteTexto[][] };

/** Pedaço de texto; `forte` = entre **asteriscos**. */
export interface ParteTexto { texto: string; forte?: boolean }

function partes(linha: string): ParteTexto[] {
  return linha.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map(p =>
    p.startsWith('**') && p.endsWith('**') ? { texto: p.slice(2, -2), forte: true } : { texto: p });
}

/** Divide o texto já preenchido em parágrafos e listas. */
export function blocosDoTexto(texto: string): BlocoTexto[] {
  return texto.replace(/\r\n/g, '\n').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).map(bloco => {
    const linhas = bloco.split('\n').map(l => l.trim()).filter(Boolean);
    if (linhas.every(l => /^- /.test(l))) return { tipo: 'lista', numerada: false, itens: linhas.map(l => partes(l.slice(2))) };
    if (linhas.every(l => /^\d+[.)] /.test(l))) return { tipo: 'lista', numerada: true, itens: linhas.map(l => partes(l.replace(/^\d+[.)] /, ''))) };
    return { tipo: 'paragrafo', partes: partes(linhas.join(' ')) };
  });
}
