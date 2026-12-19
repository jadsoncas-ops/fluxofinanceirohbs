import type { Client, CompanyConfig, Process, TipoDocumentoTecnico } from '@/lib/types';
import { revisarDocumento } from '@/lib/producao/revisao';
import { pessoasIncompletas, ROTULO_CAMPO } from '@/lib/producao/qualificacaoFaltando';

/** Onde se corrige cada item: no formulário do documento, na qualificação de quem assina (passo
 *  Revisar) ou em Configurações. */
export type OndeCorrigir = 'dados' | 'pessoas' | 'empresa' | 'responsavel';

export interface ItemConferencia {
  /** erro: o documento sai errado ou incompleto; aviso: convém conferir. */
  nivel: 'erro' | 'aviso';
  texto: string;
  onde: OndeCorrigir;
}

// Documentos que levam o número do registro do responsável (CREA/CAU) junto da ART.
const USA_REGISTRO: TipoDocumentoTecnico[] = ['memorial', 'abnt', 'laudo'];

/** Conferência do que falta antes de gerar um documento, numa lista só: a revisão técnica
 *  (frações, áreas, CPF), a qualificação de quem assina e os dados da empresa e do responsável que
 *  saem em todo documento. Só lê os dados; não grava nada. */
export function conferirDocumento(d: {
  trabalho: Process;
  tipo: TipoDocumentoTecnico;
  cliente?: Client;
  clientes: Client[];
  config: CompanyConfig;
  /** Cidade que o documento usará (a de Configurações ou a padrão da empresa). */
  cidade: string;
}): ItemConferencia[] {
  const { config, tipo } = d;
  const itens: ItemConferencia[] = [];

  // Empresa e responsável: aparecem no cabeçalho e na assinatura de todo documento.
  if (!config.responsavelNome?.trim())
    itens.push({ nivel: 'erro', texto: 'Responsável técnico sem nome: a assinatura sai como "(configure em Configurações)".', onde: 'responsavel' });
  else if (USA_REGISTRO.includes(tipo) && !config.responsavelCrea?.trim())
    itens.push({ nivel: 'aviso', texto: 'Registro do responsável técnico (CREA/CAU) em branco.', onde: 'responsavel' });
  if (!config.nomeFantasia?.trim() && !config.razaoSocial?.trim())
    itens.push({ nivel: 'aviso', texto: 'Nome da empresa em branco.', onde: 'empresa' });
  if (!d.cidade.trim())
    itens.push({ nivel: 'aviso', texto: 'Cidade dos documentos em branco: o local e a data saem sem cidade.', onde: 'empresa' });

  // Quem assina: qualificação incompleta deixa a frase "FULANO, brasileiro, casado…" pela metade.
  pessoasIncompletas(d.trabalho, d.cliente, d.clientes, tipo).forEach(p => itens.push({
    nivel: 'aviso', onde: 'pessoas',
    texto: `Qualificação de ${p.nome}: falta ${p.faltando.map(c => c === 'rg' ? 'RG' : ROTULO_CAMPO[c].toLowerCase()).join(', ')}.`,
  }));

  // Revisão técnica do próprio documento.
  revisarDocumento(d.trabalho, tipo).forEach(p => itens.push({ nivel: p.nivel, texto: p.texto, onde: 'dados' }));

  // Erros primeiro, mantendo a ordem dentro de cada nível.
  return [...itens.filter(i => i.nivel === 'erro'), ...itens.filter(i => i.nivel === 'aviso')];
}
