import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, Phone } from 'lucide-react';
import { toast } from 'sonner';
import { SideDrawer, BlocoPainel, Campo, CAMPO } from '@/components/hbs/SideDrawer';
import { Botao } from '@/components/hbs/Botao';
import { StatusChip } from '@/components/ui/StatusChip';
import { updateClient, registrarEvento, getClients } from '@/lib/storage';
import { montarMensagemLembreteVencimento, linkWhatsApp } from '@/lib/mensagens';
import { type ClienteNaFila, telefoneDoTexto, temWhatsApp } from '@/lib/financeiro/filaCobranca';
import { cn } from '@/lib/utils';
import type { Client } from '@/lib/types';

type Resultado = 'whatsapp' | 'outro' | 'pulado';

const reais = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;

/**
 * Cobrança em sequência: um cliente por vez, com a mensagem pronta (e editável) e todas as
 * parcelas dele. "Abrir WhatsApp e seguir" manda, registra o contato e passa para o próximo.
 * Quem não tem WhatsApp pode ganhar um número ali mesmo ou ficar registrado como cobrado por
 * outro meio. Serve também para um cliente só (o "Enviar lembrete" de cada linha).
 */
export function CobrarAtrasadosPainel({ open, onClose, fila, onMudou, titulo = 'Cobrar os atrasados' }: {
  open: boolean;
  onClose: () => void;
  fila: ClienteNaFila[];
  onMudou: () => void;
  titulo?: string;
}) {
  // A fila é fixada ao abrir: registrar a cobrança muda os dados, mas não a ordem de quem falta.
  const [lista, setLista] = useState<ClienteNaFila[]>([]);
  const [i, setI] = useState(0);
  const [resultados, setResultados] = useState<Record<string, Resultado>>({});
  const [mensagem, setMensagem] = useState('');
  const [telefoneTexto, setTelefoneTexto] = useState('');
  const [clientes, setClientes] = useState<Record<string, Client>>({});

  useEffect(() => {
    if (!open) return;
    setLista(fila); setI(0); setResultados({}); setClientes({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const atual = lista[i];
  const cliente = atual ? clientes[atual.cliente.id] || atual.cliente : undefined;
  const mensagemPronta = useMemo(() => atual ? montarMensagemLembreteVencimento({
    clienteNome: atual.cliente.nome,
    itens: atual.linhas.map(l => ({ descricao: l.t.descricao, valor: l.t.valor, data: l.t.data, trabalho: l.trabalho?.objeto })),
  }) : '', [atual]);
  useEffect(() => { setMensagem(mensagemPronta); setTelefoneTexto(''); }, [mensagemPronta]);

  function registrar(r: Resultado) {
    if (!atual) return;
    const c = getClients().find(x => x.id === atual.cliente.id) || cliente!;
    const hoje = new Date().toISOString().slice(0, 10);
    if (r !== 'pulado') {
      const jaHoje = (c.lembretesCobranca || []).some(ts => new Date(ts).toISOString().slice(0, 10) === hoje);
      if (!jaHoje) updateClient({ ...c, lembretesCobranca: [...(c.lembretesCobranca || []), Date.now()] });
      registrarEvento({
        modulo: 'Financeiro',
        texto: `${r === 'whatsapp' ? 'Cobrança enviada por WhatsApp' : 'Cobrança feita por outro meio'}: ${atual.linhas.map(l => l.t.descricao).join(', ')}`,
        clienteId: c.id,
        trabalhoId: atual.linhas.length === 1 ? atual.linhas[0].t.processId || null : null,
      });
      onMudou();
    }
    if (lista.length === 1) { if (r !== 'pulado') toast.success('Cobrança registrada na ficha do cliente.'); onClose(); return; }
    setResultados(s => ({ ...s, [atual.cliente.id]: r }));
    setI(n => n + 1);
  }

  function enviarWhatsApp() {
    if (!cliente?.telefone?.ddd || !cliente.telefone.numero) return;
    window.open(linkWhatsApp(cliente.telefone.ddd, cliente.telefone.numero, mensagem), '_blank', 'noreferrer');
    registrar('whatsapp');
  }

  function salvarTelefone() {
    const tel = telefoneDoTexto(telefoneTexto);
    if (!tel || !cliente) { toast.error('Digite o número com DDD, por exemplo (71) 99999-1234.'); return; }
    const c = getClients().find(x => x.id === cliente.id) || cliente;
    const novo = { ...c, telefone: tel };
    updateClient(novo);
    setClientes(s => ({ ...s, [novo.id]: novo }));
    toast.success('WhatsApp salvo no cadastro.');
    onMudou();
  }

  const terminou = lista.length > 0 && i >= lista.length;
  const contagem = (r: Resultado) => Object.values(resultados).filter(x => x === r).length;
  const umSo = lista.length === 1;

  const rodape = terminou || !atual ? (
    <>
      <span />
      <Botao variante="primario" onClick={onClose}>Fechar</Botao>
    </>
  ) : (
    <>
      <Botao onClick={() => (umSo ? onClose() : registrar('pulado'))}>{umSo ? 'Cancelar' : 'Pular este'}</Botao>
      <div className="flex flex-wrap gap-2">
        <Botao onClick={() => registrar('outro')}><Phone className="w-4 h-4" /> Já cobrei de outro jeito</Botao>
        {temWhatsApp(cliente) && (
          <Botao variante="primario" onClick={enviarWhatsApp} disabled={!mensagem.trim()}>
            <MessageCircle className="w-4 h-4" /> {umSo || i === lista.length - 1 ? 'Abrir WhatsApp' : 'Abrir WhatsApp e seguir'}
          </Botao>
        )}
      </div>
    </>
  );

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      rotulo="Financeiro"
      titulo={titulo}
      descricao={umSo ? 'Confira a mensagem antes de abrir o WhatsApp.' : 'Um cliente por vez, com todas as parcelas dele numa mensagem só. Cada envio fica registrado na ficha do cliente.'}
      largura={720}
      rodape={rodape}
    >
      <div className="flex flex-col gap-5">
        {!umSo && lista.length > 0 && (
          <ol className="flex flex-wrap gap-1.5" aria-label="Clientes na fila">
            {lista.map((g, k) => {
              const r = resultados[g.cliente.id];
              return (
                <li key={g.cliente.id}>
                  <button type="button" onClick={() => setI(k)} aria-current={k === i ? 'step' : undefined}
                    className={cn('min-h-9 px-3 rounded-full border text-[13px] font-medium transition-colors',
                      k === i && !terminou ? 'border-blue bg-accent-soft text-foreground' : 'border-input-border text-muted-foreground hover:bg-bg-header',
                      r === 'whatsapp' || r === 'outro' ? 'text-tone-green-fg' : r === 'pulado' ? 'line-through' : '')}>
                    {g.cliente.nome.split(' ')[0]}
                  </button>
                </li>
              );
            })}
          </ol>
        )}

        {terminou ? (
          <BlocoPainel titulo="Pronto">
            <p className="text-[15px]">
              {[
                contagem('whatsapp') > 0 && `${plural(contagem('whatsapp'), 'cobrança enviada', 'cobranças enviadas')} por WhatsApp`,
                contagem('outro') > 0 && `${plural(contagem('outro'), 'registrada', 'registradas')} como cobrada por outro meio`,
                contagem('pulado') > 0 && `${plural(contagem('pulado'), 'cliente pulado', 'clientes pulados')}`,
              ].filter(Boolean).join(', ') || 'Nenhum cliente cobrado.'}.
            </p>
            <p className="text-[14px] text-muted-foreground mt-1">Quem pagar, é só registrar o pagamento na lista.</p>
          </BlocoPainel>
        ) : atual && cliente && (
          <>
            <BlocoPainel
              titulo={umSo ? cliente.nome : `${i + 1} de ${lista.length} · ${cliente.nome}`}
              descricao={`${plural(atual.linhas.length, 'parcela', 'parcelas')} · ${reais(atual.total)}`}
            >
              <ul className="flex flex-col">
                {atual.linhas.map(l => (
                  <li key={l.t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 border-t border-divider first:border-t-0">
                    <span className="flex-[1_1_220px] min-w-0 text-[14px] truncate">{l.detalhe}</span>
                    <StatusChip tone={l.chip.tone}>{l.chip.texto}</StatusChip>
                    <span className="font-mono-hbs font-semibold text-[14px]">{reais(l.t.valor)}</span>
                  </li>
                ))}
              </ul>
              {atual.diasDesdeCobranca !== null && atual.diasDesdeCobranca <= 3 && (
                <p className="mt-3 rounded-[10px] bg-warning-soft border border-warning/30 px-3.5 py-2.5 text-[14px]">
                  Você já cobrou {cliente.nome.split(' ')[0]} {atual.diasDesdeCobranca === 0 ? 'hoje' : atual.diasDesdeCobranca === 1 ? 'ontem' : `há ${atual.diasDesdeCobranca} dias`}. Se não quiser insistir agora, pule.
                </p>
              )}
            </BlocoPainel>

            {temWhatsApp(cliente) ? (
              <Campo rotulo="Mensagem" dica={`Vai para o WhatsApp (${cliente.telefone!.ddd}) ${cliente.telefone!.numero}. Pode ajustar o texto antes.`}>
                <textarea value={mensagem} onChange={e => setMensagem(e.target.value)} rows={12} className={cn(CAMPO, 'py-3 leading-relaxed text-[14px]')} />
              </Campo>
            ) : (
              <BlocoPainel titulo="Sem WhatsApp no cadastro" descricao="Coloque o número para mandar a mensagem, ou registre que cobrou por telefone ou pessoalmente.">
                <div className="flex flex-wrap items-end gap-2">
                  <Campo rotulo="WhatsApp com DDD" className="flex-[1_1_220px]">
                    <input inputMode="tel" value={telefoneTexto} onChange={e => setTelefoneTexto(e.target.value)} onKeyDown={e => e.key === 'Enter' && salvarTelefone()} placeholder="(71) 99999-1234" className={CAMPO} />
                  </Campo>
                  <Botao onClick={salvarTelefone} disabled={!telefoneTexto.trim()}>Salvar no cadastro</Botao>
                </div>
                <Link to={`/clientes/${cliente.id}`} onClick={onClose} className="inline-block mt-3 text-[14px] font-semibold text-blue">Abrir a ficha do cliente</Link>
              </BlocoPainel>
            )}
          </>
        )}
      </div>
    </SideDrawer>
  );
}
