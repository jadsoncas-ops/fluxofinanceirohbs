import { describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(() => { throw new Error('chamou o banco de verdade'); }),
    rpc: vi.fn(() => { throw new Error('chamou o banco de verdade'); }),
    functions: { invoke: vi.fn(() => { throw new Error('chamou a IA de verdade'); }) },
    storage: { from: vi.fn(() => { throw new Error('enviou arquivo de verdade'); }) },
    channel: vi.fn(() => { throw new Error('abriu tempo real'); }),
  },
}));

import { supabase } from '@/integrations/supabase/client';
import { travarBancoNaDemonstracao } from './modo';

describe('trava do modo demonstração', () => {
  it('nenhuma leitura, gravação, arquivo ou IA chega ao Supabase', async () => {
    travarBancoNaDemonstracao();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- encadeamento livre do cliente travado
    const db = supabase as unknown as Record<string, any>;
    expect(await db.from('hbs_clients').upsert([{ id: 'x' }])).toMatchObject({ error: null });
    expect(await db.from('hbs_transactions').delete().eq('id', 'x')).toMatchObject({ error: null });
    expect(await db.from('hbs_profiles').select('*').eq('id', 'x').maybeSingle()).toMatchObject({ data: null });
    expect(await db.rpc('hbs_minha_empresa')).toMatchObject({ data: null });
    expect((await db.functions.invoke('assistente')).error).toBeTruthy();
    expect((await db.storage.from('marca').upload('a', new Blob())).error).toBeTruthy();
    expect(() => db.channel('x').on('postgres_changes', {}, () => {}).subscribe()).not.toThrow();
  });
});
