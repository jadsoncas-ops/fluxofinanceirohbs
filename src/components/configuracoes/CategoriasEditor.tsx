import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { getTransactions, moverLancamentosDeCategoria, salvarCategoriasDaEmpresa } from '@/lib/storage';
import { categoriasDaEmpresa, categoriasDeEntrada, categoriasDeSaida, chaveCategoria, comCategoria, lancamentosDaCategoria, nomeCategoria, categoriaDoTrabalho, podeMudarCategoria, renomearCategoria, semCategoria, type CategoriasDaEmpresa } from '@/lib/financeiro/categorias';
import { nomesDeServicos } from '@/lib/trabalhos/tiposServico';
import { CATEGORIAS_SAIDA } from '@/lib/types';
import { cn } from '@/lib/utils';
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

const CAMPO = 'min-h-10 px-3 rounded-lg border border-border bg-background text-[14px]';

/**
 * Configurações › Categorias. Entradas vêm dos serviços + as criadas aqui; saídas são uma lista da
 * empresa. Esconder só tira da lista de escolha; apagar tira a categoria, nunca os lançamentos: eles
 * ficam com o nome antigo ou passam para outra categoria, como a pessoa escolher.
 */
export function CategoriasEditor({ podeEditar }: { podeEditar: boolean }) {
  const [valor, setValor] = useState<CategoriasDaEmpresa>(() => categoriasDaEmpresa());
  const [salvando, setSalvando] = useState(false);
  const [transacoes, setTransacoes] = useState(() => getTransactions());
  const [editando, setEditando] = useState<{ nome: string; entrada: boolean } | null>(null);
  const [apagando, setApagando] = useState<{ nome: string; entrada: boolean } | null>(null);

  async function gravar(novo: CategoriasDaEmpresa, aviso: string) {
    setSalvando(true);
    try {
      await salvarCategoriasDaEmpresa(novo);
      setValor(novo);
      toast.success(aviso);
    } catch {
      toast.error('Não foi possível salvar as categorias.');
    } finally {
      setSalvando(false);
    }
  }

  const ocultas = new Set((valor.ocultas ?? []).map(chaveCategoria));
  const alternar = (c: string) => {
    const k = chaveCategoria(c);
    const lista = valor.ocultas ?? [];
    const novo = ocultas.has(k) ? lista.filter(x => chaveCategoria(x) !== k) : [...lista, c];
    void gravar({ ...valor, ocultas: novo }, ocultas.has(k) ? `"${c}" voltou para a lista.` : `"${c}" escondida da lista.`);
  };
  const adicionar = (entrada: boolean, nome: string) => {
    void gravar(comCategoria(valor, nome, entrada), `"${nome}" adicionada.`);
  };
  async function renomear(de: string, para: string, entrada: boolean, mover: boolean) {
    setSalvando(true);
    try {
      if (mover) {
        await moverLancamentosDeCategoria(lancamentosDaCategoria(getTransactions(), de, entrada).map(t => t.id), para);
        setTransacoes(getTransactions());
      }
    } catch {
      toast.error('Não foi possível atualizar as movimentações. A categoria não foi alterada.');
      setSalvando(false);
      return;
    }
    setEditando(null);
    await gravar(renomearCategoria(valor, de, para, entrada), `"${de}" agora é "${para}".`);
  }
  async function apagar(nome: string, entrada: boolean, destino: string) {
    setSalvando(true);
    try {
      // Move primeiro: se falhar, a categoria continua lá e nada fica pela metade.
      if (destino) {
        await moverLancamentosDeCategoria(lancamentosDaCategoria(getTransactions(), nome, entrada).map(t => t.id), destino);
        setTransacoes(getTransactions());
      }
    } catch {
      toast.error('Não foi possível mover as movimentações. A categoria não foi apagada.');
      setSalvando(false);
      return;
    }
    setApagando(null);
    await gravar(semCategoria(valor, nome, entrada), `"${nome}" apagada.`);
  }

  const ehDeServico = (c: string) => nomesDeServicos().some(s => chaveCategoria(categoriaDoTrabalho(s)) === chaveCategoria(c));

  return (
    <div className="flex flex-col gap-6 p-[22px]">
      <Bloco
        titulo="Entradas (receitas)"
        dica="Seus serviços já são categorias. Aqui você acrescenta outras, muda o nome ou apaga."
        itens={categoriasDeEntrada(transacoes, { ...valor, ocultas: [] })}
        origem={c => {
          const k = chaveCategoria(c);
          if (ehDeServico(c)) return 'Serviço';
          if ((valor.entradas ?? []).some(s => chaveCategoria(s) === k)) return 'Criada por você';
          return 'Já usada';
        }}
        entrada
        transacoes={transacoes}
        ocultas={ocultas}
        podeEditar={podeEditar && !salvando}
        onAlternar={alternar}
        onAdicionar={n => adicionar(true, n)}
        onApagar={nome => setApagando({ nome, entrada: true })}
        onEditar={nome => setEditando({ nome, entrada: true })}
      />
      <Bloco
        titulo="Saídas (despesas)"
        dica="Custos e repasses do dia a dia."
        itens={categoriasDeSaida(transacoes, { ...valor, ocultas: [] })}
        origem={c => ((valor.saidas ?? CATEGORIAS_SAIDA).some(s => chaveCategoria(s) === chaveCategoria(c)) ? 'Da lista' : 'Já usada')}
        entrada={false}
        transacoes={transacoes}
        ocultas={ocultas}
        podeEditar={podeEditar && !salvando}
        onAlternar={alternar}
        onAdicionar={n => adicionar(false, n)}
        onApagar={nome => setApagando({ nome, entrada: false })}
        onEditar={nome => setEditando({ nome, entrada: false })}
      />
      <p className="text-[13px] text-muted-foreground">
        Esconder só tira a categoria da lista de escolha. Apagar tira de vez, e você decide o que fazer com as movimentações que a usam; nenhuma é apagada.
      </p>
      {editando && (
        <EditarCategoria
          key={editando.nome}
          nome={editando.nome}
          usos={lancamentosDaCategoria(transacoes, editando.nome, editando.entrada).length}
          ehServico={editando.entrada && ehDeServico(editando.nome)}
          existentes={editando.entrada ? categoriasDeEntrada(transacoes, { ...valor, ocultas: [] }) : categoriasDeSaida(transacoes, { ...valor, ocultas: [] })}
          salvando={salvando}
          onFechar={() => setEditando(null)}
          onSalvar={(para, mover) => void renomear(editando.nome, para, editando.entrada, mover)}
        />
      )}
      {apagando && (
        <ApagarCategoria
          key={apagando.nome}
          nome={apagando.nome}
          usos={lancamentosDaCategoria(transacoes, apagando.nome, apagando.entrada).length}
          ehServico={apagando.entrada && ehDeServico(apagando.nome)}
          destinos={(apagando.entrada ? categoriasDeEntrada(transacoes, valor) : categoriasDeSaida(transacoes, valor)).filter(c => chaveCategoria(c) !== chaveCategoria(apagando.nome))}
          salvando={salvando}
          onFechar={() => setApagando(null)}
          onApagar={destino => void apagar(apagando.nome, apagando.entrada, destino)}
        />
      )}
    </div>
  );
}

