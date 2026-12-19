import { describe, expect, it } from 'vitest';
import { montarPrimeirosPassos } from './primeirosPassos';
import type { Client, DocumentRecord, Process, Transaction } from './types';

const vazio = { config: {}, clientes: [] as Client[], trabalhos: [] as Process[], documentos: [] as DocumentRecord[], transacoes: [] as Transaction[] };

describe('montarPrimeirosPassos', () => {
  it('escritório novo: nada feito, na ordem certa', () => {
    const p = montarPrimeirosPassos(vazio);
    expect(p.map(x => x.id)).toEqual(['empresa', 'logo', 'responsavel', 'cliente', 'trabalho', 'documento', 'cobranca']);
    expect(p.every(x => !x.feito)).toBe(true);
  });

  it('empresa só conta com nome e cidade', () => {
    expect(montarPrimeirosPassos({ ...vazio, config: { nomeFantasia: 'X' } })[0].feito).toBe(false);
    expect(montarPrimeirosPassos({ ...vazio, config: { razaoSocial: 'X', cidade: 'Ilhéus' } })[0].feito).toBe(true);
  });

  it('documento só conta se foi gerado (não upload avulso); cobrança só se for entrada', () => {
    const upload = { id: '1', nome: 'a.pdf', situacao: 'Rascunho' } as unknown as DocumentRecord;
    const gerado = { ...upload, tipoTecnico: 'memorial' } as unknown as DocumentRecord;
    expect(montarPrimeirosPassos({ ...vazio, documentos: [upload] })[5].feito).toBe(false);
    expect(montarPrimeirosPassos({ ...vazio, documentos: [gerado] })[5].feito).toBe(true);
    const saida = { id: 't', tipo: 'Saída', valor: 10 } as unknown as Transaction;
    const entrada = { id: 't2', tipo: 'A Receber', valor: 10 } as unknown as Transaction;
    expect(montarPrimeirosPassos({ ...vazio, transacoes: [saida] })[6].feito).toBe(false);
    expect(montarPrimeirosPassos({ ...vazio, transacoes: [entrada] })[6].feito).toBe(true);
  });
});
