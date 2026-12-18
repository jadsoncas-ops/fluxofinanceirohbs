import { describe, it, expect, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
import { problemaNaSenhaNova } from '@/lib/auth';

describe('regra da senha nova', () => {
  it('aceita senha boa', () => expect(problemaNaSenhaNova('antiga123', 'nova-senha-9', 'nova-senha-9')).toBeNull());
  it('recusa curta, igual à atual ou sem confirmar', () => {
    expect(problemaNaSenhaNova('a', 'curta', 'curta')).toMatch(/8 caracteres/);
    expect(problemaNaSenhaNova('mesma-senha', 'mesma-senha', 'mesma-senha')).toMatch(/diferente/);
    expect(problemaNaSenhaNova('antiga123', 'nova-senha-9', 'nova-senha-8')).toMatch(/confirmação/);
  });
});
