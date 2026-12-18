import { describe, it, expect, vi, beforeEach } from 'vitest';

const rpc = vi.fn(async () => ({ error: null }));
const inIds = vi.fn(async () => ({ error: null }));
const select = vi.fn(async () => ({ data: [], error: null }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: (...a: unknown[]) => rpc(...(a as [])),
    from: () => ({ delete: () => ({ in: inIds, eq: inIds }), select }),
  },
}));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), loading: vi.fn() }) }));

import { deleteTask, restaurarDaLixeira } from '@/lib/storage';
import { quandoNaLixeira } from '@/components/conta/LixeiraDialog';

const esperar = () => new Promise(r => setTimeout(r, 0));

describe('lixeira', () => {
  beforeEach(() => { rpc.mockClear(); inIds.mockClear(); });

  it('exclusão feita pela pessoa vai para a lixeira', async () => {
    deleteTask('t1', { id: 'lx1', tipo: 'Tarefa', rotulo: 'Ligar pro cartório' });
    await esperar();
    expect(rpc).toHaveBeenCalledWith('hbs_mover_para_lixeira', {
      p_id: 'lx1', p_alvos: [{ tabela: 'hbs_tasks', ids: ['t1'] }], p_tipo: 'Tarefa', p_rotulo: 'Ligar pro cartório',
    });
    expect(inIds).not.toHaveBeenCalled();
  });

  it('exclusão interna do app apaga direto, sem lixeira', async () => {
    deleteTask('t2');
    await esperar();
    expect(rpc).not.toHaveBeenCalled();
    expect(inIds).toHaveBeenCalledWith('id', ['t2']);
  });

  it('desfazer espera a exclusão chegar ao servidor e então restaura', async () => {
    let soltar: () => void = () => {};
    rpc.mockImplementationOnce(() => new Promise(r => { soltar = () => r({ error: null }); }));
    deleteTask('t3', { id: 'lx3', tipo: 'Tarefa', rotulo: 'x' });
    const desfazer = restaurarDaLixeira('lx3');
    await esperar();
    expect(rpc).toHaveBeenCalledTimes(1);
    soltar();
    await desfazer;
    expect(rpc).toHaveBeenLastCalledWith('hbs_restaurar_da_lixeira', { p_id: 'lx3' });
  });

  it('diz quando foi excluído e quantos dias faltam', () => {
    const agora = new Date('2026-12-20T12:00:00Z').getTime();
    expect(quandoNaLixeira('2026-12-20T09:00:00Z', agora)).toEqual({ quando: 'hoje', restam: 30 });
    expect(quandoNaLixeira('2026-12-19T09:00:00Z', agora)).toEqual({ quando: 'ontem', restam: 29 });
    expect(quandoNaLixeira('2026-12-10T09:00:00Z', agora)).toEqual({ quando: 'há 10 dias', restam: 20 });
  });
});
