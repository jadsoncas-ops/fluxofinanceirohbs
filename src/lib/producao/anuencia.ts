import { AnuenciaData, Client, Process } from '@/lib/types';
import { juntarNomes } from '@/lib/producao/proprietarios';
import { cidadePadrao } from '@/lib/empresa';

const PLACEHOLDER = 'Informação necessária para geração.';

/** Dados iniciais: usa o que já foi salvo neste Trabalho (edição), senão pré-preenche só os dados do
 *  proprietário/imóvel a partir do Trabalho — o declarante é sempre um terceiro (confrontante), nunca o cliente,
 *  então não há como auto-preencher aquela parte. */
export function dadosIniciaisAnuencia(trabalho: Process, cliente: Client | undefined): AnuenciaData {
  if (trabalho.anuencia) return trabalho.anuencia;
  return {
    proprietarioNome: cliente?.nome || undefined,
    imovelEndereco: trabalho.endereco || undefined,
    matricula: trabalho.tecnico?.matricula || undefined,
    cidade: cidadePadrao(),
    comarca: cidadePadrao(),
    dataDocumento: new Date().toISOString().slice(0, 10),
  };
}

export interface AnuenciaDoc {
  /** "Ana, inscrito(a) no CPF sob nº X" (e os demais, juntos com "e"). */
  confrontantes: string;
  /** Quem assina, na ordem. */
  assinantes: { nome: string; cpf: string }[];
  plural: boolean;
  declaranteNome: string;
  declaranteCpf: string;
  proprietarioNome: string;
  imovelEndereco: string;
  matricula: string;
  cartorio: string;
  comarca: string;
  cidade: string;
  data: string;
}

export function montarAnuencia(data: AnuenciaData): AnuenciaDoc {
  const extras = (data.declarantesExtras ?? []).filter(d => d.nome?.trim());
  const todos = [{ nome: data.declaranteNome?.trim() || PLACEHOLDER, cpf: data.declaranteCpf?.trim() || PLACEHOLDER }, ...extras.map(d => ({ nome: d.nome!.trim(), cpf: d.cpf?.trim() || PLACEHOLDER }))];
  return {
    confrontantes: juntarNomes(todos.map(d => `${d.nome}, inscrito(a) no CPF sob nº ${d.cpf}`)),
    assinantes: [{ nome: data.declaranteNome || '', cpf: data.declaranteCpf || '' }, ...extras.map(d => ({ nome: d.nome || '', cpf: d.cpf || '' }))],
    plural: todos.length > 1,
    declaranteNome: data.declaranteNome?.trim() || PLACEHOLDER,
    declaranteCpf: data.declaranteCpf?.trim() || PLACEHOLDER,
    proprietarioNome: data.proprietarioNome?.trim() || PLACEHOLDER,
    imovelEndereco: data.imovelEndereco?.trim() || PLACEHOLDER,
    matricula: data.matricula?.trim() || PLACEHOLDER,
    cartorio: data.cartorio?.trim() || 'Cartório de Registro de Imóveis',
    comarca: data.comarca?.trim() || cidadePadrao(),
    cidade: data.cidade?.trim() || cidadePadrao(),
    data: data.dataDocumento ? new Date(data.dataDocumento + 'T12:00:00').toLocaleDateString('pt-BR') : new Date().toLocaleDateString('pt-BR'),
  };
}