function EditarCategoria({ nome, usos, ehServico, existentes, salvando, onFechar, onSalvar }: {
  nome: string;
  usos: number;
  ehServico: boolean;
  existentes: string[];
  salvando: boolean;
  onFechar: () => void;
  onSalvar: (para: string, mover: boolean) => void;
}) {
  const [texto, setTexto] = useState(nome);
  const [mover, setMover] = useState(true);
  const para = nomeCategoria(texto);
  const repetida = chaveCategoria(para) !== chaveCategoria(nome) && existentes.some(c => chaveCategoria(c) === chaveCategoria(para));
  const valido = !!chaveCategoria(para) && para !== nome && !repetida;
  return (
    <AlertDialog open onOpenChange={v => { if (!v && !salvando) onFechar(); }}>
      <AlertDialogContent>
        <form className="contents" onSubmit={e => { e.preventDefault(); if (valido && !salvando) onSalvar(para, mover && usos > 0); }}>
          <AlertDialogHeader>
            <AlertDialogTitle>Editar categoria</AlertDialogTitle>
            <AlertDialogDescription>
              {ehServico ? 'Muda só o nome no financeiro: o serviço continua com o nome dele em Serviços, e as próximas cobranças usam o nome novo.' : 'O nome novo aparece na lista de escolha.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
            Nome da categoria
            <input className={cn(CAMPO, 'w-full min-w-0')} value={texto} disabled={salvando} autoFocus onChange={e => setTexto(e.target.value)} />
            {repetida && <span className="font-normal text-tone-red-fg">Essa categoria já existe. Para juntar as duas, apague esta e passe as movimentações para a outra.</span>}
          </label>
          {usos > 0 && (
            <label className="flex items-start gap-2.5 text-[14px]">
              <input type="checkbox" className="mt-1" checked={mover} disabled={salvando} onChange={e => setMover(e.target.checked)} />
              <span>{usos === 1 ? 'Mudar também na movimentação que já usa esta categoria' : `Mudar também nas ${usos} movimentações que já usam esta categoria`}</span>
            </label>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel type="button" disabled={salvando}>Cancelar</AlertDialogCancel>
            <button type="submit" disabled={!valido || salvando} className="min-h-10 px-4 rounded-lg bg-primary text-primary-foreground text-[14px] font-semibold disabled:opacity-40">{salvando ? 'Salvando…' : 'Salvar'}</button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function ApagarCategoria({ nome, usos, ehServico, destinos, salvando, onFechar, onApagar }: {
  nome: string;
  usos: number;
  ehServico: boolean;
  destinos: string[];
  salvando: boolean;
  onFechar: () => void;
  onApagar: (destino: string) => void;
}) {
  const [destino, setDestino] = useState('');
  return (
    <AlertDialog open onOpenChange={v => { if (!v && !salvando) onFechar(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Apagar a categoria "{nome}"?</AlertDialogTitle>
          <AlertDialogDescription>
            {usos === 0 ? 'Nenhuma movimentação usa esta categoria.' : `${usos === 1 ? '1 movimentação usa' : `${usos} movimentações usam`} esta categoria. Nenhuma movimentação é apagada.`}
            {ehServico && ' O serviço continua em Serviços; as próximas cobranças dele entram como "Serviço técnico".'}
            {' '}Para ter a categoria de volta, adicione o mesmo nome.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {usos > 0 && (
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
            O que fazer com as movimentações
            <select className={cn(CAMPO, 'w-full min-w-0')} value={destino} disabled={salvando} onChange={e => setDestino(e.target.value)}>
              <option value="">Deixar com o nome antigo</option>
              {destinos.map(c => <option key={c} value={c}>Passar para: {c}</option>)}
            </select>
            {destino && <span className="font-normal text-muted-foreground">Os relatórios passam a somar essas movimentações em "{destino}". Isso não se desfaz sozinho.</span>}
          </label>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={salvando}>Cancelar</AlertDialogCancel>
          <button type="button" disabled={salvando} onClick={() => onApagar(destino)} className="min-h-10 px-4 rounded-lg bg-destructive text-destructive-foreground text-[14px] font-semibold disabled:opacity-40">
            {salvando ? 'Apagando…' : destino ? 'Passar e apagar' : 'Apagar'}
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function Bloco({ titulo, dica, itens, origem, entrada, transacoes, ocultas, podeEditar, onAlternar, onAdicionar, onApagar, onEditar }: {
  titulo: string;
  dica: string;
  itens: string[];
  origem: (c: string) => string;
  entrada: boolean;
  transacoes: ReturnType<typeof getTransactions>;
  ocultas: Set<string>;
  podeEditar: boolean;
  onAlternar: (c: string) => void;
  onAdicionar: (nome: string) => void;
  onApagar: (nome: string) => void;
  onEditar: (nome: string) => void;
}) {
  const [nova, setNova] = useState('');
  const usos = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of transacoes) {
      if (!t.categoria || (t.tipo === 'Entrada' || t.tipo === 'A Receber') !== entrada) continue;
      const k = chaveCategoria(t.categoria);
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return m;
  }, [transacoes, entrada]);
  const jaExiste = !!nova.trim() && itens.some(c => chaveCategoria(c) === chaveCategoria(nova)) && !ocultas.has(chaveCategoria(nova));
  const enviar = () => {
    const n = nomeCategoria(nova);
    if (!n || jaExiste) return;
    onAdicionar(n);
    setNova('');
  };

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-col gap-0.5">
        <span className="text-[15px] font-bold">{titulo}</span>
        <span className="text-[13px] text-muted-foreground">{dica}</span>
      </div>
      <ul className="rounded-[12px] border border-border divide-y divide-divider">
        {itens.map(c => {
          const k = chaveCategoria(c);
          const oculta = ocultas.has(k);
          const n = usos.get(k) ?? 0;
          return (
            <li key={c} className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2.5', oculta && 'opacity-55')}>
              <span className={cn('flex-1 min-w-[160px] text-[14px] font-medium', oculta && 'line-through')}>{c}</span>
              <span className="text-[12px] text-muted-foreground">{origem(c)}{n > 0 ? ` · ${n} ${n === 1 ? 'movimentação' : 'movimentações'}` : ''}</span>
              {podeEditar && (
                <span className="flex items-center gap-2">
                  <button type="button" onClick={() => onAlternar(c)} className="h-8 px-2.5 rounded-lg border border-border text-[12.5px] font-semibold">
                    {oculta ? 'Mostrar' : 'Esconder'}
                  </button>
                  {podeMudarCategoria(c, entrada) ? (
                    <>
                      <button type="button" onClick={() => onEditar(c)} aria-label={`Editar ${c}`} className="h-8 px-2.5 rounded-lg border border-border text-[12.5px] font-semibold">Editar</button>
                      <button type="button" onClick={() => onApagar(c)} aria-label={`Apagar ${c}`} className="h-8 px-2.5 rounded-lg border border-border text-[12.5px] font-semibold text-tone-red-fg">Apagar</button>
                    </>
                  ) : (
                    <span className="text-[12px] text-muted-foreground" title="O sistema usa esta quando não sabe qual é a categoria.">Padrão</span>
                  )}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {podeEditar && (
        <div className="flex flex-wrap gap-2">
          <input className={cn(CAMPO, 'flex-1 min-w-[200px]')} value={nova} onChange={e => setNova(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); enviar(); } }}
            placeholder={entrada ? 'Ex.: Laudo de vizinhança' : 'Ex.: Taxa da prefeitura'} aria-label={`Nova categoria de ${entrada ? 'entrada' : 'saída'}`} />
          <button type="button" onClick={enviar} disabled={!nova.trim() || jaExiste} className="min-h-10 px-4 rounded-lg bg-primary text-primary-foreground text-[13px] font-semibold disabled:opacity-40">+ Adicionar</button>
          {jaExiste && <span className="w-full text-[12.5px] text-tone-red-fg">Essa categoria já está na lista.</span>}
        </div>
      )}
    </div>
  );
}
