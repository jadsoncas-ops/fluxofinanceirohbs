import type { Client, Contrato, PapelParticipante, Participante, Pessoa, ProprietarioGeral } from '@/lib/types';
import {
  addParticipante, addPessoa, getClients, getParticipantes, getPessoa, getPessoas, getProcesses, removeParticipante, updateParticipante, updatePessoa,
} from '@/lib/storage';
import { donoDaPessoa, donosDoCadastro, ehPapelDeDono, enderecoEmTexto, mesmoDono } from '@/lib/producao/proprietarios';
import { pessoaIdDaCorrespondencia, type MatchParticipante } from './participantes';

/** Um dono em edição. `key` é o id do participante quando ele já está gravado. */
export interface DonoDraft {
  key: string;
  pessoaId?: string;
  /** Cadastro com o mesmo CPF, escolhido por quem digitou: reaproveita em vez de duplicar. */
  cadastro?: MatchParticipante;
  papeis: PapelParticipante[];
  dados: ProprietarioGeral;
}

/** Quem também é cliente tem os dados no cadastro de cliente: aqui só se vê, não se edita. */
export function ehClienteCadastrado(d: DonoDraft): boolean {
  if (d.cadastro) return d.cadastro.tipo === 'cliente' || !!d.cadastro.pessoa.clienteId;
  return !!(d.pessoaId && getPessoa(d.pessoaId)?.clienteId);
}

export function dadosDoCadastro(m: MatchParticipante): ProprietarioGeral {
  return m.tipo === 'pessoa'
    ? donoDaPessoa(m.pessoa, getClients())
    : donoDaPessoa({ ...m.client, updatedAt: m.client.createdAt } as Pessoa);
}

export function donosEmEdicao(clienteId: string): DonoDraft[] {
  return getParticipantes('cliente', clienteId).filter(p => p.papeis.some(ehPapelDeDono)).map(p => {
    const pessoa = getPessoa(p.pessoaId);
    return { key: p.id, pessoaId: p.pessoaId, papeis: p.papeis, dados: pessoa ? donoDaPessoa(pessoa, getClients()) : { nome: 'Pessoa', cpf: '' } };
  });
}

export function outrosDonos(cliente: Client | undefined): ProprietarioGeral[] {
  return donosDoCadastro(cliente, getParticipantes(), getPessoas(), getClients());
}

/** Donos do imóvel que não assinam o contrato: só sugestão, porque nem todo dono contrata. */
export function donosForaDoContrato(contrato: Contrato): ProprietarioGeral[] {
  const cliente = getClients().find(c => c.id === contrato.clienteId);
  // A lista do trabalho vale mais: ela diz quem são os donos deste imóvel.
  const doTrabalho = contrato.trabalhoId ? getProcesses().find(p => p.id === contrato.trabalhoId)?.tecnico?.proprietariosGerais?.filter(p => p.nome.trim()) : undefined;
  const jaAssinam = [{ nome: cliente?.nome || '', cpf: cliente?.documento }, ...(contrato.contratantesAdicionais || []).map(a => ({ nome: a.nome, cpf: a.documento }))];
  return (doTrabalho?.length ? doTrabalho : outrosDonos(cliente)).filter(d => !jaAssinam.some(a => mesmoDono(a, d)));
}

/** Põe os dados do formulário na pessoa sem perder o que o formulário não mostra (CPF do cônjuge, regime, telefone). */
export function pessoaComDados(atual: Pessoa | undefined, d: ProprietarioGeral, id: string, agora: number, clienteEndereco?: Client['endereco']): Pessoa {
  const t = (v?: string) => v?.trim() || undefined;
  const texto = t(d.endereco);
  const endereco = !texto ? null
    : texto === enderecoEmTexto(atual?.endereco) ? atual!.endereco
      : texto === enderecoEmTexto(clienteEndereco) ? clienteEndereco
        : { rua: texto, numero: null, bairro: null, cidade: null, estado: null };
  const conjuge = t(d.conjugeNome) ? { ...(atual?.qualificacao?.conjuge?.nome === t(d.conjugeNome) ? atual?.qualificacao?.conjuge : {}), nome: t(d.conjugeNome) } : null;
  return {
    ...atual, id, nome: d.nome.trim(), documento: t(d.cpf) ?? null, endereco,
    qualificacao: { ...atual?.qualificacao, nacionalidade: t(d.nacionalidade), estadoCivil: d.estadoCivil || undefined, profissao: t(d.profissao), rg: t(d.rg), conjuge },
    createdAt: atual?.createdAt ?? agora, updatedAt: agora,
  };
}

/** Grava um dono no cadastro do cliente. Espera a pessoa antes do vínculo (o banco exige essa ordem). */
export async function salvarDono(clienteId: string, d: DonoDraft, clienteEndereco?: Client['endereco']): Promise<void> {
  const agora = Date.now();
  let pessoaId = d.pessoaId;
  if (!pessoaId && d.cadastro) pessoaId = await pessoaIdDaCorrespondencia(d.cadastro);
  if (!pessoaId) {
    pessoaId = crypto.randomUUID();
    await addPessoa(pessoaComDados(undefined, d.dados, pessoaId, agora, clienteEndereco));
  } else {
    const atual = getPessoa(pessoaId);
    if (atual && !atual.clienteId) {
      const nova = pessoaComDados(atual, d.dados, pessoaId, agora, clienteEndereco);
      if (JSON.stringify(donoDaPessoa(nova)) !== JSON.stringify(donoDaPessoa(atual))) updatePessoa(nova);
    }
  }
  if (!getParticipantes('cliente', clienteId).some(p => p.id === d.key)) {
    addParticipante({ id: d.key, pessoaId, contextoTipo: 'cliente', contextoId: clienteId, papeis: d.papeis, createdAt: agora });
  }
}

/** Deixa de ser dono. Se a pessoa tem outro papel (ex.: assinante), o vínculo continua com ele. */
export function removerDono(p: Participante): void {
  const papeis = p.papeis.filter(x => !ehPapelDeDono(x));
  if (papeis.length) updateParticipante({ ...p, papeis });
  else removeParticipante(p.id);
}

/** Leva a lista do formulário para o cadastro: grava novos e alterados e tira quem saiu. */
export async function sincronizarDonos(clienteId: string, lista: DonoDraft[], clienteEndereco?: Client['endereco']): Promise<void> {
  const ficam = new Set(lista.map(d => d.key));
  getParticipantes('cliente', clienteId).filter(p => p.papeis.some(ehPapelDeDono) && !ficam.has(p.id)).forEach(removerDono);
  for (const d of lista) await salvarDono(clienteId, d, clienteEndereco);
}
