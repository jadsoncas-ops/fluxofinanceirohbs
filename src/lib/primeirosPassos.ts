import type { Client, CompanyConfig, DocumentRecord, Process, Transaction } from '@/lib/types';
import { isIncome } from '@/lib/lancamentos';

export type IdPasso = 'empresa' | 'logo' | 'responsavel' | 'cliente' | 'trabalho' | 'documento' | 'cobranca';

export interface Passo {
  id: IdPasso;
  titulo: string;
  /** Nome curto, para a fileira de passos. */
  curto: string;
  /** Por que esse passo importa, em uma frase. */
  porque: string;
  /** Texto do botão que leva à tela que resolve. */
  botao: string;
  feito: boolean;
}

/** Os primeiros passos de um escritório novo, na ordem que leva ao primeiro documento gerado e à
 *  primeira cobrança. Cada passo se marca sozinho pelos dados: ninguém precisa "marcar como feito". */
export function montarPrimeirosPassos(d: {
  config: CompanyConfig; clientes: Client[]; trabalhos: Process[]; documentos: DocumentRecord[]; transacoes: Transaction[];
}): Passo[] {
  const c = d.config;
  return [
    { id: 'empresa', curto: 'Empresa', titulo: 'Dados da empresa', porque: 'Nome, cidade e contato entram no cabeçalho de todo documento.', botao: 'Preencher dados',
      feito: !!(c.nomeFantasia || c.razaoSocial) && !!c.cidade },
    { id: 'logo', curto: 'Logo', titulo: 'Logo', porque: 'Vai no papel timbrado dos documentos e das propostas.', botao: 'Enviar logo',
      feito: !!c.logoUrl },
    { id: 'responsavel', curto: 'Responsável', titulo: 'Responsável técnico', porque: 'Nome e registro de quem assina os documentos.', botao: 'Informar responsável',
      feito: !!c.responsavelNome && !!c.responsavelCrea },
    { id: 'cliente', curto: 'Cliente', titulo: 'Primeiro cliente', porque: 'Os dados dele preenchem os documentos sozinhos.', botao: 'Cadastrar cliente',
      feito: d.clientes.length > 0 },
    { id: 'trabalho', curto: 'Trabalho', titulo: 'Primeiro trabalho', porque: 'Escolha o serviço: as etapas, o checklist e os documentos vêm prontos.', botao: 'Criar trabalho',
      feito: d.trabalhos.length > 0 },
    { id: 'documento', curto: 'Documento', titulo: 'Primeiro documento', porque: 'Escolha o modelo, revise e gere. Os dados do trabalho já entram.', botao: 'Gerar documento',
      feito: d.documentos.some(x => !!x.tipoTecnico) },
    { id: 'cobranca', curto: 'Cobrança', titulo: 'Primeira cobrança', porque: 'Lance o que o cliente vai pagar e acompanhe no Financeiro.', botao: 'Criar cobrança',
      feito: d.transacoes.some(isIncome) },
  ];
}
