import { describe, expect, it, vi } from 'vitest';
import { _mappers } from '@/lib/storage';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

describe('client persistence after CRM migration', () => {
  it('keeps the existing client ID when storing a photo', () => {
    const row = _mappers.clientToRow({ id: 'client-original', nome: 'Cliente', foto: 'photo-reference' });
    expect(row.id).toBe('client-original');
    expect(row.foto).toBe('photo-reference');
  });

  it('does not clear a stored photo when saving a legacy client without the field', () => {
    const row = _mappers.clientToRow({ id: 'client-original', nome: 'Cliente' });
    expect(Object.prototype.hasOwnProperty.call(row, 'foto')).toBe(false);
  });

  it('can explicitly clear a photo', () => {
    const row = _mappers.clientToRow({ id: 'client-original', nome: 'Cliente', foto: null });
    expect(row.foto).toBeNull();
  });
});