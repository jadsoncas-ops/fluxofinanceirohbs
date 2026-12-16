/**
 * Mais de um proprietário. Os donos ficam no cadastro do cliente (participantes com papel
 * Proprietário ou Coproprietário) e cada trabalho guarda a sua própria lista em
 * tecnico.proprietariosGerais, porque o mesmo cliente pode ter imóveis com donos diferentes.
 */
import type { Client, PapelParticipante, Participante, Pessoa, Process, ProprietarioGeral, RequerenteAdicional } from '@/lib/types';
import { mesmoProprietario } from './requerimentoAverbacao';

export const ehPapelDeDono = (p: PapelParticipante) => p === 'Proprietário' || p === 'Coproprietário';

export const mesmoDono = (a: { nome: string; cpf?: string | null }, b: { nome: string; cpf?: string | null }) =>
  mesmoProprietario({ nome: a.nome, documento: a.cpf || undefined }, { nome: b.nome, documento: b.cpf || undefined });

export function enderecoEmTexto(e: Client['endereco']): string {
  return e ? [e.rua, e.numero, e.complemento, e.bairro, e.cidade, e.estado].filter(Boolean).join(', ') : '';
}

/** Copia para `a` só o que está vazio nela. */
function completar(a: ProprietarioGeral, b: ProprietarioGeral): ProprietarioGeral {
  const out = { ...a } as Record<string, unknown>;
  for (const [k, v] of Object.entries(b)) if (v && !out[k]) out[k] = v;
  return out as unknown as ProprietarioGeral;
}

/** Qualificação de uma pessoa do cadastro. Quando ela também é cliente, o cadastro do cliente manda. */
export function donoDaPessoa(p: Pessoa, clientes: Client[] = []): ProprietarioGeral {
  const dados = (x: Pick<Client, 'nome' | 'documento' | 'qualificacao' | 'endereco'>): ProprietarioGeral => ({
    nome: x.nome, cpf: x.documento || '',
    nacionalidade: x.qualificacao?.nacionalidade, estadoCivil: x.qualificacao?.estadoCivil, conjugeNome: x.qualificacao?.conjuge?.nome,
    profissao: x.qualificacao?.profissao, rg: x.qualificacao?.rg, endereco: enderecoEmTexto(x.endereco) || undefined,
  });
  const c = p.clienteId ? clientes.find(x => x.id === p.clienteId) : undefined;
  return c ? completar(dados(c), dados(p)) : dados(p);
}

/** Os outros donos guardados no cadastro do cliente, sem ele próprio e sem repetir pessoa. */
export function donosDoCadastro(cliente: Client | undefined, participantes: Participante[], pessoas: Pessoa[], clientes: Client[] = []): ProprietarioGeral[] {
  if (!cliente) return [];
  const eu = { nome: cliente.nome, cpf: cliente.documento };
  const out: ProprietarioGeral[] = [];
  for (const x of participantes) {
    if (x.contextoTipo !== 'cliente' || x.contextoId !== cliente.id || !x.papeis.some(ehPapelDeDono)) continue;
    const p = pessoas.find(y => y.id === x.pessoaId);
    if (!p?.nome.trim()) continue;
    const dono = donoDaPessoa(p, clientes);
    if (!mesmoDono(dono, eu) && !out.some(o => mesmoDono(o, dono))) out.push(dono);
  }
  return out;
}

/** O cliente como 1º dono: só nome e CPF, porque os documentos já leem a qualificação (e o cônjuge) no cadastro dele. */
export const clienteComoDono = (c: Pick<Client, 'nome' | 'documento'>): ProprietarioGeral => ({ nome: c.nome, cpf: c.documento || '' });

/** Lista que o trabalho guarda. Só o cliente = nada a guardar: os documentos já o usam como único dono. */
export function donosParaOTrabalho(escolhidos: ProprietarioGeral[], cliente: Pick<Client, 'nome' | 'documento'>): ProprietarioGeral[] | undefined {
  const lista = escolhidos.filter(p => p.nome.trim());
  return !lista.length || (lista.length === 1 && mesmoDono(lista[0], clienteComoDono(cliente))) ? undefined : lista;
}

/** Completa os campos vazios de quem já está na lista. Nunca troca o que foi digitado nem inclui ninguém. */
export function completarDonos(atuais: ProprietarioGeral[], cadastro: ProprietarioGeral[]): ProprietarioGeral[] {
  return atuais.map(a => {
    const c = a.nome.trim() ? cadastro.find(x => mesmoDono(x, a)) : undefined;
    return c ? completar(a, c) : a;
  });
}

export function donoComoContratante({ cpf, ...p }: ProprietarioGeral): RequerenteAdicional {
  return { ...p, documento: cpf || undefined };
}

/** Coproprietários de um trabalho: os dados técnicos dele primeiro, depois o cadastro do cliente (que
 *  completa o que faltar). O cliente fica de fora: ele já é o primeiro proprietário. */
export function coproprietarios(trabalho: Process, cliente: Client | undefined, participantes: Participante[], pessoas: Pessoa[], clientes: Client[] = []): ProprietarioGeral[] {
  const out: ProprietarioGeral[] = [];
  const cadastro = donosDoCadastro(cliente, participantes, pessoas, clientes);
  for (const p of [...completarDonos(trabalho.tecnico?.proprietariosGerais ?? [], cadastro), ...cadastro]) {
    if (!p.nome.trim() || (cliente && mesmoDono(p, { nome: cliente.nome, cpf: cliente.documento })) || out.some(o => mesmoDono(o, p))) continue;
    out.push({ ...p });
  }
  return out;
}

/** "A", "A e B", "A, B e C". */
export function juntarNomes(nomes: string[]): string {
  const n = nomes.map(v => v.trim()).filter(Boolean);
  if (n.length <= 1) return n[0] ?? '';
  return `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}`;
}
