import { describe, expect, it } from 'vitest';
import { limparTexto } from '@/lib/monitoramento';

describe('monitoramento não envia dados pessoais', () => {
  it('apaga e-mail, CPF, CNPJ, telefone, valores e tokens', () => {
    const t = limparTexto('Falha ao salvar maria@exemplo.com.br CPF 123.456.789-09 CNPJ 12.345.678/0001-90 tel (73) 99999-1234 valor R$ 2.500,00 jwt eyJhbGci.eyJzdWIi.c2ln');
    expect(t).toBe('Falha ao salvar [e-mail] CPF [cpf] CNPJ [cnpj] tel [telefone] valor R$ [valor] jwt [token]');
  });
  it('mantém o texto técnico', () => {
    expect(limparTexto("Cannot read properties of undefined (reading 'nome')")).toBe("Cannot read properties of undefined (reading 'nome')");
  });
});
