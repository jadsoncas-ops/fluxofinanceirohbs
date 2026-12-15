import { describe, it, expect } from 'vitest';
import type { DocumentRecord, Process, Task, Transaction } from '@/lib/types';
import { resumoTrabalho, avancarEtapa, marcarItem, indiceEtapaAtual, codigoTrabalho, definirEtapaDoFluxo, comecarNaPrimeiraEtapa, diasSemMovimento, CONCLUIDO } from '@/lib/trabalhos/fluxo';
import { tipoDoTrabalho } from '@/lib/trabalhos/tiposServico';

const HOJE = '2026-12-14';
const base = (extra: Partial<Process> = {}): Process => ({
  id: 't1', clienteId: 'c1', objeto: 'Casa', status: 'Levantamento', etapa: 'Elaboração', tipoTrabalho: 'Regularização de imóvel',
  notas: [], createdAt: 1, updatedAt: 1, ...extra,
});
const dados = (trabalho: Process, o: { documentos?: DocumentRecord[]; transacoes?: Transaction[]; tarefas?: Task[] } = {}) =>
  ({ trabalho, documentos: o.documentos || [], transacoes: o.transacoes || [], tarefas: o.tarefas || [], hoje: HOJE });

describe('fluxo do trabalho', () => {
  it('acha o tipo pelo nome, sem acento e maiúsculas, e cai no genérico', () => {
    expect(tipoDoTrabalho('regularizacao de imovel').id).toBe('regularizacao');
    expect(tipoDoTrabalho('Consultoria').id).toBe('generico');
  });

  it('marcar item ou avançar sem dados técnicos mantém a lista de unidades (os documentos dependem dela)', () => {
    expect(marcarItem(base(), 'levantamento.visita', true, HOJE).tecnico?.units).toEqual([]);
    expect(avancarEtapa(base(), HOJE, 0).trabalho.tecnico?.units).toEqual([]);
    const comUnidade = base({ tecnico: { units: [{ id: 'u1' }] } as unknown as Process['tecnico'] });
    expect(marcarItem(comUnidade, 'levantamento.visita', true, HOJE).tecnico?.units).toHaveLength(1);
  });

  it('trabalho novo começa na primeira etapa, sem nada marcado como feito', () => {
    const r = resumoTrabalho(dados(comecarNaPrimeiraEtapa(base(), HOJE)));
    expect(r.indiceAtual).toBe(0);
    expect(r.feito).toEqual([]);
    expect(resumoTrabalho(dados(comecarNaPrimeiraEtapa(base({ tipoTrabalho: 'Vistoria' }), HOJE))).indiceAtual).toBe(0);
  });

  it('trabalho antigo: etapa inferida do quadro', () => {
    expect(indiceEtapaAtual(base({ etapa: 'Aguardando cliente' }))).toBe(0);
    expect(indiceEtapaAtual(base({ etapa: 'Elaboração' }))).toBe(1);
    expect(indiceEtapaAtual(base({ etapa: 'Tramitando cartório' }))).toBe(4);
    expect(indiceEtapaAtual(base({ etapa: 'Pendência/Exigência', registro: { protocolo: '1' } }))).toBe(4);
    expect(indiceEtapaAtual(base({ etapa: 'Concluído' }))).toBe(6);
  });

  it('sem etapa gravada, entre etapas iguais no quadro escolhe a que tem documento por fazer', () => {
    const doc = { id: 'd', nome: 'M', processId: 't1', tipoTecnico: 'memorial', situacao: 'Vigente', createdAt: 0, updatedAt: 0 } as DocumentRecord;
    expect(resumoTrabalho(dados(base(), { documentos: [doc] })).etapaAtual?.id).toBe('documentos');
    const marcado = marcarItem(base(), 'levantamento.visita', true, HOJE);
    expect(marcado.tecnico?.fluxo?.etapaAtual).toBe('levantamento');
  });

  it('próximo passo é o 1º item nosso; o que depende do cliente vai para Pendente', () => {
    const r = resumoTrabalho(dados(base({ etapa: 'Aguardando cliente' })));
    expect(r.etapaAtual?.id).toBe('contratacao');
    expect(r.proximo?.texto).toContain('Contrato assinado'); // só há itens do cliente: cobrar do cliente
    expect(r.proximo?.acao.tipo).toBe('lembrete');
    expect(r.pendentes.map(p => p.texto)).toContain('Contrato assinado');
    expect(r.podeAvancar).toBe(false);
  });

  it('documento pronto marca o item sozinho e entra em Feito', () => {
    const doc: DocumentRecord = { id: 'd', nome: 'Memorial', processId: 't1', tipoTecnico: 'memorial', situacao: 'Vigente', createdAt: 0, updatedAt: Date.parse('2026-12-10T12:00:00Z') };
    const t = definirEtapaDoFluxo(base(), 'documentos', HOJE);
    const r = resumoTrabalho(dados(t, { documentos: [doc] }));
    expect(r.checklist.find(i => i.item.id === 'memorial')?.feito).toBe(true);
    expect(r.feito[0]).toEqual({ texto: 'Memorial descritivo', data: '2026-12-10' });
    expect(r.proximo?.texto).toBe('Laudo de habitabilidade');
    expect(r.proximo?.acao).toEqual({ tipo: 'documento', slug: 'laudo' });
    expect(r.proximo?.libera).toBe('Libera a etapa Prefeitura');
  });

  it('com o checklist completo, avança: grava datas e atualiza o quadro', () => {
    let t = definirEtapaDoFluxo(base(), 'levantamento', '2026-12-01');
    t = marcarItem(t, 'levantamento.visita', true, HOJE);
    const r = resumoTrabalho(dados(t));
    expect(r.podeAvancar).toBe(true);
    expect(r.proximo?.acao.tipo).toBe('avancar');
    const { trabalho, proxima } = avancarEtapa(t, HOJE);
    expect(proxima?.id).toBe('documentos');
    expect(trabalho.tecnico?.fluxo?.concluidas?.levantamento).toBe(HOJE);
    expect(trabalho.etapa).toBe('Elaboração');
    const depois = resumoTrabalho(dados(trabalho));
    expect(depois.etapas[1]).toMatchObject({ estado: 'feita', data: HOJE });
    expect(depois.etapas[2]).toMatchObject({ estado: 'atual', data: HOJE });
  });

  it('avançar da Entrega conclui o trabalho', () => {
    const t = definirEtapaDoFluxo(base(), 'entrega', HOJE);
    const { trabalho } = avancarEtapa(t, HOJE);
    expect(trabalho.etapa).toBe('Concluído');
    expect(trabalho.tecnico?.fluxo?.etapaAtual).toBe(CONCLUIDO);
    expect(resumoTrabalho(dados(trabalho)).proximo).toBeNull();
  });

  it('parcela vencida, tarefa atrasada e exigência entram em Pendente em vermelho', () => {
    const tx = { id: 'x', data: '2026-12-01', tipo: 'A Receber', categoria: '', descricao: '', valor: 500, status: 'Pendente', processId: 't1' } as Transaction;
    const tarefa = { id: 'k', titulo: 'Ligar', status: 'Pendente', prioridade: 'Média', prazo: '2026-12-10', processId: 't1', createdAt: 0, updatedAt: 0 } as Task;
    const t = base({ registro: { exigencias: [{ id: 'e', descricao: 'Certidão', prazo: '2026-12-01', status: 'Aberta', criadaEm: 0 }] } });
    const r = resumoTrabalho(dados(t, { transacoes: [tx], tarefas: [tarefa] }));
    const vermelhos = r.pendentes.filter(p => p.tom === 'red').map(p => p.acao.tipo);
    expect(vermelhos).toEqual(['cartorio', 'cobrar', 'tarefa']);
  });

  it('código pela ordem de criação e dias sem movimento', () => {
    expect(codigoTrabalho('b', [{ id: 'a', createdAt: 5 }, { id: 'b', createdAt: 9 }])).toBe('TRB-0002');
    const t = base({ updatedAt: Date.parse('2026-12-01T12:00:00Z') });
    expect(diasSemMovimento(t, [], HOJE)).toBe(13);
    expect(diasSemMovimento(t, [{ id: 'e', modulo: 'Trabalhos', texto: '', trabalhoId: 't1', createdAt: Date.parse('2026-12-12T12:00:00Z') }], HOJE)).toBe(2);
  });
});
