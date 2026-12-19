import { describe, expect, it } from 'vitest';
import { conferirDocumento } from './conferencia';
import type { Client, Process } from '@/lib/types';

const trabalho = { id: 't', objeto: 'Casa', endereco: 'Rua A, 10', clienteId: 'c', tecnico: { units: [] } } as unknown as Process;
const config = { nomeFantasia: 'Escritório X', responsavelNome: 'Ana Lima', responsavelCrea: 'CREA 123' };

describe('conferirDocumento', () => {
  it('tudo preenchido: nada a conferir da empresa', () => {
    const itens = conferirDocumento({ trabalho, tipo: 'procuracao', clientes: [], config, cidade: 'Ilhéus' });
    expect(itens.filter(i => i.onde === 'empresa' || i.onde === 'responsavel')).toEqual([]);
  });

  it('sem responsável é erro e vem primeiro; sem cidade e sem nome da empresa são avisos', () => {
    const itens = conferirDocumento({ trabalho, tipo: 'procuracao', clientes: [], config: {}, cidade: '' });
    expect(itens[0]).toMatchObject({ nivel: 'erro', onde: 'responsavel' });
    expect(itens.map(i => i.onde)).toEqual(expect.arrayContaining(['empresa']));
    expect(itens.filter(i => i.onde === 'empresa')).toHaveLength(2);
  });

  it('registro do responsável só é cobrado nos documentos que levam ART', () => {
    const semCrea = { ...config, responsavelCrea: '' };
    expect(conferirDocumento({ trabalho, tipo: 'memorial', clientes: [], config: semCrea, cidade: 'X' }).some(i => i.texto.includes('CREA'))).toBe(true);
    expect(conferirDocumento({ trabalho, tipo: 'procuracao', clientes: [], config: semCrea, cidade: 'X' }).some(i => i.texto.includes('CREA'))).toBe(false);
  });

  it('qualificação incompleta de quem assina aparece com os campos que faltam', () => {
    const cliente = { id: 'c', nome: 'João Souza', documento: '529.982.247-25', tipo: 'Pessoa física', qualificacao: { nacionalidade: 'brasileiro', estadoCivil: 'Solteiro(a)', profissao: 'pedreiro' }, endereco: { rua: 'Rua B' } } as unknown as Client;
    const itens = conferirDocumento({ trabalho, tipo: 'memorial', cliente, clientes: [cliente], config, cidade: 'X' });
    const p = itens.find(i => i.onde === 'pessoas');
    expect(p?.texto).toBe('Qualificação de João Souza: falta RG.');
  });
});
