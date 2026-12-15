import { describe, expect, it } from 'vitest';
import { conciliar, lerOfx, semelhancaNome } from '@/lib/financeiro/extrato';
import type { Client, Transaction } from '@/lib/types';

// Fuso como o banco escreve; montado em partes para o Tailwind não ler como classe CSS.
const FUSO = '[' + '-3:BRT]';

// Extrato fictício no formato OFX 1.x (SGML, tags sem fechamento), como exportam vários bancos.
const OFX_SGML = `OFXHEADER:100
DATA:OFXSGML
<OFX>
<BANKMSGSRSV1><STMTTRNRS><STMTRS>
<BANKACCTFROM><BANKID>0077<ACCTID>123456</BANKACCTFROM>
<BANKTRANLIST>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261210120000${FUSO}<TRNAMT>2500.00<FITID>A1<MEMO>PIX RECEBIDO - MARIA SOUZA LIMA
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261211<TRNAMT>-89,90<FITID>A2<MEMO>Tarifa
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261212<TRNAMT>1.234,56<FITID>A3<MEMO>TED Jose &amp; Filhos
</BANKTRANLIST>
</STMTRS></STMTTRNRS></BANKMSGSRSV1>
</OFX>`;

const OFX_XML = `<?xml version="1.0"?><OFX><BANKACCTFROM><BANKID>341</BANKID><ACCTID>9</ACCTID></BANKACCTFROM><BANKTRANLIST>
<STMTTRN><TRNTYPE>CREDIT</TRNTYPE><DTPOSTED>20261213</DTPOSTED><TRNAMT>500.00</TRNAMT><FITID>X9</FITID><NAME>JOAO PEREIRA</NAME></STMTTRN>
</BANKTRANLIST></OFX>`;

const cli = (id: string, nome: string) => ({ id, nome }) as Client;
const parc = (id: string, clienteId: string, valor: number, data: string, extra: Partial<Transaction> = {}) =>
  ({ id, clienteId, valor, data, tipo: 'A Receber', status: 'Pendente', isRepasse: false, categoria: 'Serviço', descricao: id, ...extra }) as Transaction;

describe('leitura do extrato OFX', () => {
  it('lê OFX 1.x sem tags de fechamento, com vírgula decimal', () => {
    const e = lerOfx(OFX_SGML);
    expect(e.banco).toBe('0077');
    expect(e.lancamentos.map(l => [l.data, l.valor])).toEqual([['2026-12-10', 2500], ['2026-12-11', -89.9], ['2026-12-12', 1234.56]]);
    expect(e.lancamentos[2].descricao).toBe('TED Jose & Filhos');
    expect(e.lancamentos[0].id).toBe('0077|123456|A1');
  });

  it('lê OFX 2.x em XML', () => {
    const e = lerOfx(OFX_XML);
    expect(e.lancamentos).toEqual([{ id: '341|9|X9', data: '2026-12-13', valor: 500, descricao: 'JOAO PEREIRA' }]);
  });

  it('recusa arquivo que não é extrato', () => {
    expect(() => lerOfx('data;valor\n1;2')).toThrow(/OFX/);
  });
});

describe('conciliação', () => {
  const clientes = [cli('c1', 'Maria Souza Lima'), cli('c2', 'Pedro Alves'), cli('c3', 'João Pereira')];

  it('nome igual vence valor igual de outro cliente', () => {
    const tx = [parc('p-pedro', 'c2', 2500, '2026-12-10'), parc('p-maria', 'c1', 2500, '2026-12-20')];
    const [r] = conciliar(lerOfx(OFX_SGML).lancamentos.slice(0, 1), tx, clientes, new Set());
    expect(r.sugestoes[0].parcelas[0].id).toBe('p-maria');
    expect(r.sugestoes[0].nomeBate).toBe(true);
    expect(r.sugestoes[1].nomeBate).toBe(false);
  });

  it('soma das parcelas em aberto do cliente (Pix do total)', () => {
    const tx = [parc('a', 'c3', 300, '2026-12-01'), parc('b', 'c3', 200, '2026-12-15')];
    const [r] = conciliar(lerOfx(OFX_XML).lancamentos, tx, clientes, new Set());
    expect(r.sugestoes[0].parcelas.map(p => p.id)).toEqual(['a', 'b']);
  });

  it('ignora débitos, já conciliados, concluídas e repasses; não usa a mesma parcela duas vezes', () => {
    const lanc = [
      { id: 'L1', data: '2026-12-10', valor: 100, descricao: 'PIX Pedro Alves' },
      { id: 'L2', data: '2026-12-11', valor: 100, descricao: 'PIX Pedro Alves' },
      { id: 'L3', data: '2026-12-11', valor: -100, descricao: 'saída' },
      { id: 'L4', data: '2026-12-12', valor: 100, descricao: 'PIX' },
    ];
    const tx = [
      parc('aberta', 'c2', 100, '2026-12-10'),
      parc('paga', 'c2', 100, '2026-12-10', { status: 'Concluído' }),
      parc('repasse', 'c2', 100, '2026-12-10', { isRepasse: true }),
    ];
    const r = conciliar(lanc, tx, clientes, new Set(['L4']));
    expect(r.map(x => x.lancamento.id)).toEqual(['L1', 'L2']);
    expect(r[0].sugestoes.map(s => s.parcelas[0].id)).toEqual(['aberta']);
    expect(r[1].sugestoes).toEqual([]);
  });

  it('semelhança de nome ignora acento, caixa e palavras vazias', () => {
    expect(semelhancaNome('PIX RECEBIDO JOAO PEREIRA', 'João Pereira')).toBe(1);
    expect(semelhancaNome('PIX RECEBIDO', 'João Pereira')).toBe(0);
  });
});
