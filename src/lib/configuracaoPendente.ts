import type { CompanyConfig } from '@/lib/types';

export type SecaoConfig = 'empresa' | 'responsavel' | 'servicos' | 'modelos' | 'categorias' | 'plano' | 'precificacao' | 'equipe' | 'dados' | 'aparencia';

export interface Pendencia { texto: string; porque: string; secao: SecaoConfig }

/** O que ainda falta configurar e por que faz diferença (Configurações › "Falta configurar"). */
export function pendenciasDeConfiguracao(c: CompanyConfig): Pendencia[] {
  const p: Pendencia[] = [];
  if (!c.nomeFantasia?.trim() && !c.razaoSocial?.trim()) p.push({ texto: 'Nome da empresa', porque: 'aparece nos documentos e nas mensagens', secao: 'empresa' });
  if (!c.logoUrl) p.push({ texto: 'Logo', porque: 'vai no cabeçalho dos documentos', secao: 'empresa' });
  if (!c.chavePix?.trim()) p.push({ texto: 'Chave Pix', porque: 'o Pix com valor vai junto nas cobranças', secao: 'empresa' });
  if (!c.cidade?.trim()) p.push({ texto: 'Cidade dos documentos', porque: 'sai na data de procurações e declarações', secao: 'empresa' });
  if (!c.responsavelNome?.trim() || !c.responsavelCrea?.trim()) p.push({ texto: 'Responsável técnico e registro', porque: 'assina laudos, cartas e procurações', secao: 'responsavel' });
  return p;
}
