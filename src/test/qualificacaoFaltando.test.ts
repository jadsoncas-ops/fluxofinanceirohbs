import { describe, it, expect } from 'vitest';
import { Client, Process } from '@/lib/types';
import { pessoasIncompletas, clienteComQualificacao, trabalhoComQualificacao } from '@/lib/producao/qualificacaoFaltando';
import { qualificacoesComConjuge, proprietariosDoTrabalho } from '@/lib/producao/documentoShared';

const cliente = (x: Partial<Client> = {}): Client => ({ id: 'c1', nome: 'Ana Souza', documento: '529.982.247-25', tipo: 'Pessoa física', createdAt: 0, ...x } as Client);
const trabalho = (x: Partial<Process> = {}): Process => ({ id: 't1', clienteId: 'c1', objeto: 'Casa', tecnico: { units: [] }, ...x } as unknown as Process);

describe('pessoas sem qualificação completa', () => {
  it('cliente sem nada: pede tudo, menos cônjuge', () => {
    const c = cliente();
    const r = pessoasIncompletas(trabalho(), c, [c], 'memorial');
    expect(r).toHaveLength(1);
    expect(r[0].fonte).toEqual({ tipo: 'cliente', clienteId: 'c1' });
    expect(r[0].faltando).toEqual(['nacionalidade', 'estadoCivil', 'profissao', 'rg', 'endereco']);
  });

  it('casado sem nome do cônjuge pede o cônjuge', () => {
    const c = cliente({ qualificacao: { nacionalidade: 'brasileira', estadoCivil: 'Casado(a)', profissao: 'médica', rg: '123' }, endereco: { rua: 'Rua 1', numero: null, bairro: null, cidade: 'Goiânia', estado: 'GO' } });
    expect(pessoasIncompletas(trabalho(), c, [c], 'memorial')[0].faltando).toEqual(['conjugeNome']);
  });

  it('completo, empresa ou documento que não qualifica: nada a pedir', () => {
    const ok = cliente({ qualificacao: { nacionalidade: 'brasileira', estadoCivil: 'Solteiro(a)', profissao: 'médica', rg: '123' }, endereco: { rua: 'Rua 1', numero: null, bairro: null, cidade: 'Goiânia', estado: 'GO' } });
    expect(pessoasIncompletas(trabalho(), ok, [ok], 'memorial')).toEqual([]);
    const pj = cliente({ documento: '11.222.333/0001-81', tipo: 'Pessoa jurídica' });
    expect(pessoasIncompletas(trabalho(), pj, [pj], 'memorial')).toEqual([]);
    expect(pessoasIncompletas(trabalho(), cliente(), [cliente()], 'carta_reforma')).toEqual([]);
  });

  it('proprietário só no trabalho grava no trabalho; com cadastro, grava no cadastro', () => {
    const c = cliente();
    const t = trabalho({ tecnico: { units: [], proprietariosGerais: [{ nome: 'Ana Souza', cpf: '529.982.247-25' }, { nome: 'Bruno Lima', cpf: '111.444.777-35' }] } } as Partial<Process>);
    const r = pessoasIncompletas(t, c, [c], 'convencao');
    expect(r.map(p => p.fonte)).toEqual([{ tipo: 'cliente', clienteId: 'c1' }, { tipo: 'trabalho', indice: 1 }]);
  });

  it('o que foi gravado entra na frase do documento', () => {
    const c = clienteComQualificacao(cliente(), { nacionalidade: 'brasileira', estadoCivil: 'Casado(a)', conjugeNome: 'Carlos Souza', profissao: 'médica', rg: '123 SSP/GO', rua: 'Rua 10, 50', cidade: 'Goiânia', estado: 'go' });
    expect(c.endereco?.estado).toBe('GO');
    const [frase] = qualificacoesComConjuge(proprietariosDoTrabalho(trabalho(), c), [c]);
    expect(frase).toContain('casado(a) com Carlos Souza');
    expect(frase).toContain('RG nº 123 SSP/GO');
    expect(frase).toContain('residente e domiciliado(a) em Rua 10, 50, Goiânia, GO');
    expect(pessoasIncompletas(trabalho(), c, [c], 'memorial')).toEqual([]);
  });

  it('não apaga o que já existia', () => {
    const c = clienteComQualificacao(cliente({ qualificacao: { rg: '999' }, endereco: { rua: 'Rua A', numero: '1', bairro: 'Centro', cidade: 'Anápolis', estado: 'GO' } }), { rg: '123', profissao: 'médica' });
    expect(c.qualificacao?.rg).toBe('999');
    expect(c.endereco?.numero).toBe('1');
    const t = trabalhoComQualificacao(trabalho({ tecnico: { units: [], proprietariosGerais: [{ nome: 'B', cpf: '1', rg: '7' }] } } as Partial<Process>), 0, { rg: '8', endereco: 'Rua X' });
    expect(t.tecnico?.proprietariosGerais?.[0]).toMatchObject({ rg: '7', endereco: 'Rua X' });
  });
});
