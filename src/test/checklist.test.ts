import { describe, it, expect } from 'vitest';
import { montarChecklist, ajustarChecklist, proximoDocumento, documentosPadraoDoServico } from '@/lib/producao/checklist';
import { DocumentRecord, Process } from '@/lib/types';

const trabalho = (extra: Partial<Process> = {}): Process => ({
  id: 't1', clienteId: 'c1', objeto: 'Edifício', status: 'Em andamento', notas: [], createdAt: 0, updatedAt: 0,
  tipoTrabalho: 'Regularização de imóvel', ...extra,
} as Process);

const doc = (tipoTecnico: DocumentRecord['tipoTecnico'], situacao: DocumentRecord['situacao']): DocumentRecord => ({
  id: `d-${tipoTecnico}`, nome: 'x', processId: 't1', clienteId: 'c1', tipoTecnico, situacao, versao: '1', createdAt: 0, updatedAt: 0,
} as DocumentRecord);

describe('checklist de documentos do trabalho', () => {
  it('usa a lista padrão do tipo de serviço, ignorando acento e caixa', () => {
    expect(documentosPadraoDoServico('regularizacao de imovel')).toEqual(['procuracao', 'memorial', 'laudo', 'requerimento_averbacao']);
    expect(documentosPadraoDoServico('Consultoria')).toEqual([]);
    expect(documentosPadraoDoServico(undefined)).toEqual([]);
  });

  it('marca pronto, em andamento e falta pelos documentos salvos', () => {
    const itens = montarChecklist(trabalho(), [doc('memorial', 'Concluído'), doc('laudo', 'Rascunho')]);
    expect(itens.map(i => [i.template.slug, i.situacao])).toEqual([
      ['procuracao', 'falta'], ['memorial', 'pronto'], ['laudo', 'em_andamento'], ['requerimento_averbacao', 'falta'],
    ]);
  });

  it('mostra os dados que faltam pra gerar', () => {
    const memorial = montarChecklist(trabalho(), []).find(i => i.template.slug === 'memorial')!;
    expect(memorial.faltando).toContain('Unidades cadastradas');
  });

  it('documento já gerado fora da lista continua aparecendo', () => {
    const itens = montarChecklist(trabalho({ tipoTrabalho: 'Vistoria' }), [doc('memorial', 'Concluído')]);
    expect(itens.map(i => i.template.slug)).toEqual(['laudo', 'memorial']);
  });

  it('tirar e acrescentar documento fica salvo no trabalho', () => {
    let t = ajustarChecklist(trabalho(), 'procuracao', 'remover');
    t = ajustarChecklist(t, 'abnt', 'adicionar');
    expect(montarChecklist(t, []).map(i => i.template.slug)).toEqual(['memorial', 'laudo', 'requerimento_averbacao', 'abnt']);
    t = ajustarChecklist(t, 'procuracao', 'adicionar');
    expect(montarChecklist(t, []).map(i => i.template.slug)).toContain('procuracao');
    expect(t.tecnico?.checklistDocumentos?.adicionados).toEqual(['abnt']);
  });

  it('próximo documento é o primeiro que não está pronto, sem ser o atual', () => {
    const itens = montarChecklist(trabalho(), [doc('procuracao', 'Concluído')]);
    expect(proximoDocumento(itens, 'memorial')?.template.slug).toBe('laudo');
    expect(proximoDocumento(itens)?.template.slug).toBe('memorial');
  });
});
