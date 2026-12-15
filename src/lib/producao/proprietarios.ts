/**
 * Mais de um proprietário: junta, sem repetir pessoa, os coproprietários de um trabalho.
 * Fontes, nesta ordem: proprietários cadastrados nos dados técnicos do trabalho e participantes
 * do cliente com papel Proprietário ou Coproprietário. O cliente do trabalho fica de fora
 * (ele já é o primeiro proprietário).
 */
import type { Client, Participante, Pessoa, Process, ProprietarioGeral } from '@/lib/types';

const so = (v?: string | null) => (v || '').replace(/\D/g, '');

export function coproprietarios(trabalho: Process, cliente: Client | undefined, participantes: Participante[], pessoas: Pessoa[]): ProprietarioGeral[] {
  const vistos = new Set<string>();
  const chave = (nome: string, cpf?: string | null) => so(cpf) || nome.trim().toLowerCase();
  if (cliente) vistos.add(chave(cliente.nome, cliente.documento));
  const out: ProprietarioGeral[] = [];
  const add = (p: ProprietarioGeral) => {
    const k = chave(p.nome, p.cpf);
    if (!p.nome.trim() || vistos.has(k)) return;
    vistos.add(k);
    out.push(p);
  };

  for (const p of trabalho.tecnico?.proprietariosGerais ?? []) add({ ...p });

  if (cliente) {
    const pessoaPorId = new Map(pessoas.map(p => [p.id, p]));
    participantes
      .filter(x => x.contextoTipo === 'cliente' && x.contextoId === cliente.id && x.papeis.some(p => p === 'Proprietário' || p === 'Coproprietário'))
      .forEach(x => {
        const p = pessoaPorId.get(x.pessoaId);
        if (!p) return;
        const e = p.endereco;
        add({
          nome: p.nome, cpf: p.documento || '',
          nacionalidade: p.qualificacao?.nacionalidade, estadoCivil: p.qualificacao?.estadoCivil,
          profissao: p.qualificacao?.profissao, rg: p.qualificacao?.rg,
          endereco: e ? [e.rua, e.numero, e.complemento, e.bairro, e.cidade, e.estado].filter(Boolean).join(', ') : undefined,
        });
      });
  }
  return out;
}

/** "A", "A e B", "A, B e C". */
export function juntarNomes(nomes: string[]): string {
  const n = nomes.map(v => v.trim()).filter(Boolean);
  if (n.length <= 1) return n[0] ?? '';
  return `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}`;
}
