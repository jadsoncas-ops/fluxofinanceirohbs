import { afterEach, describe, expect, it } from 'vitest';
import {
  MODELOS, blocosDoTexto, camposDesconhecidos, definirModelosDaEmpresa, preencher, textoDoTrecho,
} from '@/lib/documentos/modelos';
import { qualificacaoOutorgado } from '@/lib/producao/procuracao';
import { cidadePadrao, definirConfigDaEmpresa, definirEmpresaAtual, EMPRESA_HBS_ID, nomeDaEmpresa } from '@/lib/empresa';
import { montarMensagemLembreteVencimento } from '@/lib/mensagens';

afterEach(() => {
  definirModelosDaEmpresa(null);
  definirEmpresaAtual(null);
  definirConfigDaEmpresa({});
});

describe('modelos de documento', () => {
  it('preenche campos e marca os que faltam', () => {
    expect(preencher('Imóvel em {{imovel.objeto}}.', { 'imovel.objeto': 'Rua A, 1' })).toBe('Imóvel em Rua A, 1.');
    expect(preencher('CPF {{confrontante.cpf}}', {})).toBe('CPF [CPF do confrontante]');
  });

  it('texto da empresa substitui o padrão só no trecho reescrito', () => {
    definirModelosDaEmpresa({ procuracao: { poderes: 'Poderes amplos em {{imovel.objeto}}.' } });
    expect(textoDoTrecho('procuracao', 'poderes')).toBe('Poderes amplos em {{imovel.objeto}}.');
    expect(textoDoTrecho('procuracao', 'validade')).toContain('até a conclusão');
  });

  it('divide parágrafos, listas numeradas e negrito', () => {
    const b = blocosDoTexto('Primeiro **forte**.\n\n1. Um;\n2. Dois.\n\n- a\n- b');
    expect(b).toHaveLength(3);
    expect(b[0]).toEqual({ tipo: 'paragrafo', partes: [{ texto: 'Primeiro ' }, { texto: 'forte', forte: true }, { texto: '.' }] });
    expect(b[1]).toMatchObject({ tipo: 'lista', numerada: true, itens: [[{ texto: 'Um;' }], [{ texto: 'Dois.' }]] });
    expect(b[2]).toMatchObject({ tipo: 'lista', numerada: false });
  });

  it('acusa campo que não existe no documento', () => {
    expect(camposDesconhecidos('Oi {{cliente.nome}} {{cidade}}', ['cidade'])).toEqual(['cliente.nome']);
  });

  it('todo campo usado nos textos padrão está na lista do trecho', () => {
    for (const m of MODELOS) for (const t of m.trechos) expect(camposDesconhecidos(t.padrao, t.campos)).toEqual([]);
  });
});

describe('dados da empresa nos documentos', () => {
  it('HBS sem qualificação cadastrada mantém a procuração de sempre', () => {
    definirEmpresaAtual(EMPRESA_HBS_ID);
    const o = qualificacaoOutorgado({});
    expect(o.texto).toMatch(/^JÁDSON CASTRO SANTANA, engenheiro civil/);
    expect(cidadePadrao()).toBe('Itabuna');
    expect(nomeDaEmpresa()).toBe('HBS Engenharia');
  });

  it('outra empresa nunca recebe os dados da HBS', () => {
    definirEmpresaAtual('00000000-0000-4000-8000-0000000000b2');
    const o = qualificacaoOutorgado({ responsavelNome: 'Maria Souza', responsavelTitulo: 'Engenheira civil', responsavelCrea: 'CREA-SE 123', endereco: 'Rua A, 10' });
    expect(o.texto).toBe('MARIA SOUZA, engenheira civil, registro profissional CREA-SE 123, com endereço profissional à Rua A, 10');
    expect(o.texto).not.toMatch(/JÁDSON/);
    expect(cidadePadrao()).toBe('');
    definirConfigDaEmpresa({ nomeFantasia: 'Atlântica', cidade: 'Aracaju' });
    expect(cidadePadrao()).toBe('Aracaju');
    const msg = montarMensagemLembreteVencimento({ clienteNome: 'João', itens: [{ descricao: 'Parcela', valor: 100, data: '2026-12-20' }] });
    expect(msg).toContain('equipe da Atlântica');
    expect(msg).not.toContain('HBS');
  });

  it('qualificação cadastrada em Configurações vale para qualquer empresa', () => {
    definirEmpresaAtual(EMPRESA_HBS_ID);
    expect(qualificacaoOutorgado({ contratadoQualificacao: 'Fulano, engenheiro civil, CREA 1.' }).texto).toBe('Fulano, engenheiro civil, CREA 1');
  });
});
