import { DadosTecnicosTrabalho, Process, ProprietarioGeral, Unidade } from '@/lib/types';

/** O que a IA (Edge Function ler-documento) devolve — tudo opcional e sem confiar no tipo: a IA
 *  pode mandar número como texto ("80,36"), campo vazio ou coisa nenhuma. */
export interface DadosExtraidos {
  endereco?: unknown;
  matricula?: unknown;
  art?: unknown;
  terreno?: unknown;
  frente?: unknown;
  fundo?: unknown;
  lateralDireita?: unknown;
  lateralEsquerda?: unknown;
  areasComuns?: unknown;
  proprietarios?: unknown;
  unidades?: unknown;
  observacao?: unknown;
}

/** Uma mudança proposta: o usuário vê "atual → novo" e escolhe o que aplicar. */
export interface MudancaProposta {
  chave: string;
  rotulo: string;
  atual: string;
  novo: string;
}

function texto(v: unknown): string | undefined {
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  if (typeof v !== 'string') return undefined;
  const t = v.trim();
  return t ? t : undefined;
}

/** "80,36" / "1.234,56" / 80.36 / "80.36 m²" → 80.36. */
export function numeroBr(v: unknown): number | undefined {
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (typeof v !== 'string') return undefined;
  let t = v.replace(/[^\d.,-]/g, '');
  if (!t) return undefined;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : undefined;
}

const soDigitos = (v: string) => v.replace(/\D/g, '');
const normNome = (v: string) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, '');
const fmtNum = (n: number | undefined) => (n === undefined ? '—' : n.toLocaleString('pt-BR', { maximumFractionDigits: 4 }));
const vazio = (v: string | undefined) => (v && v.trim() ? v : '—');

interface UnidadeExtraida {
  pavimento?: string; nome: string; banheiros?: number; areaPrivativa?: number; areaGaragem?: number;
  areaComum?: number; comodos?: string; inscricao?: string;
}

function unidadesExtraidas(d: DadosExtraidos): UnidadeExtraida[] {
  if (!Array.isArray(d.unidades)) return [];
  return d.unidades.flatMap((u: Record<string, unknown>) => {
    const nome = texto(u?.nome);
    if (!nome) return [];
    return [{
      nome,
      pavimento: texto(u.pavimento),
      banheiros: numeroBr(u.banheiros),
      areaPrivativa: numeroBr(u.areaPrivativa),
      areaGaragem: numeroBr(u.areaGaragem),
      areaComum: numeroBr(u.areaComum),
      comodos: texto(u.comodos),
      inscricao: texto(u.inscricao),
    }];
  });
}

function proprietariosExtraidos(d: DadosExtraidos): ProprietarioGeral[] {
  if (!Array.isArray(d.proprietarios)) return [];
  return d.proprietarios.flatMap((p: Record<string, unknown>) => {
    const nome = texto(p?.nome);
    const cpf = soDigitos(texto(p?.cpf) || '');
    return nome && cpf.length === 11 ? [{ nome, cpf }] : [];
  });
}

const CAMPOS_SIMPLES: { campo: keyof DadosTecnicosTrabalho; rotulo: string; numero?: boolean }[] = [
  { campo: 'matricula', rotulo: 'Matrícula do imóvel' },
  { campo: 'art', rotulo: 'ART / RRT' },
  { campo: 'terreno', rotulo: 'Área do terreno (m²)', numero: true },
  { campo: 'frente', rotulo: 'Frente (m)', numero: true },
  { campo: 'fundo', rotulo: 'Fundo (m)', numero: true },
  { campo: 'lateralDireita', rotulo: 'Lado direito (m)', numero: true },
  { campo: 'lateralEsquerda', rotulo: 'Lado esquerdo (m)', numero: true },
  { campo: 'areasComuns', rotulo: 'Áreas comuns' },
];

const CAMPOS_UNIDADE: { campo: keyof UnidadeExtraida & keyof Unidade; rotulo: string; numero?: boolean }[] = [
  { campo: 'pavimento', rotulo: 'pavimento' },
  { campo: 'banheiros', rotulo: 'banheiros', numero: true },
  { campo: 'areaPrivativa', rotulo: 'área privativa', numero: true },
  { campo: 'areaGaragem', rotulo: 'garagem', numero: true },
  { campo: 'areaComum', rotulo: 'área comum', numero: true },
  { campo: 'comodos', rotulo: 'cômodos' },
  { campo: 'inscricao', rotulo: 'inscrição' },
];

/** O documento costuma trazer o mesmo número com menos casas no texto (22,31) do que no quadro
 *  (22,3066). Se o valor atual, arredondado às casas do lido, dá o lido, não é mudança — trocar só
 *  perderia precisão. */
export function mesmoNumero(atual: number | undefined, lido: number): boolean {
  if (atual === undefined) return false;
  if (atual === lido) return true;
  const casas = (String(lido).split('.')[1] || '').length;
  return Number(atual.toFixed(casas)) === lido;
}

function acharUnidade(units: Unidade[], nome: string) {
  return units.find(u => normNome(u.nome) === normNome(nome));
}

