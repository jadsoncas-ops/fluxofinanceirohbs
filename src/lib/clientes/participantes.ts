import { Client, Participante, PapelParticipante, Pessoa } from '@/lib/types';
import { ensurePessoaParaCliente, getClients, getPessoas } from '@/lib/storage';

export const PAPEIS_PARTICIPANTE: PapelParticipante[] = [
  'Contratante', 'Proprietário', 'Coproprietário', 'Representante', 'Participante', 'Assinante', 'Responsável financeiro',
];

/** Como o papel aparece na tela. O valor gravado continua o mesmo. */
const ROTULOS_PAPEL: Partial<Record<PapelParticipante, string>> = {
  Proprietário: 'Dono do imóvel',
  Coproprietário: 'Dono do imóvel',
  Representante: 'Procurador ou representante',
  Assinante: 'Assina os documentos',
  'Responsável financeiro': 'Paga o serviço',
  Participante: 'Outro',
};
export const rotuloDoPapel = (p: PapelParticipante) => ROTULOS_PAPEL[p] ?? p;

export function normalizarDocumento(doc?: string | null): string {
  return (doc || '').replace(/\D/g, '');
}

export type MatchParticipante =
  | { tipo: 'pessoa'; pessoa: Pessoa }
  | { tipo: 'cliente'; client: Client };

/** Procura um cadastro (Pessoa OU Client) com o mesmo documento, antes de criar uma Pessoa nova —
 *  pedido explícito do usuário pra nunca duplicar silenciosamente. Busca nos dois lugares porque um
 *  Client não vira Pessoa automaticamente (só quando alguém o usa como participante em outro
 *  contexto — ver `ensurePessoaParaCliente`). Sem documento digitado, não há o que comparar. */
export function buscarCorrespondenciaPorDocumento(documento: string): MatchParticipante | null {
  const alvo = normalizarDocumento(documento);
  if (!alvo) return null;

  const pessoa = getPessoas().find(p => normalizarDocumento(p.documento) === alvo);
  if (pessoa) return { tipo: 'pessoa', pessoa };

  const client = getClients().find(c => normalizarDocumento(c.documento) === alvo);
  if (client) return { tipo: 'cliente', client };

  return null;
}

/** Sugestões por nome (contém, sem acento/caixa) — só uma lista de apoio quando não há documento
 *  digitado ainda; nunca bloqueia nem seleciona sozinho, é o usuário quem escolhe. */
export function sugerirPorNome(nome: string): MatchParticipante[] {
  const q = nome.trim().toLowerCase();
  if (q.length < 3) return [];
  const pessoas: MatchParticipante[] = getPessoas().filter(p => p.nome.toLowerCase().includes(q)).map(pessoa => ({ tipo: 'pessoa', pessoa }));
  const clientes: MatchParticipante[] = getClients().filter(c => c.nome.toLowerCase().includes(q)).map(client => ({ tipo: 'cliente', client }));
  return [...pessoas, ...clientes].slice(0, 5);
}

/** Resolve uma correspondência escolhida pro id de Pessoa que vai entrar no Participante — cria a
 *  ponte automaticamente se a correspondência for um Client ainda não espelhado. */
export async function pessoaIdDaCorrespondencia(match: MatchParticipante): Promise<string> {
  if (match.tipo === 'pessoa') return match.pessoa.id;
  return (await ensurePessoaParaCliente(match.client.id)).id;
}

export function nomeDaCorrespondencia(match: MatchParticipante): string {
  return match.tipo === 'pessoa' ? match.pessoa.nome : match.client.nome;
}
export function documentoDaCorrespondencia(match: MatchParticipante): string | null | undefined {
  return match.tipo === 'pessoa' ? match.pessoa.documento : match.client.documento;
}

/** Rótulo "nome (papéis)" usado nas listas de participantes já vinculados a um contexto. */
export function resumoParticipante(participante: Participante, nomePessoa: string): string {
  return participante.papeis.length > 0 ? `${nomePessoa} — ${participante.papeis.join(', ')}` : nomePessoa;
}
