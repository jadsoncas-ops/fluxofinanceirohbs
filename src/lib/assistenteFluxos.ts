export type FluxoAssistente = 'proposta' | 'cliente' | 'saida' | 'entrada' | 'agenda' | 'trabalho' | null;

export type ResultadoAssistente = {
  fluxo: FluxoAssistente;
  texto: string;
  pergunta: string;
  acao: { rota: string; label: string } | null;
};

export function interpretarPedido(texto: string): ResultadoAssistente {
  const q = texto.toLowerCase();
  if (q.includes('proposta') || q.includes('orçamento')) return { fluxo: 'proposta', texto: 'Entendi. Vamos montar uma proposta passo a passo com cliente, serviços, valor, prazo e pagamento.', pergunta: 'Para começar: qual é o nome do cliente da proposta?', acao: { rota: '/comercial', label: 'Abrir criação de proposta' } };
  if (q.includes('despesa') || q.includes('saída') || q.includes('pagamento')) return { fluxo: 'saida', texto: 'Entendi. Vamos registrar uma saída com valor, categoria, data e vínculo opcional.', pergunta: 'Qual foi o valor da saída?', acao: { rota: '/caixa', label: 'Abrir Financeiro' } };
  if (q.includes('recebimento') || q.includes('receita') || q.includes('entrada')) return { fluxo: 'entrada', texto: 'Entendi. Vamos registrar uma entrada, única ou parcelada, vinculada ao cliente.', pergunta: 'Qual foi o valor que entrou?', acao: { rota: '/caixa', label: 'Abrir recebimento' } };
  if (q.includes('cliente') || q.includes('cadastro')) return { fluxo: 'cliente', texto: 'Entendi. Vamos cadastrar o cliente e, se necessário, adicionar proprietários, sócios e assinantes.', pergunta: 'Qual é o nome completo ou empresa do novo cliente?', acao: { rota: '/clientes', label: 'Abrir cadastro de cliente' } };
  if (q.includes('agenda') || q.includes('hoje') || q.includes('tarefa')) return { fluxo: 'agenda', texto: 'Entendi. Vou mostrar sua agenda operacional com tarefas de hoje, atrasos e próximos prazos.', pergunta: 'Quer organizar tarefas de hoje ou criar um novo compromisso?', acao: { rota: '/tarefas', label: 'Abrir agenda do dia' } };
  if (q.includes('trabalho') || q.includes('processo')) return { fluxo: 'trabalho', texto: 'Entendi. Vou abrir o fluxo de trabalhos para acompanhar cada etapa.', pergunta: 'Você quer acompanhar um trabalho existente ou cadastrar um novo?', acao: { rota: '/trabalhos', label: 'Abrir fluxo de trabalhos' } };
  return { fluxo: null, texto: 'Posso ajudar com clientes, propostas, trabalhos, documentos, financeiro, tarefas e agenda. O que você precisa fazer?', pergunta: '', acao: null };
}
