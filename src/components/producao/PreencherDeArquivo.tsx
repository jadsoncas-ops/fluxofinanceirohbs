import { useRef, useState } from 'react';
import { Sparkles, Upload, Loader2, ArrowRight } from 'lucide-react';
import { Process } from '@/lib/types';
import { updateProcess, registrarEvento } from '@/lib/storage';
import { prepararArquivos, extrairDadosDoDocumento } from '@/lib/producao/lerDocumento';
import { proporMudancas, aplicarMudancas, DadosExtraidos, MudancaProposta } from '@/lib/producao/extracaoDocumento';
import { SideDrawer } from '@/components/hbs/SideDrawer';
import { Botao } from '@/components/hbs/Botao';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

/** "Preencher com IA": solta um PDF ou foto (memorial aprovado, matrícula, planta…), a IA lê e o
 *  app mostra só o que mudaria nos dados técnicos — nada é salvo sem a pessoa conferir e aplicar. */
export function PreencherDeArquivo({ trabalho, onApplied }: { trabalho: Process; onApplied: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [etapa, setEtapa] = useState<'parado' | 'abrindo' | 'lendo'>('parado');
  const [arrastando, setArrastando] = useState(false);
  const [resultado, setResultado] = useState<{ dados: DadosExtraidos; mudancas: MudancaProposta[]; arquivo: string } | null>(null);
  const [escolhidas, setEscolhidas] = useState<Set<string>>(new Set());

  async function processar(lista: FileList | null) {
    const arquivos = Array.from(lista || []);
    if (arquivos.length === 0 || etapa !== 'parado') return;
    try {
      setEtapa('abrindo');
      const conteudo = await prepararArquivos(arquivos);
      setEtapa('lendo');
      const { dados } = await extrairDadosDoDocumento(conteudo);
      const mudancas = proporMudancas(trabalho, dados);
      if (mudancas.length === 0) {
        toast.success('Li o documento: os dados do trabalho já batem com ele.');
        return;
      }
      setResultado({ dados, mudancas, arquivo: arquivos.map(a => a.name).join(', ') });
      setEscolhidas(new Set(mudancas.map(m => m.chave)));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não consegui ler o documento.');
    } finally {
      setEtapa('parado');
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  function alternar(chave: string) {
    setEscolhidas(atual => {
      const nova = new Set(atual);
      if (nova.has(chave)) nova.delete(chave); else nova.add(chave);
      return nova;
    });
  }

  function aplicar() {
    if (!resultado) return;
    updateProcess(aplicarMudancas(trabalho, resultado.dados, escolhidas));
    registrarEvento({ modulo: 'Produção Técnica', texto: `Dados técnicos preenchidos com IA a partir de "${resultado.arquivo}" (${escolhidas.size} campo${escolhidas.size === 1 ? '' : 's'})`, clienteId: trabalho.clienteId, trabalhoId: trabalho.id });
    toast.success(`${escolhidas.size} dado${escolhidas.size === 1 ? '' : 's'} preenchido${escolhidas.size === 1 ? '' : 's'}. Confira o documento ao lado.`);
    setResultado(null);
    onApplied();
  }

  const ocupado = etapa !== 'parado';
  const observacao = typeof resultado?.dados.observacao === 'string' ? resultado.dados.observacao : '';

  return (
    <>
      <div
        onDragOver={e => { e.preventDefault(); setArrastando(true); }}
        onDragLeave={() => setArrastando(false)}
        onDrop={e => { e.preventDefault(); setArrastando(false); void processar(e.dataTransfer.files); }}
        onClick={() => !ocupado && inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && !ocupado && inputRef.current?.click()}
        className={cn(
          'rounded-xl border-2 border-dashed px-4 py-3 flex items-center gap-3 cursor-pointer transition-colors',
          arrastando ? 'border-accent bg-accent-soft' : 'border-accent/30 bg-accent-soft/40 hover:border-accent/60',
          ocupado && 'cursor-wait',
        )}
      >
        <span className="w-9 h-9 rounded-lg bg-accent text-accent-foreground grid place-items-center flex-none">
          {ocupado ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[12.5px] font-semibold">
            {etapa === 'abrindo' ? 'Abrindo o arquivo…' : etapa === 'lendo' ? 'A IA está lendo o documento…' : 'Preencher com IA a partir de um arquivo'}
          </div>
          <div className="text-[13px] text-muted-foreground">
            {ocupado ? 'Leva alguns segundos.' : 'Solte aqui ou clique: memorial aprovado, matrícula, planta ou foto (PDF, JPG, PNG).'}
          </div>
        </div>
        {!ocupado && <Upload className="w-4 h-4 text-accent flex-none" />}
        <input ref={inputRef} type="file" accept="application/pdf,image/*" multiple className="hidden" onChange={e => void processar(e.target.files)} />
      </div>

      <SideDrawer open={!!resultado} onClose={() => setResultado(null)} rotulo="Preencher com IA" titulo="Conferir o que a IA leu" largura={680}
        descricao={<>De <span className="text-foreground font-semibold">{resultado?.arquivo}</span>. Desmarque o que não quiser trocar: nada muda antes de você aplicar.{observacao && <span className="block mt-1 italic">“{observacao}”</span>}</>}
        rodape={<><Botao onClick={() => setResultado(null)}>Cancelar</Botao><Botao variante="primario" onClick={aplicar} disabled={escolhidas.size === 0}>Aplicar {escolhidas.size} {escolhidas.size === 1 ? 'mudança' : 'mudanças'}</Botao></>}>
        <div className="flex flex-col gap-3">
          <button onClick={() => setEscolhidas(escolhidas.size === resultado?.mudancas.length ? new Set() : new Set(resultado?.mudancas.map(m => m.chave)))} className="self-start min-h-8 text-[14px] font-semibold text-action hover:text-action-hover">
            {escolhidas.size === resultado?.mudancas.length ? 'Desmarcar tudo' : 'Marcar tudo'}
          </button>
          <div className="border border-border rounded-[12px] overflow-hidden">
            {resultado?.mudancas.map(m => (
              <label key={m.chave} className="flex items-start gap-3 px-4 py-3 border-b border-divider last:border-b-0 cursor-pointer hover:bg-bg-header">
                <input type="checkbox" checked={escolhidas.has(m.chave)} onChange={() => alternar(m.chave)} className="w-5 h-5 mt-0.5 accent-action flex-none" />
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-semibold">{m.rotulo}</div>
                  <div className="text-[14px] flex items-center gap-1.5 flex-wrap mt-0.5">
                    <span className="text-muted-foreground line-through">{m.atual}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-muted-foreground flex-none" />
                    <span className="text-foreground font-mono-hbs break-all">{m.novo}</span>
                  </div>
                </div>
              </label>
            ))}
          </div>
        </div>
      </SideDrawer>
    </>
  );
}
