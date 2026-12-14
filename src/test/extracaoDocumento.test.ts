import { describe, it, expect } from 'vitest';
import { proporMudancas, aplicarMudancas, numeroBr } from '@/lib/producao/extracaoDocumento';
import { Process } from '@/lib/types';

const trabalho = (): Process => ({
  id: 't1', clienteId: 'c1', objeto: 'Edifício Sousa', status: 'Em andamento', notas: [], createdAt: 0, updatedAt: 0,
  endereco: 'Rua A, 1',
  tecnico: {
    terreno: 106.79,
    proprietariosGerais: [{ nome: 'José Alfredo', cpf: '00930197500' }],
    units: [{ id: 'u1', pavimento: 'Térreo', nome: 'Ap01', tipo: 'Apartamento', banheiros: 1, areaPrivativa: 80.36, areaGaragem: 0, areaComum: 22.3066 }],
  },
} as unknown as Process);

// Como a IA costuma devolver: números como texto com vírgula, CPF com pontuação, nomes com caixa diferente.
const lido = {
  endereco: 'Rua Marquês de Pombal, 42, Santo Antônio - Itabuna - BA',
  terreno: '106,79',
  art: 'BA20251272153',
  proprietarios: [{ nome: 'José Alfredo', cpf: '009.301.975-00' }, { nome: 'Ana Maria', cpf: '132.107.695-91' }, { nome: 'Sem CPF', cpf: '' }],
  unidades: [
    { nome: 'AP01', areaPrivativa: '80,36', areaComum: 22.3066, comodos: '02 quartos, sala' },
    { nome: 'Ap101', pavimento: '1º Andar', areaPrivativa: 96.11, areaGaragem: '18,36', banheiros: 2 },
  ],
};

describe('leitura de documento → dados técnicos', () => {
  it('entende número brasileiro', () => {
    expect(numeroBr('1.234,56')).toBe(1234.56);
    expect(numeroBr('80,36 m²')).toBe(80.36);
    expect(numeroBr(18.36)).toBe(18.36);
    expect(numeroBr('abc')).toBeUndefined();
  });

  it('propõe só o que muda', () => {
    const chaves = proporMudancas(trabalho(), lido).map(m => m.chave);
    expect(chaves).toEqual(['endereco', 'art', 'proprietario:13210769591', 'unidade:AP01:comodos', 'unidade:Ap101']);
  });

  it('aplica só o que foi escolhido, sem mexer no resto', () => {
    const t = aplicarMudancas(trabalho(), lido, new Set(['art', 'unidade:Ap101', 'proprietario:13210769591']));
    expect(t.endereco).toBe('Rua A, 1');
    expect(t.tecnico?.art).toBe('BA20251272153');
    expect(t.tecnico?.proprietariosGerais?.map(p => p.cpf)).toEqual(['00930197500', '13210769591']);
    const ap101 = t.tecnico!.units.find(u => u.nome === 'Ap101')!;
    expect([ap101.pavimento, ap101.areaPrivativa, ap101.areaGaragem, ap101.banheiros]).toEqual(['1º Andar', 96.11, 18.36, 2]);
    expect(t.tecnico!.units.find(u => u.nome === 'Ap01')!.comodos).toBeUndefined();
  });

  it('não troca 22,3066 por 22,31 (mesmo número com menos casas)', () => {
    const chaves = proporMudancas(trabalho(), { terreno: '106,8', unidades: [{ nome: 'Ap01', areaComum: '22,31', areaPrivativa: '80,4' }] }).map(m => m.chave);
    expect(chaves).toEqual([]);
    expect(proporMudancas(trabalho(), { unidades: [{ nome: 'Ap01', areaComum: '22,32' }] }).map(m => m.chave)).toEqual(['unidade:Ap01:areaComum']);
  });

  it('ignora lixo da IA sem quebrar', () => {
    expect(proporMudancas(trabalho(), { unidades: 'x', proprietarios: [null], terreno: 'n/d' } as never)).toEqual([]);
  });
});
