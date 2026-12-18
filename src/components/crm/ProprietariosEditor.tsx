import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { EstadoCivil, ProprietarioGeral } from '@/lib/types';
import { buscarCorrespondenciaPorDocumento, normalizarDocumento, type MatchParticipante } from '@/lib/clientes/participantes';
import { dadosDoCadastro, ehClienteCadastrado, type DonoDraft } from '@/lib/clientes/proprietarios';
import { mesmoDono } from '@/lib/producao/proprietarios';
import { precisaQualificarConjuge } from '@/lib/producao/documentoShared';
import { Campo, CAMPO } from '@/components/hbs/SideDrawer';
import { Botao } from '@/components/hbs/Botao';

const ESTADOS_CIVIS: EstadoCivil[] = ['Solteiro(a)', 'Casado(a)', 'Divorciado(a)', 'Viúvo(a)', 'União Estável'];

function mascara(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 14);
  return d.length <= 11
    ? d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2')
    : d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{0,2}).*/, '$1.$2.$3/$4-$5').replace(/-$/, '');
}

/** "+ Proprietário": os outros donos, com a qualificação que os documentos usam. Quem usa decide quando gravar. */
export function ProprietariosEditor({ lista, onSalvar, onRemover, principal, enderecoPrincipal, onPendente, somenteAdicionar, semBotao, pedirNovo }: {
  lista: DonoDraft[];
  onSalvar: (d: DonoDraft) => void;
  onRemover: (key: string) => void;
  principal: { nome: string; cpf?: string | null };
  enderecoPrincipal?: string;
  /** Avisa que há alguém digitado e ainda não adicionado, para a tela não fechar e perder. */
  onPendente?: (pendente: boolean) => void;
  somenteAdicionar?: boolean;
  /** O botão de adicionar fica com quem usa (ex.: "+ Pessoa" das Pessoas envolvidas). */
  semBotao?: boolean;
  /** Muda de valor para abrir o formulário de um dono novo. */
  pedirNovo?: number;
}) {
  const [edicao, setEdicao] = useState<DonoDraft | null>(null);
  const [achado, setAchado] = useState<MatchParticipante | null>(null);
  const d = edicao?.dados;
  const pendente = !!d && !!(d.nome.trim() || d.cpf);
  useEffect(() => { onPendente?.(pendente); return () => onPendente?.(false); }, [pendente, onPendente]);
  const doCadastro = !!edicao && ehClienteCadastrado(edicao);
  useEffect(() => { if (pedirNovo) abrir(); }, [pedirNovo]);
  const mudar = (p: Partial<ProprietarioGeral>) => setEdicao(e => e && { ...e, dados: { ...e.dados, ...p } });

  function abrir(x?: DonoDraft) {
    setAchado(null);
    setEdicao(x ?? { key: crypto.randomUUID(), papeis: ['Coproprietário'], dados: { nome: '', cpf: '' } });
  }

  function usar(m: MatchParticipante) {
    setAchado(null);
    setEdicao(e => e && { ...e, cadastro: m, dados: { ...e.dados, ...Object.fromEntries(Object.entries(dadosDoCadastro(m)).filter(([, v]) => v)) } });
  }

  function procurar() {
    if (!edicao || edicao.pessoaId || edicao.cadastro || normalizarDocumento(d!.cpf).length < 11) return;
    const m = buscarCorrespondenciaPorDocumento(d!.cpf);
    if (!m) return setAchado(null);
    const nome = dadosDoCadastro(m).nome;
    // Nome em branco ou igual: é a mesma pessoa. Nome diferente: quem decide é você.
    if (!d!.nome.trim() || mesmoDono({ nome }, { nome: d!.nome })) usar(m); else setAchado(m);
  }

  function salvar() {
    if (!edicao || !d) return;
    if (!d.nome.trim()) { toast.error('Informe o nome do proprietário.'); return; }
    const n = normalizarDocumento(d.cpf).length;
    if (n && n !== 11 && n !== 14) { toast.error('Confira o CPF: está faltando número.'); return; }
    if (principal.nome.trim() && mesmoDono(d, principal)) { toast.error('Essa pessoa já é o cliente, que conta como 1º proprietário.'); return; }
    if (lista.some(x => x.key !== edicao.key && mesmoDono(x.dados, d))) { toast.error('Essa pessoa já está na lista.'); return; }
    onSalvar({ ...edicao, dados: { ...d, nome: d.nome.trim(), conjugeNome: precisaQualificarConjuge(d.estadoCivil) ? d.conjugeNome : undefined } });
    setEdicao(null);
  }

  return (
    <div className="flex flex-col gap-3">
      {!somenteAdicionar && lista.filter(x => x.key !== edicao?.key).map(x => {
        const falta = [!x.dados.cpf && 'CPF', !x.dados.rg && 'RG', !x.dados.estadoCivil && 'estado civil', !x.dados.profissao && 'profissão'].filter(Boolean);
        return (
          <div key={x.key} className="flex items-center justify-between gap-2 border border-border rounded-[10px] pl-3.5 pr-1.5 py-2">
            <div className="min-w-0">
              <div className="text-[15px] font-semibold break-words">{x.dados.nome}</div>
              <div className="text-[13px] text-muted-foreground">{['Dono do imóvel', x.dados.cpf, falta.length > 0 && `falta ${falta.join(', ')}`].filter(Boolean).join(' · ')}</div>
            </div>
            <div className="flex flex-none">
              <button type="button" aria-label={`Editar ${x.dados.nome}`} onClick={() => abrir(x)} className="w-10 h-10 grid place-items-center rounded-lg text-muted-foreground hover:text-foreground"><Pencil className="w-4 h-4" /></button>
              <button type="button" aria-label={`Remover ${x.dados.nome}`} onClick={() => onRemover(x.key)} className="w-10 h-10 grid place-items-center rounded-lg text-muted-foreground hover:text-destructive"><Trash2 className="w-4 h-4" /></button>
            </div>
          </div>
        );
      })}

      {!edicao || !d ? (semBotao ? null :
        <div><Botao pequeno onClick={() => abrir()}><Plus className="w-4 h-4" /> Proprietário</Botao></div>
      ) : (
        <div role="group" aria-label="Dados do proprietário" className="border border-input-border rounded-[10px] p-4 flex flex-col gap-3">
          {doCadastro && <p className="text-[13px] text-muted-foreground">Já é cliente cadastrado. Os dados vêm da ficha dele; para mudar, edite por lá.</p>}
          <fieldset disabled={doCadastro} className="flex flex-col gap-3 min-w-0 disabled:opacity-70">
            <Campo rotulo="Nome completo" obrigatorio><input autoFocus className={CAMPO} value={d.nome} onChange={e => mudar({ nome: e.target.value })} /></Campo>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-3">
              <Campo rotulo="CPF ou CNPJ"><input className={CAMPO} inputMode="numeric" value={d.cpf} onChange={e => { const cpf = mascara(e.target.value); setEdicao(x => x && { ...x, cadastro: undefined, dados: { ...x.dados, cpf } }); }} onBlur={procurar} placeholder="000.000.000-00" /></Campo>
              <Campo rotulo="RG"><input className={CAMPO} value={d.rg || ''} onChange={e => mudar({ rg: e.target.value })} /></Campo>
            </div>
            {achado && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-tone-blue-bg px-3.5 py-2.5 text-[14px]">
                <span>Esse CPF já está cadastrado como <strong>{dadosDoCadastro(achado).nome}</strong>.</span>
                <Botao pequeno onClick={() => usar(achado)}>Usar esse cadastro</Botao>
              </div>
            )}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-3">
              <Campo rotulo="Nacionalidade"><input className={CAMPO} value={d.nacionalidade || ''} onChange={e => mudar({ nacionalidade: e.target.value })} placeholder="brasileiro(a)" /></Campo>
              <Campo rotulo="Profissão"><input className={CAMPO} value={d.profissao || ''} onChange={e => mudar({ profissao: e.target.value })} /></Campo>
              <Campo rotulo="Estado civil">
                <select className={CAMPO} value={d.estadoCivil || ''} onChange={e => mudar({ estadoCivil: (e.target.value || undefined) as EstadoCivil | undefined })}>
                  <option value="">Não informado</option>
                  {ESTADOS_CIVIS.map(x => <option key={x} value={x}>{x}</option>)}
                </select>
              </Campo>
              {precisaQualificarConjuge(d.estadoCivil) && <Campo rotulo="Nome do cônjuge"><input className={CAMPO} value={d.conjugeNome || ''} onChange={e => mudar({ conjugeNome: e.target.value })} /></Campo>}
            </div>
            <Campo rotulo="Endereço"><input className={CAMPO} value={d.endereco || ''} onChange={e => mudar({ endereco: e.target.value })} placeholder="Rua, número, bairro, cidade" /></Campo>
            {enderecoPrincipal && d.endereco !== enderecoPrincipal && <div><Botao pequeno onClick={() => mudar({ endereco: enderecoPrincipal })}>Usar o endereço do cliente</Botao></div>}
          </fieldset>
          <div className="flex justify-end gap-2">
            <Botao pequeno onClick={() => setEdicao(null)}>Cancelar</Botao>
            <Botao pequeno variante="primario" onClick={salvar}>{lista.some(x => x.key === edicao.key) ? 'Salvar proprietário' : 'Adicionar proprietário'}</Botao>
          </div>
        </div>
      )}
    </div>
  );
}
