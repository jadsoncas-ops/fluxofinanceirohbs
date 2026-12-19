import { describe, expect, it } from 'vitest';
import { taxaConversao } from './conversao';
import type { Proposta } from '@/lib/types';

const DIA = 86400000;
const agora = Date.parse('2026-12-18T12:00:00');
const p = (status: Proposta['status'], diasEnviada?: number) => ({ status, enviadaEm: diasEnviada === undefined ? undefined : agora - diasEnviada * DIA } as Proposta);

describe('taxaConversao', () => {
  it('enviada vencida sem resposta conta como não fechada', () => {
    const r = taxaConversao([p('Aprovada'), p('Aprovada'), p('Enviada', 45), p('Perdida')], agora, 30);
    expect(r).toEqual({ pct: 50, aprovadas: 2, base: 4, vencidasSemResposta: 1 });
  });
  it('rascunho e enviada ainda no prazo ficam de fora', () => {
    const r = taxaConversao([p('Aprovada'), p('Rascunho'), p('Enviada', 5)], agora, 30);
    expect(r.pct).toBe(100);
    expect(r.base).toBe(1);
  });
  it('sem desfecho nenhum não inventa número', () => {
    expect(taxaConversao([p('Rascunho')], agora).pct).toBeNull();
  });
});
