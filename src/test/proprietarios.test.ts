import { describe, expect, it } from 'vitest';
import { preencher, textoDoTrecho } from '@/lib/documentos/modelos';
import { montarProcuracao } from '@/lib/producao/procuracao';
import { montarAnuencia } from '@/lib/producao/anuencia';
import { coproprietarios, juntarNomes } from '@/lib/producao/proprietarios';
import type { Client, Participante, Pessoa, Process } from '@/lib/types';

describe('singular e plural nos modelos', () => {
  it('escolhe a forma pelo número de pessoas', () => {
    expect(preencher('[[O dono assina|Os donos assinam]].', {})).toBe('O dono assina.');
    expect(preencher('[[O dono assina|Os donos assinam]].', { plural: 'sim' })).toBe('Os donos assinam.');
  });

  it('procuração com um outorgante sai com o texto de sempre', () => {
    const t = preencher(textoDoTrecho('procuracao', 'poderes'), { 'imovel.objeto': 'Rua A, 1' });
    expect(t).toBe('O OUTORGANTE nomeia e constitui seu bastante procurador o OUTORGADO, conferindo-lhe poderes para representá-lo, exclusivamente, junto à Prefeitura Municipal, no âmbito do processo administrativo referente ao imóvel localizado em Rua A, 1.');
  });

  it('anuência com um confrontante sai com o texto de sempre', () => {
    const d = montarAnuencia({ declaranteNome: 'Ana Lima', declaranteCpf: '111', proprietarioNome: 'João', imovelEndereco: 'Rua B', matricula: '9', cartorio: 'CRI', comarca: 'Itabuna' });
    const t = preencher(textoDoTrecho('declaracao_anuencia', 'corpo'), {
      confrontantes: d.confrontantes, plural: d.plural ? 'sim' : '', 'proprietario.nome': d.proprietarioNome,
      'imovel.endereco': d.imovelEndereco, 'imovel.matricula': d.matricula, cartorio: d.cartorio, comarca: d.comarca,
    });
    expect(t.startsWith('Eu, Ana Lima, inscrito(a) no CPF sob nº 111, na qualidade de confrontante, declaro que estou ciente e anuo à demarcação da área do imóvel de propriedade de João,')).toBe(true);
    expect(t).toContain('Declaro, ainda,');
    expect(t).toContain('firmo a presente.');
  });

  it('anuência com dois confrontantes vai para o plural e os dois assinam', () => {
    const d = montarAnuencia({ declaranteNome: 'Ana Lima', declaranteCpf: '111', declarantesExtras: [{ nome: 'Rui Lima', cpf: '222' }, { nome: '' }] });
    expect(d.plural).toBe(true);
    expect(d.assinantes.map(a => a.nome)).toEqual(['Ana Lima', 'Rui Lima']);
    const t = preencher(textoDoTrecho('declaracao_anuencia', 'corpo'), { confrontantes: d.confrontantes, plural: 'sim' });
    expect(t.startsWith('Nós, Ana Lima, inscrito(a) no CPF sob nº 111 e Rui Lima, inscrito(a) no CPF sob nº 222, na qualidade de confrontantes, declaramos')).toBe(true);
    expect(t).toContain('firmamos a presente.');
  });
});

describe('procuração com mais de um proprietário', () => {
  it('cada outorgante tem qualificação e assinatura', () => {
    const d = montarProcuracao({
      outorganteNome: 'João Silva', outorganteCpf: '111', outorganteEstadoCivil: 'Casado(a)',
      outorgantesExtras: [{ nome: 'Maria Silva', cpf: '222', estadoCivil: 'Casado(a)', conjugeNome: 'João Silva' }, { nome: ' ', cpf: '' }],
    });
    expect(d.plural).toBe(true);
    expect(d.outorgantes.map(o => o.qualificacao)).toEqual(['JOÃO SILVA, casado(a), CPF nº 111.', 'MARIA SILVA, casado(a) com João Silva, CPF nº 222.']);
    expect(d.outorganteQualificacao).toBe('JOÃO SILVA, casado(a), CPF nº 111.');
  });

  it('um outorgante continua singular', () => {
    expect(montarProcuracao({ outorganteNome: 'João' }).plural).toBe(false);
  });
});

describe('coproprietários do trabalho', () => {
  const cliente = { id: 'c1', nome: 'João Silva', documento: '111' } as Client;
  it('junta dados técnicos e participantes, sem repetir nem incluir o cliente', () => {
    const trabalho = { tecnico: { units: [], proprietariosGerais: [{ nome: 'João Silva', cpf: '111' }, { nome: 'Maria Silva', cpf: '222' }] } } as unknown as Process;
    const pessoas = [{ id: 'p1', nome: 'Maria Silva', documento: '222' }, { id: 'p2', nome: 'Pedro Silva', documento: '333', qualificacao: { profissao: 'professor' } }] as Pessoa[];
    const participantes = [
      { id: 'x1', pessoaId: 'p1', contextoTipo: 'cliente', contextoId: 'c1', papeis: ['Coproprietário'] },
      { id: 'x2', pessoaId: 'p2', contextoTipo: 'cliente', contextoId: 'c1', papeis: ['Proprietário'] },
      { id: 'x3', pessoaId: 'p2', contextoTipo: 'cliente', contextoId: 'outro', papeis: ['Proprietário'] },
    ] as Participante[];
    const r = coproprietarios(trabalho, cliente, participantes, pessoas);
    expect(r.map(p => p.nome)).toEqual(['Maria Silva', 'Pedro Silva']);
    expect(r[1].profissao).toBe('professor');
  });

  it('junta nomes em português', () => {
    expect(juntarNomes(['A'])).toBe('A');
    expect(juntarNomes(['A', 'B'])).toBe('A e B');
    expect(juntarNomes(['A', 'B', 'C', ''])).toBe('A, B e C');
  });
});
