import { afterEach, describe, expect, it } from 'vitest';
import {
  catalogoDeServicos, definirServicosDaEmpresa, nomesDeServicos, tipoDoTrabalho, TIPOS_SERVICO_PADRAO, TIPO_GENERICO,
} from '@/lib/trabalhos/tiposServico';
import { documentosPadraoDoServico } from '@/lib/producao/checklist';
import { resumoTrabalho } from '@/lib/trabalhos/fluxo';
import type { Process } from '@/lib/types';

const projeto = TIPOS_SERVICO_PADRAO.find(t => t.id === 'projeto')!;

afterEach(() => definirServicosDaEmpresa(null));

describe('catálogo de serviços da empresa', () => {
  it('sem nada gravado, vale o padrão do código', () => {
    expect(catalogoDeServicos().map(s => s.id)).toEqual(TIPOS_SERVICO_PADRAO.map(s => s.id));
    expect(nomesDeServicos()).toContain('Consultoria');
    expect(documentosPadraoDoServico('Projeto arquitetônico')).toEqual(['procuracao', 'memorial']);
  });

  it('serviço próprio aparece na lista e define etapas e documentos', () => {
    definirServicosDaEmpresa({ servicos: [{ id: 'servico-alvara', nome: 'Alvará de construção', etapas: projeto.etapas, documentos: ['memorial'] }] });
    expect(nomesDeServicos()).toContain('Alvará de construção');
    expect(tipoDoTrabalho('alvara de construcao').id).toBe('servico-alvara');
    expect(documentosPadraoDoServico('Alvará de construção')).toEqual(['memorial']);
    expect(catalogoDeServicos().find(s => s.id === 'servico-alvara')?.personalizado).toBe(true);
  });

  it('padrão renomeado continua achado pelo nome antigo', () => {
    definirServicosDaEmpresa({ servicos: [{ ...projeto, nome: 'Projeto e alvará', nomesAnteriores: ['Projeto arquitetônico'] }] });
    expect(tipoDoTrabalho('Projeto arquitetônico').nome).toBe('Projeto e alvará');
    expect(documentosPadraoDoServico('Projeto arquitetônico')).toEqual(['procuracao', 'memorial']);
    expect(nomesDeServicos()).not.toContain('Projeto arquitetônico');
  });

  it('oculto sai da lista de novo trabalho, mas os trabalhos existentes continuam com ele', () => {
    definirServicosDaEmpresa({ servicos: [{ ...projeto, oculto: true }] });
    expect(nomesDeServicos()).not.toContain('Projeto arquitetônico');
    expect(tipoDoTrabalho('Projeto arquitetônico').id).toBe('projeto');
  });

  it('nome desconhecido usa o fluxo genérico', () => {
    expect(tipoDoTrabalho('Qualquer coisa')).toBe(TIPO_GENERICO);
  });

  it('etapa removida do serviço não quebra o trabalho que estava nela', () => {
    const trabalho = { id: 't1', etapa: 'Tramitando prefeitura', tipoTrabalho: 'Projeto arquitetônico', tecnico: { fluxo: { etapaAtual: 'estudo' } } } as unknown as Process;
    definirServicosDaEmpresa({ servicos: [{ ...projeto, etapas: projeto.etapas.filter(e => e.id !== 'estudo') }] });
    const r = resumoTrabalho({ trabalho, documentos: [], transacoes: [], tarefas: [], hoje: '2026-12-15' });
    expect(r.etapaAtual?.id).toBe('prefeitura');
  });
});
