import { DocumentRecord, Process, TipoDocumentoTecnico } from '@/lib/types';
import { DOCUMENT_REGISTRY, DocumentTemplate } from '@/lib/producao/registry';
import { tipoDoTrabalho } from '@/lib/trabalhos/tiposServico';

/** Documentos que cada tipo de serviço normalmente precisa, na ordem em que costumam ser feitos.
 *  É só o ponto de partida: cada trabalho pode tirar ou acrescentar (tecnico.checklistDocumentos). */
export const DOCUMENTOS_POR_SERVICO: Record<string, TipoDocumentoTecnico[]> = {
  'Regularização de imóvel': ['procuracao', 'memorial', 'laudo', 'requerimento_averbacao'],
  'Instituição de condomínio': ['memorial', 'abnt', 'instituicao', 'convencao', 'requerimento'],
  'Convenção de condomínio': ['convencao'],
  'Projeto arquitetônico': ['procuracao', 'memorial'],
  'As Built': ['memorial', 'laudo'],
  'Vistoria': ['laudo'],
};

export type SituacaoChecklist = 'pronto' | 'em_andamento' | 'falta';

export interface ItemChecklist {
  template: DocumentTemplate;
  situacao: SituacaoChecklist;
  documento?: DocumentRecord;
  /** Dados que ainda faltam no trabalho pra esse documento sair completo (requisitos bloqueantes). */
  faltando: string[];
  /** true = veio da lista padrão do tipo de serviço; false = acrescentado neste trabalho. */
  padrao: boolean;
}

const SITUACOES_PRONTAS = new Set(['Concluído', 'Vigente', 'Entregue', 'Aprovado', 'Enviado', 'Arquivado']);

function semAcento(t: string) {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export function documentosPadraoDoServico(tipoTrabalho?: string): TipoDocumentoTecnico[] {
  if (!tipoTrabalho) return [];
  // A empresa pode ter definido a lista no serviço (Configurações › Serviços).
  const tipo = tipoDoTrabalho(tipoTrabalho);
  if (tipo.documentos) return tipo.documentos;
  const nomes = [tipoTrabalho, ...(tipo.id !== 'generico' ? [tipo.nome, ...(tipo.nomesAnteriores || [])] : [])];
  const chaveTipo = Object.keys(DOCUMENTOS_POR_SERVICO).find(k => nomes.some(n => semAcento(k) === semAcento(n)));
  return chaveTipo ? DOCUMENTOS_POR_SERVICO[chaveTipo] : [];
}

/** Lista de documentos do trabalho: padrão do serviço − removidos + acrescentados, cada um com a
 *  situação (pronto / em andamento / falta) tirada dos documentos já salvos. */
export function montarChecklist(trabalho: Process, documentos: DocumentRecord[]): ItemChecklist[] {
  const ajustes = trabalho.tecnico?.checklistDocumentos;
  const removidos = new Set(ajustes?.removidos || []);
  const padrao = documentosPadraoDoServico(trabalho.tipoTrabalho);
  const slugs: { slug: TipoDocumentoTecnico; padrao: boolean }[] = [];
  padrao.filter(s => !removidos.has(s)).forEach(slug => slugs.push({ slug, padrao: true }));
  (ajustes?.adicionados || []).forEach(slug => {
    if (!removidos.has(slug) && !slugs.some(x => x.slug === slug)) slugs.push({ slug, padrao: false });
  });
  // Documento já gerado que não está na lista (feito antes da lista existir) entra também — não some.
  documentos.forEach(d => {
    if (d.processId === trabalho.id && d.tipoTecnico && !removidos.has(d.tipoTecnico) && !slugs.some(x => x.slug === d.tipoTecnico)) {
      slugs.push({ slug: d.tipoTecnico, padrao: false });
    }
  });

  return slugs.flatMap(({ slug, padrao: ehPadrao }) => {
    const template = DOCUMENT_REGISTRY.find(t => t.slug === slug);
    if (!template) return [];
    const documento = documentos.find(d => d.processId === trabalho.id && d.tipoTecnico === slug);
    const situacao: SituacaoChecklist = !documento ? 'falta' : SITUACOES_PRONTAS.has(documento.situacao) ? 'pronto' : 'em_andamento';
    const faltando = template.requisitos(trabalho).filter(r => !r.ok && r.nivel === 'bloqueante').map(r => r.label);
    return [{ template, situacao, documento, faltando, padrao: ehPadrao }];
  });
}

/** Próximo documento a fazer: o primeiro da lista que ainda não está pronto. */
export function proximoDocumento(itens: ItemChecklist[], atual?: TipoDocumentoTecnico): ItemChecklist | undefined {
  return itens.find(i => i.situacao !== 'pronto' && i.template.slug !== atual);
}

export function ajustarChecklist(trabalho: Process, slug: TipoDocumentoTecnico, acao: 'adicionar' | 'remover'): Process {
  const atual = trabalho.tecnico?.checklistDocumentos || {};
  const adicionados = new Set(atual.adicionados || []);
  const removidos = new Set(atual.removidos || []);
  if (acao === 'adicionar') { removidos.delete(slug); if (!documentosPadraoDoServico(trabalho.tipoTrabalho).includes(slug)) adicionados.add(slug); }
  else { adicionados.delete(slug); removidos.add(slug); }
  return {
    ...trabalho,
    tecnico: { units: [], ...(trabalho.tecnico || {}), checklistDocumentos: { adicionados: [...adicionados], removidos: [...removidos] } },
  } as Process;
}
