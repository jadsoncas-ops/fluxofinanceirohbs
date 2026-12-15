import { describe, expect, it } from 'vitest';
import { crc16, montarPixCopiaECola, normalizarChavePix } from '@/lib/financeiro/pix';

/** Lê o BR Code de volta em campos { id: valor }. */
function ler(codigo: string): Record<string, string> {
  const out: Record<string, string> = {};
  let i = 0;
  while (i < codigo.length) {
    const id = codigo.slice(i, i + 2);
    const n = Number(codigo.slice(i + 2, i + 4));
    out[id] = codigo.slice(i + 4, i + 4 + n);
    i += 4 + n;
  }
  return out;
}

describe('Pix copia e cola', () => {
  it('CRC16-CCITT bate com o valor de referência', () => {
    expect(crc16('123456789')).toBe('29B1');
  });

  it('reconhece os tipos de chave', () => {
    expect(normalizarChavePix('47.032.384/0001-98')).toEqual({ chave: '47032384000198', tipo: 'cnpj' });
    expect(normalizarChavePix('123.456.789-09')).toEqual({ chave: '12345678909', tipo: 'cpf' });
    expect(normalizarChavePix('(73) 99118-9164')).toEqual({ chave: '+5573991189164', tipo: 'telefone' });
    expect(normalizarChavePix('Contato@Empresa.com.br')).toEqual({ chave: 'contato@empresa.com.br', tipo: 'email' });
    expect(normalizarChavePix('123e4567-e89b-12d3-a456-426614174000')?.tipo).toBe('aleatoria');
    expect(normalizarChavePix('abc')).toBeNull();
  });

  it('monta o código com valor, nome, cidade e identificador, e o CRC fecha', () => {
    const codigo = montarPixCopiaECola({ chave: 'contato@empresa.com.br', valor: 2450, nome: 'Atlântica Engenharia e Laudos LTDA', cidade: 'São Cristóvão', identificador: 'parc-3/4 abc', descricao: 'Parcela 3 de 4' });
    const c = ler(codigo);
    expect(c['00']).toBe('01');
    expect(c['53']).toBe('986');
    expect(c['54']).toBe('2450.00');
    expect(c['58']).toBe('BR');
    expect(c['59']).toBe('Atlantica Engenharia e La');
    expect(c['60']).toBe('Sao Cristovao');
    expect(ler(c['26'])).toEqual({ '00': 'br.gov.bcb.pix', '01': 'contato@empresa.com.br', '02': 'Parcela 3 de 4' });
    expect(ler(c['62'])).toEqual({ '05': 'parc34abc' });
    expect(codigo.slice(-4)).toBe(crc16(codigo.slice(0, -4)));
  });

  it('sem valor, quem paga digita; chave inválida dá erro claro', () => {
    expect(ler(montarPixCopiaECola({ chave: '12345678909', nome: 'X', cidade: 'Y' }))['54']).toBeUndefined();
    expect(() => montarPixCopiaECola({ chave: 'nada', nome: 'X', cidade: 'Y' })).toThrow(/Chave Pix inválida/);
  });
});

describe('Pix na mensagem de cobrança', () => {
  it('entra quando a empresa tem chave e sai quando não tem', async () => {
    const { definirConfigDaEmpresa } = await import('@/lib/empresa');
    const { montarMensagemLembreteVencimento } = await import('@/lib/mensagens');
    const itens = [{ descricao: 'Parcela 1', valor: 300, data: '2026-12-20' }, { descricao: 'Parcela 2', valor: 200, data: '2026-12-30' }];
    definirConfigDaEmpresa({ razaoSocial: 'Atlântica Engenharia', cidade: 'Aracaju', chavePix: 'contato@atlantica.com.br' });
    const com = montarMensagemLembreteVencimento({ clienteNome: 'Maria', itens });
    expect(com).toContain('Pix copia e cola');
    const codigo = com.split('\n').find(l => l.startsWith('000201'))!;
    expect(ler(codigo)['54']).toBe('500.00');
    expect(montarMensagemLembreteVencimento({ clienteNome: 'Maria', itens, incluirPix: false })).not.toContain('000201');
    definirConfigDaEmpresa({ razaoSocial: 'Atlântica Engenharia' });
    expect(montarMensagemLembreteVencimento({ clienteNome: 'Maria', itens })).not.toContain('Pix copia e cola');
  });
});
