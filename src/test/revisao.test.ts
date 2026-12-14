import { describe, it, expect } from 'vitest';
import { revisarDocumento, cpfValido } from '@/lib/producao/revisao';
import { Process, Unidade } from '@/lib/types';

const unidade = (nome: string, areaPrivativa: number, extra: Partial<Unidade> = {}): Unidade => ({
  id: nome, pavimento: 'Térreo', nome, tipo: 'Apartamento', banheiros: 1, areaPrivativa, areaGaragem: 0, areaComum: 22.3066, ...extra,
});

// Edifício Sousa como está no app — deve passar limpo.
const sousa = (): Process => ({
  id: 't1', clienteId: 'c1', objeto: 'Edifício Sousa', status: 'Em andamento', notas: [], createdAt: 0, updatedAt: 0,
  endereco: 'Rua Marquês de Pombal, 42',
  tecnico: {
    art: 'BA20251272153', terreno: 106.79,
    proprietariosGerais: [{ nome: 'José Alfredo Santos de Souza', cpf: '00930197500' }, { nome: 'Ana Maria dos Santos Sousa', cpf: '13210769591' }],
    units: [unidade('Ap01', 80.36), unidade('Ap101', 96.11, { pavimento: '1º Andar', areaGaragem: 18.36 }), unidade('Ap201', 50.62, { pavimento: '2º Andar' })],
  },
} as unknown as Process);

describe('revisão automática do documento', () => {
  it('valida CPF pelo dígito verificador', () => {
    expect(cpfValido('009.301.975-00')).toBe(true);
    expect(cpfValido('132.107.695-91')).toBe(true);
    expect(cpfValido('132.107.695-92')).toBe(false);
    expect(cpfValido('111.111.111-11')).toBe(false);
  });

  it('memorial do Edifício Sousa passa sem apontamentos', () => {
    expect(revisarDocumento(sousa(), 'memorial')).toEqual([]);
  });

  it('aponta CPF errado, unidade zerada, nome repetido e ART em branco', () => {
    const t = sousa();
    t.tecnico!.art = '';
    t.tecnico!.proprietariosGerais![1].cpf = '13210769592';
    t.tecnico!.units.push(unidade('Ap01', 0));
    const textos = revisarDocumento(t, 'memorial').map(p => `${p.nivel}: ${p.texto}`);
    expect(textos).toEqual([
      'aviso: Número da ART/RRT em branco.',
      'erro: CPF inválido para Ana Maria dos Santos Sousa: 13210769592.',
      'erro: Ap01: área privativa zerada.',
      'erro: Nome de unidade repetido: "Ap01" aparece 2 vezes.',
    ]);
  });

  it('aponta fração que não fecha 100% por ajuste manual', () => {
    const t = sousa();
    t.tecnico!.quadroFracaoOverrides = { Ap01: { fracaoPct: 33 } };
    expect(revisarDocumento(t, 'memorial').some(p => p.texto.startsWith('As frações ideais somam'))).toBe(true);
  });

  it('procuração não cobra unidades nem fração', () => {
    const t = sousa();
    t.tecnico!.units = [];
    expect(revisarDocumento(t, 'procuracao')).toEqual([]);
  });
});