/** Compara o que a IA leu com o que já está no trabalho e lista só o que muda. */
export function proporMudancas(trabalho: Process, d: DadosExtraidos): MudancaProposta[] {
  const t = trabalho.tecnico;
  const mudancas: MudancaProposta[] = [];

  const endereco = texto(d.endereco);
  if (endereco && endereco !== trabalho.endereco) {
    mudancas.push({ chave: 'endereco', rotulo: 'Endereço do imóvel', atual: vazio(trabalho.endereco), novo: endereco });
  }

  CAMPOS_SIMPLES.forEach(({ campo, rotulo, numero }) => {
    if (numero) {
      const novo = numeroBr(d[campo as keyof DadosExtraidos]);
      const atual = t?.[campo] as number | undefined;
      if (novo !== undefined && novo > 0 && !mesmoNumero(atual, novo)) mudancas.push({ chave: campo, rotulo, atual: fmtNum(atual), novo: fmtNum(novo) });
    } else {
      const novo = texto(d[campo as keyof DadosExtraidos]);
      const atual = t?.[campo] as string | undefined;
      if (novo && novo !== atual) mudancas.push({ chave: campo, rotulo, atual: vazio(atual), novo });
    }
  });

  const cpfsAtuais = new Set((t?.proprietariosGerais || []).map(p => soDigitos(p.cpf)));
  proprietariosExtraidos(d).forEach(p => {
    if (!cpfsAtuais.has(p.cpf)) mudancas.push({ chave: `proprietario:${p.cpf}`, rotulo: 'Novo proprietário', atual: '—', novo: `${p.nome} (CPF ${p.cpf})` });
  });

  const units = t?.units || [];
  unidadesExtraidas(d).forEach(u => {
    const existente = acharUnidade(units, u.nome);
    if (!existente) {
      const resumo = [u.pavimento, u.areaPrivativa !== undefined && `privativa ${fmtNum(u.areaPrivativa)} m²`, u.areaGaragem && `garagem ${fmtNum(u.areaGaragem)} m²`].filter(Boolean).join(' · ');
      mudancas.push({ chave: `unidade:${u.nome}`, rotulo: `Nova unidade ${u.nome}`, atual: '—', novo: resumo || u.nome });
      return;
    }
    CAMPOS_UNIDADE.forEach(({ campo, rotulo, numero }) => {
      const novo = u[campo];
      if (novo === undefined) return;
      const atual = existente[campo];
      if (novo === atual) return;
      if (numero && mesmoNumero(atual as number | undefined, novo as number)) return;
      mudancas.push({
        chave: `unidade:${u.nome}:${campo}`,
        rotulo: `${existente.nome} — ${rotulo}`,
        atual: numero ? fmtNum(atual as number | undefined) : vazio(atual as string | undefined),
        novo: numero ? fmtNum(novo as number) : String(novo),
      });
    });
  });

  return mudancas;
}

/** Aplica no trabalho só as mudanças escolhidas (chaves de proporMudancas). */
export function aplicarMudancas(trabalho: Process, d: DadosExtraidos, escolhidas: Set<string>): Process {
  const tecnico: DadosTecnicosTrabalho = { ...(trabalho.tecnico || { units: [] }), units: [...(trabalho.tecnico?.units || [])] };
  let endereco = trabalho.endereco;

  if (escolhidas.has('endereco')) endereco = texto(d.endereco) ?? endereco;
  CAMPOS_SIMPLES.forEach(({ campo, numero }) => {
    if (!escolhidas.has(campo)) return;
    const v = numero ? numeroBr(d[campo as keyof DadosExtraidos]) : texto(d[campo as keyof DadosExtraidos]);
    if (v !== undefined) (tecnico as unknown as Record<string, unknown>)[campo] = v;
  });

  const novosProprietarios = proprietariosExtraidos(d).filter(p => escolhidas.has(`proprietario:${p.cpf}`));
  if (novosProprietarios.length) tecnico.proprietariosGerais = [...(tecnico.proprietariosGerais || []), ...novosProprietarios];

  unidadesExtraidas(d).forEach(u => {
    const idx = tecnico.units.findIndex(x => normNome(x.nome) === normNome(u.nome));
    if (idx < 0) {
      if (!escolhidas.has(`unidade:${u.nome}`)) return;
      tecnico.units.push({
        id: crypto.randomUUID(),
        pavimento: u.pavimento || '',
        nome: u.nome,
        tipo: 'Apartamento',
        banheiros: u.banheiros ?? 1,
        areaPrivativa: u.areaPrivativa ?? 0,
        areaGaragem: u.areaGaragem ?? 0,
        areaComum: u.areaComum ?? 0,
        comodos: u.comodos,
        inscricao: u.inscricao,
        autonoma: true,
      });
      return;
    }
    const atualizada = { ...tecnico.units[idx] };
    CAMPOS_UNIDADE.forEach(({ campo }) => {
      if (u[campo] !== undefined && escolhidas.has(`unidade:${u.nome}:${campo}`)) {
        (atualizada as unknown as Record<string, unknown>)[campo] = u[campo];
      }
    });
    tecnico.units[idx] = atualizada;
  });

  return { ...trabalho, endereco, tecnico };
}
