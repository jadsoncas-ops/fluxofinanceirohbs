import { describe, it, expect } from 'vitest';
import type { Client, DocumentRecord, Process } from '@/lib/types';
import { situacaoTrabalho, chipPrazo, linhasTrabalhos, type DadosLista } from '@/lib/trabalhos/situacao';

const HOJE = '2026-12-14';
const MS = Date.parse('2026-12-14T12:00:00Z');
const trab = (p: Partial<Process>): Process => ({ id: 't', clienteId: 'c1', objeto: 'Casa', status: 'Levantamento', etapa: 'Elaboração', notas: [], createdAt: MS, updatedAt: MS, ...p });
const sit = (p: Partial<Process>, documentos: DocumentRecord[] = []) => situacaoTrabalho(trab(p), { hoje: HOJE, eventos: [], documentos });
const base = (o: Partial<DadosLista>): DadosLista => ({ hoje: HOJE, processes: [], clients: [{ id: 'c1', nome: 'Ana' } as Client], documentos: [], transacoes: [], tarefas: [], eventos: [], ...o });

describe('Situação do trabalho', () => {
  it('segue a ordem da tabela C', () => {
    expect(sit({ etapa: 'Concluído', prazo: '2026-12-01' })).toMatchObject({ chave: 'concluido', tone: 'green' });
    expect(sit({ prazo: '2026-12-11' })).toMatchObject({ tone: 'red', texto: 'Atrasado 3 dias' });
    expect(sit({ registro: { exigencias: [{ id: 'e', descricao: 'x', status: 'Aberta', criadaEm: 0 }] } })).toMatchObject({ chave: 'exigencia', tone: 'red' });
    expect(sit({ createdAt: 0, updatedAt: Date.parse('2026-12-01T12:00:00Z') })).toMatchObject({ tone: 'yellow', texto: 'Parado há 13 dias' });
    expect(sit({ prazo: '2026-12-15' })).toMatchObject({ tone: 'yellow', texto: 'Prazo amanhã' });
    expect(sit({ etapa: 'Aguardando cliente' })).toMatchObject({ texto: 'Aguardando cliente' });
    expect(sit({}, [{ id: 'd', processId: 't', situacao: 'Em revisão' } as DocumentRecord])).toMatchObject({ texto: 'Documento em revisão' });
    expect(sit({ prazo: '2027-01-30' })).toMatchObject({ tone: 'blue', texto: 'Em andamento' });
  });

  it('chip de prazo some quando a situação já fala do prazo', () => {
    const p = trab({ prazo: '2026-12-11' });
    expect(chipPrazo(p, HOJE, sit({ prazo: '2026-12-11' }))).toBeNull();
    const q = trab({ prazo: '2026-12-24' });
    expect(chipPrazo(q, HOJE, sit({ prazo: '2026-12-24' }))).toEqual({ tone: 'blue', texto: 'Prazo em 10 dias' });
  });
});

describe('Lista de trabalhos', () => {
  it('ordena atrasados, parados e depois pelo prazo; concluído só no filtro Concluídos', () => {
    const linhas = linhasTrabalhos(base({ processes: [
      trab({ id: 'prazo', prazo: '2026-12-30', tipoTrabalho: 'Regularização de imóvel' }),
      trab({ id: 'parado', createdAt: 0, updatedAt: Date.parse('2026-11-20T12:00:00Z') }),
      trab({ id: 'atrasado', prazo: '2026-12-10' }),
      trab({ id: 'feito', etapa: 'Concluído' }),
      trab({ id: 'arquivado', isArchived: true }),
    ] }));
    expect(linhas.map(l => l.trabalho.id)).toEqual(['atrasado', 'parado', 'prazo', 'feito']);
    expect(linhas[0].filtros.has('atrasados')).toBe(true);
    expect(linhas[1].filtros.has('parados')).toBe(true);
    expect([...linhas[3].filtros]).toEqual(['concluidos']);
    expect(linhas[3].etapaTexto).toBe('Concluído');
  });

  it('etapa "x de y · nome" e próximo passo do trabalho', () => {
    const [l] = linhasTrabalhos(base({ processes: [trab({ tipoTrabalho: 'Regularização de imóvel', etapa: 'Aguardando cliente', prazo: '2026-12-30' })] }));
    expect(l.etapaTexto).toBe('1 de 6 · Contratação');
    expect(l.proximo).toMatchObject({ rotulo: 'Cobrar cliente', acao: { tipo: 'lembrete' } });
    expect(l.cliente?.nome).toBe('Ana');
  });

  it('exigência aberta vira "Responder exigência"', () => {
    const [l] = linhasTrabalhos(base({ processes: [trab({ registro: { exigencias: [{ id: 'e', descricao: 'x', status: 'Aberta', criadaEm: 0 }] } })] }));
    expect(l.proximo).toEqual({ rotulo: 'Responder exigência', acao: { tipo: 'abrir', secao: 'cartorio' } });
  });
});
