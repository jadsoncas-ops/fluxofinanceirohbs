import { describe, it, expect } from 'vitest';
import { formatarTelefone, telefoneDeTexto, telefoneEmTexto, empresaDaBrasilApi, emTitulo } from '@/lib/clientes/contato';

describe('telefone num campo só', () => {
  it('põe a máscara enquanto digita', () => {
    expect(formatarTelefone('7')).toBe('(7');
    expect(formatarTelefone('73')).toBe('(73');
    expect(formatarTelefone('7399')).toBe('(73) 99');
    expect(formatarTelefone('73999998888')).toBe('(73) 99999-8888');
    expect(formatarTelefone('7332221111')).toBe('(73) 3222-1111');
    expect(formatarTelefone('(73) 99999-8888 ramal')).toBe('(73) 99999-8888');
  });

  it('guarda como DDD e número', () => {
    expect(telefoneDeTexto('(73) 99999-8888')).toEqual({ ddd: '73', numero: '999998888' });
    expect(telefoneDeTexto('99999-8888')).toEqual({ ddd: null, numero: '999998888' });
    expect(telefoneDeTexto('')).toBeNull();
  });

  it('abre o que já estava gravado', () => {
    expect(telefoneEmTexto({ ddd: '73', numero: '999998888' })).toBe('(73) 99999-8888');
    expect(telefoneEmTexto({ ddd: null, numero: '999998888' })).toBe('99999-8888');
    expect(telefoneEmTexto(null)).toBe('');
    // ida e volta não perde nada
    expect(telefoneDeTexto(telefoneEmTexto({ ddd: '71', numero: '32221111' }))).toEqual({ ddd: '71', numero: '32221111' });
  });
});

describe('empresa pelo CNPJ', () => {
  it('converte a resposta da BrasilAPI', () => {
    const e = empresaDaBrasilApi({
      razao_social: 'CONSTRUTORA EXEMPLO LTDA', nome_fantasia: 'EXEMPLO', ddd_telefone_1: '7332221111',
      cep: '45600000', descricao_tipo_de_logradouro: 'AVENIDA', logradouro: 'SETE DE SETEMBRO', numero: '100',
      bairro: 'CENTRO', municipio: 'ITABUNA', uf: 'ba',
    });
    expect(e).toEqual({
      razaoSocial: 'CONSTRUTORA EXEMPLO LTDA', nomeFantasia: 'EXEMPLO', telefone: '(73) 3222-1111', cep: '45600-000',
      rua: 'Avenida Sete de Setembro', numero: '100', bairro: 'Centro', cidade: 'Itabuna', uf: 'BA',
    });
  });

  it('não repete o tipo de rua nem estraga texto já em minúsculas', () => {
    expect(empresaDaBrasilApi({ descricao_tipo_de_logradouro: 'RUA', logradouro: 'RUA DAS FLORES' }).rua).toBe('Rua das Flores');
    expect(emTitulo('Rua Já Escrita')).toBe('Rua Já Escrita');
  });
});

describe('nomes da Receita', () => {
  it('mantém algarismos romanos em maiúsculas', () => {
    expect(emTitulo('QUADRA 5 BLOCO B TORRE I, II, III')).toBe('Quadra 5 Bloco B Torre I, II, III');
    expect(emTitulo('RUA DOM PEDRO II')).toBe('Rua Dom Pedro II');
    expect(emTitulo('RUA IVO DE SOUZA')).toBe('Rua Ivo de Souza');
  });
});
