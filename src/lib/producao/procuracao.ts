import { Client, CompanyConfig, ProcuracaoData, Process } from '@/lib/types';
import { cidadePadrao, empresaAtualEhHbs } from '@/lib/empresa';

const PLACEHOLDER = 'Informação necessária para geração.';

/** Outorgado das procurações da HBS quando Configurações não tem a qualificação do responsável
 *  (campo "Qualificação do contratado"). Vale só para a HBS: outra empresa usa os próprios dados. */
export const OUTORGADO_PROCURACAO = {
  nome: 'Jádson Castro Santana',
  qualificacao: 'engenheiro civil, inscrito no CREA sob nº 051598661-5, portador do CPF nº 009.912.635-45',
  endereco: 'Rua Francisco Benício, 140, Alto Maron, Itabuna-BA',
};

function enderecoClienteFmt(cliente: Client | undefined): string {
  if (!cliente?.endereco) return '';
  const { rua, numero, complemento, bairro, cidade, estado } = cliente.endereco;
  return [rua, numero, complemento, bairro, cidade, estado].filter(Boolean).join(', ');
}

/** Dados iniciais: usa o que já foi salvo neste Trabalho (edição), senão auto-preenche do Cliente/Trabalho. */
export function dadosIniciaisProcuracao(trabalho: Process, cliente: Client | undefined): ProcuracaoData {
  if (trabalho.procuracao) return trabalho.procuracao;

  const data: ProcuracaoData = {
    objetoProcesso: trabalho.endereco || trabalho.objeto || undefined,
    cidade: cliente?.endereco?.cidade || cidadePadrao(),
    dataDocumento: new Date().toISOString().slice(0, 10),
  };

  if (cliente) {
    data.outorganteNome = cliente.nome || undefined;
    data.outorganteCpf = cliente.documento || undefined;
    data.outorganteNacionalidade = cliente.qualificacao?.nacionalidade;
    data.outorganteEstadoCivil = cliente.qualificacao?.estadoCivil;
    data.outorganteProfissao = cliente.qualificacao?.profissao;
    data.outorganteRg = cliente.qualificacao?.rg;
    const end = enderecoClienteFmt(cliente);
    if (end) data.outorganteEndereco = end;
  }

  return data;
}

/** toLowerCase() inteiro, não só a primeira letra — "União Estável" tem duas palavras capitalizadas. */
function lowerFirst(v: string): string {
  return v.toLowerCase();
}

function qualificacaoOutorgante(data: ProcuracaoData): string {
  const nome = (data.outorganteNome || '').toUpperCase();
  if (!nome) return PLACEHOLDER;
  const partes = [nome];
  if (data.outorganteNacionalidade) partes.push(data.outorganteNacionalidade);
  if (data.outorganteEstadoCivil) partes.push(lowerFirst(data.outorganteEstadoCivil));
  if (data.outorganteProfissao) partes.push(data.outorganteProfissao);
  if (data.outorganteRg) partes.push(`portador(a) do RG nº ${data.outorganteRg}`);
  if (data.outorganteCpf) partes.push(`CPF nº ${data.outorganteCpf}`);
  if (data.outorganteEndereco) partes.push(`residente e domiciliado(a) à ${data.outorganteEndereco}`);
  return `${partes.join(', ')}.`;
}

export interface ProcuracaoDoc {
  outorganteQualificacao: string;
  /** Qualificação completa de quem recebe os poderes, sem ponto final (vai no modelo). */
  outorgadoQualificacaoCompleta: string;
  outorgadoEndereco: string;
  objeto: string;
  cidade: string;
  data: string;
}

/** Quem recebe a procuração: a qualificação de Configurações; sem ela, o padrão da HBS (só para a
 *  HBS) ou o nome, a formação e o registro do responsável técnico. */
export function qualificacaoOutorgado(config: CompanyConfig): { texto: string; endereco: string } {
  const pronta = config.contratadoQualificacao?.trim().replace(/[.;]+$/, '');
  if (pronta) return { texto: pronta, endereco: config.endereco || '' };
  if (empresaAtualEhHbs()) {
    const o = OUTORGADO_PROCURACAO;
    return { texto: `${o.nome.toUpperCase()}, ${o.qualificacao}, com endereço profissional à ${o.endereco}`, endereco: o.endereco };
  }
  const partes = [
    (config.responsavelNome || '').toUpperCase(),
    config.responsavelTitulo?.toLowerCase(),
    config.responsavelCrea && `registro profissional ${config.responsavelCrea}`,
    config.endereco && `com endereço profissional à ${config.endereco}`,
  ].filter(Boolean);
  return { texto: config.responsavelNome ? partes.join(', ') : '', endereco: config.endereco || '' };
}

export function montarProcuracao(data: ProcuracaoData, config: CompanyConfig = {}): ProcuracaoDoc {
  const outorgado = qualificacaoOutorgado(config);
  return {
    outorganteQualificacao: qualificacaoOutorgante(data),
    outorgadoQualificacaoCompleta: outorgado.texto,
    outorgadoEndereco: outorgado.endereco,
    objeto: data.objetoProcesso?.trim() || PLACEHOLDER,
    cidade: data.cidade?.trim() || cidadePadrao(),
    data: data.dataDocumento ? new Date(data.dataDocumento + 'T12:00:00').toLocaleDateString('pt-BR') : new Date().toLocaleDateString('pt-BR'),
  };
}
