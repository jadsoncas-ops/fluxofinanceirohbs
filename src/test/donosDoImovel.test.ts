import { describe, expect, it } from 'vitest';
import { clienteComoDono, completarDonos, coproprietarios, donoDaPessoa, donosDoCadastro, donosParaOTrabalho } from '@/lib/producao/proprietarios';
import { pessoaComDados } from '@/lib/clientes/proprietarios';
import { conjugeParaAssinatura, proprietariosDoTrabalho, qualificacoesComConjuge } from '@/lib/producao/documentoShared';
import type { Client, Participante, Pessoa, Process } from '@/lib/types';

const cliente = { id: 'c1', nome: 'João Silva', documento: '111.111.111-11', createdAt: 1, qualificacao: { estadoCivil: 'Casado(a)', regimeBens: 'Comunhão Parcial de Bens', profissao: 'pedreiro', conjuge: { nome: 'Ana Silva', cpf: '9', assina: true } } } as Client;
const maria = { id: 'p1', nome: 'Maria Silva', documento: '222.222.222-22', qualificacao: { profissao: 'professora', rg: '5' }, createdAt: 1, updatedAt: 1 } as Pessoa;
const vinculo = (pessoaId: string, papel = 'Coproprietário', contextoId = 'c1') => ({ id: pessoaId + papel, pessoaId, contextoTipo: 'cliente', contextoId, papeis: [papel], createdAt: 1 }) as Participante;

describe('donos no cadastro do cliente', () => {
  it('lê só quem é dono, sem o próprio cliente e sem repetir', () => {
    const eu = { ...maria, id: 'p2', nome: 'Joao S.', documento: '11111111111' };
    const r = donosDoCadastro(cliente, [vinculo('p1'), vinculo('p1', 'Proprietário'), vinculo('p2'), vinculo('p1', 'Assinante'), vinculo('p1', 'Proprietário', 'outro')], [maria, eu]);
    expect(r.map(d => d.nome)).toEqual(['Maria Silva']);
  });

  it('quem também é cliente usa os dados da ficha de cliente', () => {
    const c = { id: 'c2', nome: 'Maria Silva', documento: '222.222.222-22', qualificacao: { profissao: 'diretora' } } as Client;
    expect(donoDaPessoa({ ...maria, clienteId: 'c2' }, [c])).toMatchObject({ profissao: 'diretora', rg: '5' });
  });

  it('editar não apaga o que o formulário não mostra', () => {
    const atual = { ...maria, telefone: { ddd: '73', numero: '9' }, endereco: { rua: 'Rua A', numero: '1', bairro: null, cidade: 'Itabuna', estado: 'BA' } } as Pessoa;
    const nova = pessoaComDados(atual, { ...donoDaPessoa(atual), profissao: 'juíza' }, 'p1', 2);
    expect(nova.telefone).toEqual(atual.telefone);
    expect(nova.endereco).toEqual(atual.endereco);
    expect(nova.qualificacao?.profissao).toBe('juíza');
  });
});

describe('donos de cada trabalho', () => {
  it('só o cliente: não guarda lista; com outro dono, ou sem o cliente, guarda', () => {
    const eu = clienteComoDono(cliente), m = donoDaPessoa(maria);
    expect(donosParaOTrabalho([eu], cliente)).toBeUndefined();
    expect(donosParaOTrabalho([eu, m], cliente)).toHaveLength(2);
    expect(donosParaOTrabalho([m], cliente)).toEqual([m]);
  });

  it('o cliente na lista continua com a qualificação da ficha e o cônjuge assinando', () => {
    const so = { tecnico: { units: [] } } as unknown as Process;
    const dois = { tecnico: { units: [], proprietariosGerais: [clienteComoDono(cliente), donoDaPessoa(maria)] } } as unknown as Process;
    const texto = (t: Process) => qualificacoesComConjuge(proprietariosDoTrabalho(t, cliente), [cliente]);
    expect(texto(dois)[0]).toBe(texto(so)[0]);
    expect(texto(dois)[1]).toContain('professora');
    expect(conjugeParaAssinatura(proprietariosDoTrabalho(dois, cliente)[0].cpf, [cliente])?.nome).toBe('Ana Silva');
  });

  it('completar só preenche o que está em branco e não inclui ninguém', () => {
    const r = completarDonos([{ nome: 'Maria Silva', cpf: '', profissao: 'médica' }, { nome: '', cpf: '' }], [donoDaPessoa(maria)]);
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({ cpf: '222.222.222-22', profissao: 'médica', rg: '5' });
  });

  it('procuração: dados do trabalho primeiro, cadastro completa', () => {
    const t = { tecnico: { units: [], proprietariosGerais: [{ nome: 'Maria Silva', cpf: '22222222222', profissao: 'médica' }] } } as unknown as Process;
    const r = coproprietarios(t, cliente, [vinculo('p1')], [maria]);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ profissao: 'médica', rg: '5' });
  });
});
