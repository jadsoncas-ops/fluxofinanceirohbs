import { Client, EstadoCivil, Process, TipoDocumentoTecnico } from '@/lib/types';
import { clienteByCpf, precisaQualificarConjuge, proprietariosDoTrabalho, temQualificacaoInline } from './documentoShared';

/** O que falta na qualificação de quem assina ("FULANO, brasileiro, casado com…, RG…, residente em…")
 *  e onde gravar quando for preenchido na própria tela do documento. Sem isso o documento sai com a
 *  frase incompleta e ninguém avisa. */
export type CampoQualificacao = 'nacionalidade' | 'estadoCivil' | 'profissao' | 'rg' | 'endereco' | 'conjugeNome';

export const ROTULO_CAMPO: Record<CampoQualificacao, string> = {
  nacionalidade: 'Nacionalidade', estadoCivil: 'Estado civil', profissao: 'Profissão', rg: 'RG', endereco: 'Endereço', conjugeNome: 'Nome do cônjuge',
};

/** Documentos cuja abertura qualifica os proprietários do trabalho. */
export const USA_QUALIFICACAO: TipoDocumentoTecnico[] = ['memorial', 'abnt', 'instituicao', 'convencao', 'instituicao_simplificada', 'laudo', 'requerimento'];

export type FonteQualificacao = { tipo: 'cliente'; clienteId: string } | { tipo: 'trabalho'; indice: number };

export interface PessoaIncompleta {
  chave: string;
  nome: string;
  fonte: FonteQualificacao;
  faltando: CampoQualificacao[];
  estadoCivil?: EstadoCivil;
}

export interface ValoresQualificacao {
  nacionalidade?: string;
  estadoCivil?: EstadoCivil | '';
  profissao?: string;
  rg?: string;
  conjugeNome?: string;
  /** Endereço em texto (proprietário lançado só no trabalho). */
  endereco?: string;
  /** Endereço em partes (cadastro do cliente). */
  rua?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
}

const ehEmpresa = (doc?: string | null) => (doc || '').replace(/\D/g, '').length === 14;
const cheio = (v?: string | null) => !!v && !!v.trim();

function faltandoDe(v: { nacionalidade?: string; estadoCivil?: string; profissao?: string; rg?: string; endereco?: boolean; conjugeNome?: string }): CampoQualificacao[] {
  const out: CampoQualificacao[] = [];
  if (!cheio(v.nacionalidade)) out.push('nacionalidade');
  if (!cheio(v.estadoCivil)) out.push('estadoCivil');
  else if (precisaQualificarConjuge(v.estadoCivil) && !cheio(v.conjugeNome)) out.push('conjugeNome');
  if (!cheio(v.profissao)) out.push('profissao');
  if (!cheio(v.rg)) out.push('rg');
  if (!v.endereco) out.push('endereco');
  return out;
}

/** Mesma ordem de prioridade de `qualificacoesComConjuge`: dados no próprio trabalho > cliente com o
 *  mesmo CPF > (sem nada) grava no trabalho. Empresas (CNPJ) ficam de fora. */
export function pessoasIncompletas(trabalho: Process, cliente: Client | undefined, clientes: Client[], tipo: TipoDocumentoTecnico): PessoaIncompleta[] {
  if (!USA_QUALIFICACAO.includes(tipo)) return [];
  const gerais = trabalho.tecnico?.proprietariosGerais || [];
  const out: PessoaIncompleta[] = [];
  proprietariosDoTrabalho(trabalho, cliente).forEach((p, i) => {
    if (ehEmpresa(p.cpf)) return;
    const doTrabalho = gerais.length > 0;
    const c = doTrabalho && temQualificacaoInline(p) ? undefined : clienteByCpf(p.cpf, clientes) || (!doTrabalho ? cliente : undefined);
    if (c) {
      if (ehEmpresa(c.documento) || (c.tipo && c.tipo !== 'Pessoa física')) return;
      const q = c.qualificacao;
      const e = c.endereco;
      const faltando = faltandoDe({ nacionalidade: q?.nacionalidade, estadoCivil: q?.estadoCivil, profissao: q?.profissao, rg: q?.rg, conjugeNome: q?.conjuge?.nome, endereco: !!(cheio(e?.rua) || cheio(e?.cidade)) });
      if (faltando.length) out.push({ chave: `c:${c.id}`, nome: c.nome || p.nome, fonte: { tipo: 'cliente', clienteId: c.id }, faltando, estadoCivil: q?.estadoCivil });
      return;
    }
    if (!doTrabalho) return;
    const g = gerais[i];
    const faltando = faltandoDe({ nacionalidade: g.nacionalidade, estadoCivil: g.estadoCivil, profissao: g.profissao, rg: g.rg, conjugeNome: g.conjugeNome, endereco: cheio(g.endereco) });
    if (faltando.length) out.push({ chave: `t:${i}`, nome: g.nome || p.nome || 'Proprietário sem nome', fonte: { tipo: 'trabalho', indice: i }, faltando, estadoCivil: g.estadoCivil });
  });
  // A mesma pessoa pode aparecer duas vezes (ex.: dono em duas unidades): pede uma vez só.
  return out.filter((p, i) => out.findIndex(o => o.chave === p.chave) === i);
}

const limpo = (v?: string) => (v && v.trim() ? v.trim() : undefined);

/** Junta o que foi digitado ao cadastro sem apagar nada que já existia. */
export function clienteComQualificacao(c: Client, v: ValoresQualificacao): Client {
  const q = c.qualificacao || {};
  const estadoCivil = (v.estadoCivil || q.estadoCivil || undefined) as EstadoCivil | undefined;
  const conjugeNome = limpo(v.conjugeNome);
  const temEndereco = limpo(v.rua) || limpo(v.bairro) || limpo(v.cidade) || limpo(v.estado);
  return {
    ...c,
    qualificacao: {
      ...q,
      nacionalidade: q.nacionalidade || limpo(v.nacionalidade),
      estadoCivil,
      profissao: q.profissao || limpo(v.profissao),
      rg: q.rg || limpo(v.rg),
      conjuge: conjugeNome ? { ...(q.conjuge || {}), nome: conjugeNome } : q.conjuge,
    },
    endereco: temEndereco ? {
      rua: limpo(v.rua) ?? c.endereco?.rua ?? null,
      numero: c.endereco?.numero ?? null,
      complemento: c.endereco?.complemento ?? null,
      bairro: limpo(v.bairro) ?? c.endereco?.bairro ?? null,
      cidade: limpo(v.cidade) ?? c.endereco?.cidade ?? null,
      estado: (limpo(v.estado)?.toUpperCase()) ?? c.endereco?.estado ?? null,
    } : c.endereco,
  };
}

export function trabalhoComQualificacao(t: Process, indice: number, v: ValoresQualificacao): Process {
  const gerais = [...(t.tecnico?.proprietariosGerais || [])];
  const g = gerais[indice];
  if (!g) return t;
  gerais[indice] = {
    ...g,
    nacionalidade: g.nacionalidade || limpo(v.nacionalidade),
    estadoCivil: (g.estadoCivil || v.estadoCivil || undefined) as EstadoCivil | undefined,
    profissao: g.profissao || limpo(v.profissao),
    rg: g.rg || limpo(v.rg),
    conjugeNome: g.conjugeNome || limpo(v.conjugeNome),
    endereco: g.endereco || limpo(v.endereco),
  };
  return { ...t, tecnico: { ...t.tecnico!, proprietariosGerais: gerais } };
}
