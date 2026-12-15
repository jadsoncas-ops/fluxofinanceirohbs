import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { getTransactions, salvarCategoriasDaEmpresa } from '@/lib/storage';
import { categoriasDaEmpresa, categoriasDeEntrada, categoriasDeSaida, chaveCategoria, type CategoriasDaEmpresa } from '@/lib/financeiro/categorias';
import { nomesDeServicos } from '@/lib/trabalhos/tiposServico';
import { CATEGORIAS_SAIDA } from '@/lib/types';
import { cn } from '@/lib/utils';

const CAMPO = 'min-h-10 px-3 rounded-lg border border-border bg-background text-[14px]';

/**
 * Configurações › Categorias. Entradas vêm dos serviços + as criadas aqui; saídas são uma lista da
 * empresa. Esconder só tira da lista de escolha: nada é apagado e os relatórios somam igual.
 */
export function CategoriasEditor({ podeEditar }: { podeEditar: boolean }) {
  const [valor, setValor] = useState<CategoriasDaEmpresa>(() => categoriasDaEmpresa());
  const [salvando, setSalvando] = useState(false);
  const transacoes = useMemo(() => getTransactions(), []);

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
    const k = chaveCategoria(nome);
    const semOculta = (valor.ocultas ?? []).filter(x => chaveCategoria(x) !== k);
    const novo: CategoriasDaEmpresa = entrada
      ? { ...valor, entradas: [...(valor.entradas ?? []), nome], ocultas: semOculta }
      : { ...valor, saidas: [...(valor.saidas ?? CATEGORIAS_SAIDA), nome], ocultas: semOculta };
    void gravar(novo, `"${nome}" adicionada.`);
  };

  return (
    <div className="flex flex-col gap-6 p-[22px]">
      <Bloco
        titulo="Entradas (receitas)"
        dica="Seus serviços já são categorias: renomeie ou crie serviços em Serviços. Aqui você acrescenta outras."
        itens={categoriasDeEntrada(transacoes, { ...valor, ocultas: [] })}
        origem={c => {
          const k = chaveCategoria(c);
          if (nomesDeServicos().some(s => chaveCategoria(s) === k)) return 'Serviço';
          if ((valor.entradas ?? []).some(s => chaveCategoria(s) === k)) return 'Criada por você';
          return 'Já usada';
        }}
        entrada
        transacoes={transacoes}
        ocultas={ocultas}
        podeEditar={podeEditar && !salvando}
        onAlternar={alternar}
        onAdicionar={n => adicionar(true, n)}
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
      />
      <p className="text-[13px] text-muted-foreground">
        Esconder só tira a categoria da lista de escolha. Os lançamentos antigos continuam com ela e os relatórios somam igual.
        Para trocar um nome, adicione o novo e esconda o antigo.
      </p>
    </div>
  );
}

function Bloco({ titulo, dica, itens, origem, entrada, transacoes, ocultas, podeEditar, onAlternar, onAdicionar }: {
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
    const n = nova.trim();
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
              <span className="text-[12px] text-muted-foreground">{origem(c)}{n > 0 ? ` · ${n} ${n === 1 ? 'lançamento' : 'lançamentos'}` : ''}</span>
              {podeEditar && (
                <button type="button" onClick={() => onAlternar(c)} className="h-8 px-2.5 rounded-lg border border-border text-[12.5px] font-semibold">
                  {oculta ? 'Mostrar' : 'Esconder'}
                </button>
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
