import { useState, useEffect } from 'react';
import { CampoDinheiro } from '@/components/hbs/CampoDinheiro';
import { useRef } from 'react';
import { Moon, Download, Upload, Trash2, Plus, CloudUpload, ImagePlus, Palette, ExternalLink } from 'lucide-react';
import { useShell } from '@/hooks/use-shell';
import { useSearchParams } from 'react-router-dom';
import { pendenciasDeConfiguracao } from '@/lib/configuracaoPendente';
import { useAuth } from '@/hooks/useAuth';
import { nomeDoPapel } from '@/lib/permissoes';
import { listarEquipe, definirPapel, definirAprovador, verConvite, gerarConvite, convidarPorEmail, listarConvites, cancelarConvite, type ConvitePendente } from '@/lib/auth';
import { excluirComDesfazer } from '@/lib/lixeira';
import { enviarLogoEmpresa, getCompanyConfig, saveCompanyConfig, getPrecificacaoConfig, savePrecificacaoConfig, exportBackup, importBackup, clearAllTransactions } from '@/lib/storage';
import { importarDadosLocaisParaSupabase } from '@/lib/localImport';
import type { CompanyConfig } from '@/lib/types';
import { empresaContratada } from '@/lib/comercial/contratoDoc';
import { calcularCustoOperacionalTotal, calcularHorasProdutivas, calcularCustoHora, formatBRL } from '@/lib/comercial/precificacao';
import { CustoItem } from '@/lib/comercial/precificacao';
import { CAMPO } from '@/components/hbs/SideDrawer';
import { Textarea } from '@/components/ui/textarea';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { StatusChip } from '@/components/ui/StatusChip';
import { ServicosEditor } from '@/components/configuracoes/ServicosEditor';
import { ModelosEditor } from '@/components/configuracoes/ModelosEditor';
import { SecaoPlano } from '@/components/plano/SecaoPlano';
import { CategoriasEditor } from '@/components/configuracoes/CategoriasEditor';
import { FormasPagamentoEditor } from '@/components/configuracoes/FormasPagamentoEditor';
import { cn } from '@/lib/utils';
import { FAIXA_CABECALHO, ROTULO_CABECALHO, TITULO_CABECALHO } from '@/components/hbs/PageHeader';

type Secao = 'empresa' | 'responsavel' | 'servicos' | 'modelos' | 'categorias' | 'pagamento' | 'plano' | 'precificacao' | 'equipe' | 'dados' | 'aparencia';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="text-[14px] font-semibold text-foreground">{label}</div>
      {children}
    </div>
  );
}

function CustoList({ titulo, campo, itens, onAdd, onUpdate, onRemove }: {
  titulo: string;
  campo: 'custosDiretos' | 'custosIndiretos';
  itens: CustoItem[];
  onAdd: (campo: 'custosDiretos' | 'custosIndiretos') => void;
  onUpdate: (campo: 'custosDiretos' | 'custosIndiretos', id: string, patch: Partial<CustoItem>) => void;
  onRemove: (campo: 'custosDiretos' | 'custosIndiretos', id: string) => void;
}) {
  return (
    <div className="mb-3.5">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[14px] font-semibold text-foreground">{titulo}</span>
        <button onClick={() => onAdd(campo)} className="h-6 px-2 rounded-md border-2 text-[12px] font-medium hover:border-hover transition-colors flex items-center gap-1">
          <Plus className="w-3 h-3" /> Item
        </button>
      </div>
      {itens.length === 0 ? (
        <div className="text-xs text-muted-foreground py-1">Nenhum item.</div>
      ) : (
        <div className="space-y-1.5">
          {itens.map(item => (
            <div key={item.id} className="flex items-center gap-2">
              <input value={item.descricao} onChange={e => onUpdate(campo, item.id, { descricao: e.target.value })} placeholder="Descrição" className={cn(CAMPO, 'flex-1')} />
              <CampoDinheiro value={item.valor || ''} onChange={v => onUpdate(campo, item.id, { valor: parseFloat(v) || 0 })} nativo className={cn(CAMPO, 'w-36 font-mono-hbs')} />
              <button onClick={() => onRemove(campo, item.id)} className="w-10 h-10 flex-none grid place-items-center rounded-[10px] border border-input-border text-destructive hover:border-destructive transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ConfiguracoesPage() {
  const shell = useShell();
  const { profile } = useAuth();
  // ?secao=servicos abre direto na seção (atalhos de outras telas).
  const [params] = useSearchParams();
  const [secao, setSecao] = useState<Secao>(() => (params.get('secao') as Secao | null) ?? 'empresa');
  useEffect(() => { const s = params.get('secao') as Secao | null; if (s) setSecao(s); }, [params]);
  const [equipe, setEquipe] = useState<{ id: string; nome: string | null; role: string; pode_aprovar_documentos: boolean }[]>([]);
  const [convite, setConvite] = useState('');
  const [pendentes, setPendentes] = useState<ConvitePendente[]>([]);
  const [novoEmail, setNovoEmail] = useState('');
  const [novoPapel, setNovoPapel] = useState<'membro' | 'admin'>('membro');
  const [enviandoConvite, setEnviandoConvite] = useState(false);
  const souAdmin = profile?.role === 'admin';

  useEffect(() => {
    if (secao !== 'equipe') return;
    listarEquipe().then(setEquipe).catch(() => setEquipe([]));
    if (souAdmin) {
      verConvite().then(setConvite).catch(() => setConvite(''));
      listarConvites().then(setPendentes);
    }
  }, [secao, souAdmin]);

  async function enviarConviteEmail() {
    const email = novoEmail.trim();
    if (!email) return;
    setEnviandoConvite(true);
    try {
      await convidarPorEmail(email, novoPapel, false);
      setNovoEmail('');
      setPendentes(await listarConvites());
      toast.success(`Convite enviado para ${email}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível enviar o convite.');
    } finally {
      setEnviandoConvite(false);
    }
  }

  async function cancelarConvitePendente(id: string) {
    try {
      await cancelarConvite(id);
      setPendentes(await listarConvites());
      toast.success('Convite cancelado.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível cancelar.');
    }
  }

  async function trocarPapel(id: string, papel: 'admin' | 'membro') {
    try {
      await definirPapel(id, papel);
      setEquipe(await listarEquipe());
      toast.success('Papel atualizado.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível mudar o papel.');
    }
  }

  async function trocarAprovador(id: string, pode: boolean) {
    try {
      await definirAprovador(id, pode);
      setEquipe(await listarEquipe());
      toast.success(pode ? 'Agora aprova documentos.' : 'Não aprova mais documentos.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível mudar.');
    }
  }

  async function novoConvite() {
    try {
      setConvite(await gerarConvite());
      toast.success('Novo código gerado. O anterior não vale mais.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível gerar o código.');
    }
  }
  const fileRef = useRef<HTMLInputElement>(null);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const [config, setConfig] = useState(() => getCompanyConfig());
  const [preco, setPreco] = useState(() => getPrecificacaoConfig());
  const [showImportacaoUnica, setShowImportacaoUnica] = useState(false);
  const [importando, setImportando] = useState(false);
  const [confirmarImportacaoUnica, setConfirmarImportacaoUnica] = useState(false);
  const [confirmarLimparLancamentos, setConfirmarLimparLancamentos] = useState(false);
  const [backupPendente, setBackupPendente] = useState<string | null>(null);
  const [palavraLimpar, setPalavraLimpar] = useState('');
  const [palavraRestaurar, setPalavraRestaurar] = useState('');

  const [enviandoLogo, setEnviandoLogo] = useState(false);

  async function handleLogo(file?: File) {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/svg+xml'].includes(file.type)) { toast.error('Escolha uma imagem PNG, JPG ou SVG.'); return; }
    if (file.size > 2 * 1024 * 1024) { toast.error('A logo deve ter no máximo 2 MB.'); return; }
    setEnviandoLogo(true);
    try {
      salvarConfig({ logoUrl: await enviarLogoEmpresa(file) });
      toast.success('Logo atualizada. Ela já vale para os documentos.');
    } catch (err) {
      console.error('[logo] falha ao enviar:', err);
      toast.error('Não foi possível enviar a logo. Tente de novo.');
    } finally {
      setEnviandoLogo(false);
    }
  }

  useEffect(() => {
    const temDadoLocal = !!localStorage.getItem('hbs_clients') || !!localStorage.getItem('hbs_transactions');
    console.log('[importação única] dado local encontrado?', temDadoLocal);
    setShowImportacaoUnica(temDadoLocal);
    // remoteIsEmpty() só decide o texto do botão (import inicial vs. reimportar) — nunca esconde a
    // opção, porque o upsert por id é seguro de rodar de novo (completa o que faltou, não duplica).
  }, []);

  function handleImportacaoUnica() {
    setConfirmarImportacaoUnica(true);
  }

  async function confirmarImportacaoUnicaAgora() {
    setConfirmarImportacaoUnica(false);
    setImportando(true);
    try {
      const resumo = await importarDadosLocaisParaSupabase();
      if (resumo.falhas.length > 0) {
        toast.error(`Importado com falhas em: ${resumo.falhas.join('; ')}`);
      } else {
        toast.success(`Importado: ${resumo.clientes} clientes, ${resumo.lancamentos} movimentações, ${resumo.processos} trabalhos.`);
      }
      window.location.reload();
    } catch (err) {
      console.error('[importação única] falha ao importar:', err);
      const msg = err instanceof Error ? err.message : 'Não foi possível importar. Tente novamente.';
      toast.error(msg);
    } finally {
      setImportando(false);
    }
  }

  function toggleDark(checked: boolean) {
    setDark(checked);
    if (checked) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }

  function salvarConfig(patch: Partial<typeof config>) {
    const updated = { ...config, ...patch };
    setConfig(updated);
    saveCompanyConfig(updated);
  }

  function salvarPreco(patch: Partial<typeof preco>) {
    const updated = { ...preco, ...patch };
    setPreco(updated);
    savePrecificacaoConfig(updated);
  }

  function addCusto(campo: 'custosDiretos' | 'custosIndiretos') {
    const novo: CustoItem = { id: crypto.randomUUID(), descricao: '', valor: 0, tipo: campo === 'custosDiretos' ? 'variavel' : 'fixo' };
    salvarPreco({ [campo]: [...preco[campo], novo] } as Partial<typeof preco>);
  }

  function updateCusto(campo: 'custosDiretos' | 'custosIndiretos', id: string, patch: Partial<CustoItem>) {
    salvarPreco({ [campo]: preco[campo].map(c => (c.id === id ? { ...c, ...patch } : c)) } as Partial<typeof preco>);
  }

  function removeCusto(campo: 'custosDiretos' | 'custosIndiretos', id: string) {
    salvarPreco({ [campo]: preco[campo].filter(c => c.id !== id) } as Partial<typeof preco>);
  }

  const horasProdutivas = calcularHorasProdutivas(preco.horasDisponiveis, preco.horasNaoFaturaveis);
  const custoOperacional = calcularCustoOperacionalTotal(preco.custosDiretos, preco.custosIndiretos);
  const custoHora = calcularCustoHora(custoOperacional, horasProdutivas);

  function handleExport() {
    try {
      const data = exportBackup();
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dados_${(config.nomeFantasia || config.razaoSocial || 'empresa').normalize('NFD').replace(/[^A-Za-z0-9]+/g, '_').toLowerCase()}_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Backup exportado com sucesso.');
    } catch {
      toast.error('Erro ao exportar backup.');
    }
  }

  function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setBackupPendente(reader.result as string);
    };
    reader.readAsText(file);
    if (fileRef.current) fileRef.current.value = '';
  }

  async function confirmarImportarBackup() {
    if (!backupPendente) return;
    try {
      await importBackup(backupPendente);
      toast.success('Backup importado com sucesso.');
      // Recarrega a página em vez de só atualizar o cache local: o backup pode não conter
      // trabalhos/lançamentos que já existiam no Supabase, e um simples refresh do cache local
      // (sem novo fetch) faria eles sumirem da tela até a próxima navegação.
      window.location.reload();
    } catch (err) {
      console.error('[importar backup] falha:', err);
      toast.error('Ficheiro inválido. Verifique o formato JSON.');
    } finally {
      setBackupPendente(null);
      setPalavraRestaurar('');
    }
  }

  function handleClear() {
    setConfirmarLimparLancamentos(true);
  }

  function confirmarLimparLancamentosAgora() {
    excluirComDesfazer('Financeiro inteiro', 'Todas as movimentações', l => clearAllTransactions(l), 'Todo o financeiro foi apagado.');
    setConfirmarLimparLancamentos(false);
    setPalavraLimpar('');
    shell.refresh();
  }

  const SECOES: { id: Secao; titulo: string; sub: string; grupo: string }[] = [
    { id: 'empresa', titulo: 'Empresa', sub: 'Dados usados nos documentos', grupo: 'Sua empresa' },
    { id: 'responsavel', titulo: 'Responsável técnico', sub: 'Quem assina e o contrato', grupo: 'Sua empresa' },
    { id: 'servicos', titulo: 'Serviços', sub: 'Etapas, checklist e documentos', grupo: 'Como você trabalha' },
    { id: 'modelos', titulo: 'Modelos de documento', sub: 'Textos dos documentos', grupo: 'Como você trabalha' },
    { id: 'pagamento', titulo: 'Formas de pagamento', sub: 'Da proposta e do contrato', grupo: 'Como você trabalha' },
    { id: 'categorias', titulo: 'Categorias', sub: 'Do financeiro: entradas e saídas', grupo: 'Como você trabalha' },
    { id: 'precificacao', titulo: 'Precificação', sub: 'Custos, horas e taxas', grupo: 'Como você trabalha' },
    { id: 'equipe', titulo: 'Equipe e acesso', sub: 'Seu perfil de acesso', grupo: 'Conta' },
    { id: 'plano', titulo: 'Plano', sub: 'Assinatura e pagamento', grupo: 'Conta' },
    { id: 'dados', titulo: 'Dados e backup', sub: 'Exportar, restaurar, limpar', grupo: 'Conta' },
    { id: 'aparencia', titulo: 'Aparência', sub: 'Modo escuro', grupo: 'Conta' },
  ];
  const atual = SECOES.find(x => x.id === secao) ?? SECOES[0];
  const faltam = pendenciasDeConfiguracao(config);
  const cartao = 'bg-card border border-border rounded-[14px] overflow-hidden';
  const cabecalho = (titulo: string, sub: string) => (
    <div className="flex flex-col gap-[3px] px-[22px] pt-[18px] pb-4 border-b border-divider">
      <h2 className="text-[17px] font-bold">{titulo}</h2>
      <span className="text-[13px] text-muted-foreground">{sub}</span>
    </div>
  );

  return (
    <div className="max-w-[1160px] mx-auto flex flex-col gap-[22px] pb-14 animate-hbs-in">
      <header className={cn(FAIXA_CABECALHO, 'flex flex-wrap items-end justify-between gap-4')}>
        <div className="flex flex-col gap-1.5">
          <span className={ROTULO_CABECALHO}>Configurações / {atual.titulo}</span>
          <h1 className={TITULO_CABECALHO}>{atual.titulo}</h1>
          <p className="text-[15px] text-muted-foreground">O que você muda aqui vale para os novos documentos, propostas e cobranças.</p>
        </div>
        <span className="text-[13px] text-muted-foreground">Salvo automaticamente</span>
      </header>

      {faltam.length > 0 && (
        <section className="rounded-[14px] border border-warning-border bg-warn-bg px-[22px] py-4 flex flex-col gap-2.5">
          <span className="text-[14px] font-semibold">Falta configurar · {faltam.length}</span>
          <div className="flex flex-wrap gap-2">
            {faltam.map(f => (
              <button key={f.texto} onClick={() => setSecao(f.secao)} title={f.porque} className="min-h-8 px-3 rounded-full bg-white border border-warning-border text-[13px] font-medium text-left">
                {f.texto} <span className="text-muted-foreground font-normal">· {f.porque}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-wrap gap-6 items-start">
        <nav aria-label="Seções das configurações" className="flex-[0_1_250px] min-w-[200px] flex flex-col gap-0.5">
          {SECOES.map((x, i) => (
            <div key={x.id} className="contents">
            {(i === 0 || SECOES[i - 1].grupo !== x.grupo) && <span className={'px-3.5 text-[12.5px] font-semibold uppercase tracking-[.08em] text-muted-foreground ' + (i === 0 ? 'pb-1' : 'pt-4 pb-1')}>{x.grupo}</span>}
            <button onClick={() => setSecao(x.id)} aria-current={secao === x.id ? 'page' : undefined}
              className={'flex flex-col items-start gap-0.5 px-3.5 py-2.5 rounded-[10px] text-left transition-colors ' + (secao === x.id ? 'bg-card border border-border shadow-sm' : 'border border-transparent hover:bg-white/70')}>
              <span className="font-semibold text-[15px]">{x.titulo}</span>
              <span className="text-[12px] text-muted-foreground">{x.sub}</span>
            </button>
            </div>
          ))}
        </nav>

        <div className="flex-[1_1_560px] min-w-0 flex flex-col gap-5">
          {secao === 'empresa' && (
            <>
              <section className={cartao}>
                {cabecalho('Dados da empresa', 'Usados em contratos, propostas e no cabeçalho dos documentos.')}
                <div className="grid gap-4 p-[22px]" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
                  <Field label="Nome fantasia"><input value={config.nomeFantasia || ''} onChange={e => salvarConfig({ nomeFantasia: e.target.value })} placeholder="Ex.: Silva Engenharia" className={CAMPO} /></Field>
                  <Field label="Razão social"><input value={config.razaoSocial || ''} onChange={e => salvarConfig({ razaoSocial: e.target.value })} placeholder="Ex.: Silva Engenharia Ltda" className={CAMPO} /></Field>
                  <Field label="CNPJ"><input value={config.cnpj || ''} onChange={e => salvarConfig({ cnpj: e.target.value })} placeholder="00.000.000/0001-00" className={CAMPO} /></Field>
                  <Field label="Inscrição municipal"><input value={config.inscricaoMunicipal || ''} onChange={e => salvarConfig({ inscricaoMunicipal: e.target.value })} placeholder="Opcional" className={CAMPO} /></Field>
                  <Field label="Telefone"><input value={config.telefone || ''} onChange={e => salvarConfig({ telefone: e.target.value })} placeholder="(73) 9 9118-9164" className={CAMPO} /></Field>
                  <Field label="E-mail"><input value={config.email || ''} onChange={e => salvarConfig({ email: e.target.value })} placeholder="contato@hbs.eng.br" className={CAMPO} /></Field>
                  <div className="col-span-full"><Field label="Endereço"><input value={config.endereco || ''} onChange={e => salvarConfig({ endereco: e.target.value })} placeholder="Rua, número, bairro, cidade - UF" className={CAMPO} /></Field></div>
                  <Field label="Cidade dos documentos"><input value={config.cidade || ''} onChange={e => salvarConfig({ cidade: e.target.value })} placeholder="Cidade que aparece em procurações e declarações" className={CAMPO} /></Field>
                  <Field label="Chave Pix"><input value={config.chavePix || ''} onChange={e => salvarConfig({ chavePix: e.target.value })} placeholder="CNPJ, e-mail, telefone ou chave aleatória" className={CAMPO} /></Field>
                  <Field label="Site"><input value={config.site || ''} onChange={e => salvarConfig({ site: e.target.value })} placeholder="www.suaempresa.com.br" className={CAMPO} /></Field>
                  <Field label="Instagram"><input value={config.instagram || ''} onChange={e => salvarConfig({ instagram: e.target.value })} placeholder="@suaempresa" className={CAMPO} /></Field>
                  <Field label="Validade padrão de proposta (dias)"><input type="number" value={config.validadePropostaDias ?? ''} onChange={e => salvarConfig({ validadePropostaDias: parseInt(e.target.value) || undefined })} placeholder="15" className={CAMPO} /></Field>
                </div>
              </section>
              <section className={cartao}>
                {cabecalho('Identidade visual e papel timbrado', 'A logo e a cor serão usadas nos novos documentos da empresa.')}
                <div className="p-[22px] flex flex-col gap-5">
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="w-[180px] h-[92px] rounded-xl border border-dashed border-border bg-bg-header grid place-items-center overflow-hidden">
                      {config.logoUrl ? <img src={config.logoUrl} alt="Logo da empresa" className="max-w-[160px] max-h-[76px] object-contain" /> : <div className="flex flex-col items-center gap-1 text-muted-foreground"><ImagePlus className="w-5 h-5" /><span className="text-[12.5px]">Sem logo</span></div>}
                    </div>
                    <div className="flex flex-col gap-2">
                      <input id="company-logo" type="file" accept="image/png,image/jpeg,image/svg+xml" className="hidden" disabled={enviandoLogo} onChange={e => { handleLogo(e.target.files?.[0]); e.target.value = ''; }} />
                      <label htmlFor="company-logo" className="min-h-10 px-4 rounded-[10px] bg-action text-action-foreground text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer w-fit"><ImagePlus className="w-4 h-4" /> {enviandoLogo ? 'Enviando…' : 'Enviar logo'}</label>
                      {config.logoUrl && <button type="button" onClick={() => salvarConfig({ logoUrl: undefined })} className="text-left text-[12px] text-destructive hover:underline">Remover logo</button>}
                      <span className="text-[12.5px] text-muted-foreground">PNG, JPG ou SVG · até 2 MB</span>
                    </div>
                  </div>
                  <div className="grid gap-4" style={{ gridTemplateColumns: 'minmax(180px, 240px) 1fr' }}>
                    <Field label="Cor principal"><div className="flex items-center gap-2"><input type="color" value={config.corPrimaria || '#1F5EAE'} onChange={e => salvarConfig({ corPrimaria: e.target.value })} className="w-10 h-10 rounded-lg border border-border p-1 bg-white cursor-pointer" /><input value={config.corPrimaria || '#1F5EAE'} onChange={e => salvarConfig({ corPrimaria: e.target.value })} placeholder="#1F5EAE" className={CAMPO} /></div></Field>
                    <Field label="Texto do rodapé / identificação"><input value={config.numeracaoDocumentos || ''} onChange={e => salvarConfig({ numeracaoDocumentos: e.target.value })} placeholder="Ex.: Documento emitido por Silva Engenharia · CNPJ ..." className={CAMPO} /></Field>
                  </div>
                  <div className="rounded-xl border border-border bg-white p-5">
                    <div className="flex items-center gap-2 text-[14px] font-semibold text-foreground mb-3"><Palette className="w-3.5 h-3.5" /> Prévia do papel timbrado</div>
                    <div className="flex items-start gap-4 border-b-2 pb-3" style={{ borderColor: config.corPrimaria || '#1F5EAE' }}>
                      {config.logoUrl && <img src={config.logoUrl} alt="Logo" className="w-20 h-12 object-contain" />}
                      <div className="min-w-0"><div className="font-bold text-[14px]">{config.nomeFantasia || config.razaoSocial || 'Nome da empresa'}</div><div className="text-[12.5px] text-muted-foreground">{[config.cnpj && `CNPJ ${config.cnpj}`, config.telefone, config.email].filter(Boolean).join(' · ') || 'Configure os dados da empresa'}</div></div>
                    </div>
                    <div className="h-14 grid place-items-center text-[12.5px] text-muted-foreground">Conteúdo do documento técnico</div>
                  </div>
                </div>
              </section>
              <section className={cartao}>
                {cabecalho('Prévia do cabeçalho', 'Como a empresa aparece nos documentos.')}
                <div className="p-[22px]">
                  <div className="flex flex-col gap-1 px-5 py-4 rounded-[10px] border border-border bg-bg-header">
                    <span className="font-bold text-[16px]">{config.nomeFantasia || config.razaoSocial || 'Razão social não preenchida'}</span>
                    <span className="text-[13px] text-muted-foreground">{[config.cnpj && `CNPJ ${config.cnpj}`, config.endereco, config.telefone, config.email].filter(Boolean).join(' · ') || 'Preencha os dados acima.'}</span>
                  </div>
                </div>
              </section>
            </>
          )}

          {secao === 'responsavel' && (
            <section className={cartao}>
              {cabecalho('Responsável técnico', 'Quem assina os documentos técnicos e como o contrato apresenta a empresa.')}
              <div className="grid gap-4 p-[22px]" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
                <Field label="Nome completo"><input value={config.responsavelNome || ''} onChange={e => salvarConfig({ responsavelNome: e.target.value })} placeholder="Nome completo" className={CAMPO} /></Field>
                <Field label="Registro (CREA ou CAU)"><input value={config.responsavelCrea || ''} onChange={e => salvarConfig({ responsavelCrea: e.target.value })} placeholder="CREA-BA 000000" className={CAMPO} /></Field>
                <Field label="Título profissional"><input value={config.responsavelTitulo || ''} onChange={e => salvarConfig({ responsavelTitulo: e.target.value })} placeholder="Engenheiro Civil" className={CAMPO} /></Field>
                <div className="col-span-full">
                  <Field label="Quem é o contratado no contrato">
                    <select value={config.contratado || (empresaContratada(config) ? 'empresa' : 'profissional')} onChange={e => salvarConfig({ contratado: e.target.value as CompanyConfig['contratado'] })} className="w-full max-w-[520px] h-10 px-3 rounded-lg border border-input-border bg-card text-[14px]">
                      <option value="empresa">A empresa, representada pelo responsável</option>
                      <option value="profissional">O profissional, como pessoa física</option>
                    </select>
                    {config.contratado === 'empresa' && !empresaContratada(config) && <p className="text-[13px] text-destructive mt-1.5">Preencha a razão social e o CNPJ nos dados da empresa. Sem eles, o contrato sai em nome do profissional.</p>}
                  </Field>
                </div>
                <div className="col-span-full">
                  <Field label="Qualificação do responsável (abertura do contrato)">
                    <Textarea
                      value={config.contratadoQualificacao || ''}
                      onChange={e => salvarConfig({ contratadoQualificacao: e.target.value })}
                      placeholder="Nome completo, nacionalidade, estado civil, profissão, registro no CREA, CPF, RG, endereço, telefone e e-mail, como deve abrir o contrato."
                      className="min-h-[96px]"
                    />
                    <p className="text-[13px] text-muted-foreground mt-1.5">No contrato, aparece depois de "representada por" (empresa) ou "e do outro lado" (pessoa física). Também é usada na procuração. Fica guardado no banco, nunca no código do site.</p>
                  </Field>
                </div>
              </div>
            </section>
          )}

          {secao === 'precificacao' && (
            <section className={cartao}>
              {cabecalho('Precificação', 'Custos operacionais, horas produtivas e taxas de protocolo usados no cálculo de toda proposta.')}
              <div className="p-[22px]">
                <div className="grid gap-3 mb-3.5" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
                  <Field label="Horas disponíveis / mês"><input type="number" value={preco.horasDisponiveis} onChange={e => salvarPreco({ horasDisponiveis: parseFloat(e.target.value) || 0 })} className={CAMPO} /></Field>
                  <Field label="Horas não faturáveis / mês"><input type="number" value={preco.horasNaoFaturaveis} onChange={e => salvarPreco({ horasNaoFaturaveis: parseFloat(e.target.value) || 0 })} className={CAMPO} /></Field>
                  <Field label="ART / RRT (R$)"><CampoDinheiro value={preco.custosProtocolo.art} onChange={v => salvarPreco({ custosProtocolo: { ...preco.custosProtocolo, art: parseFloat(v) || 0 } })} /></Field>
                  <Field label="Assinatura técnica (R$)"><CampoDinheiro value={preco.custosProtocolo.assinatura} onChange={v => salvarPreco({ custosProtocolo: { ...preco.custosProtocolo, assinatura: parseFloat(v) || 0 } })} /></Field>
                </div>
        
                <div className="grid gap-3 mb-3.5" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}>
                  <Field label="Lucro padrão (%)"><input type="number" value={preco.lucroPercentPadrao} onChange={e => salvarPreco({ lucroPercentPadrao: parseFloat(e.target.value) || 0 })} className={CAMPO} /></Field>
                  <Field label="Impostos padrão (%)"><input type="number" value={preco.impostosPercentPadrao} onChange={e => salvarPreco({ impostosPercentPadrao: parseFloat(e.target.value) || 0 })} className={CAMPO} /></Field>
                  <Field label="Comissão padrão (%)"><input type="number" value={preco.comissaoPercentPadrao} onChange={e => salvarPreco({ comissaoPercentPadrao: parseFloat(e.target.value) || 0 })} className={CAMPO} /></Field>
                </div>
        
                <CustoList titulo="Custos diretos (variáveis por trabalho)" campo="custosDiretos" itens={preco.custosDiretos} onAdd={addCusto} onUpdate={updateCusto} onRemove={removeCusto} />
                <CustoList titulo="Custos indiretos (fixos mensais)" campo="custosIndiretos" itens={preco.custosIndiretos} onAdd={addCusto} onUpdate={updateCusto} onRemove={removeCusto} />
        
                <div className="bg-surface-2 rounded-lg px-3.5 py-3 mt-3.5 flex items-center justify-between">
                  <span className="text-[12.5px] text-mute-2">Custo/hora resultante ({formatBRL(custoOperacional)} ÷ {horasProdutivas}h produtivas)</span>
                  <span className="font-mono-hbs text-[15px] font-semibold">{formatBRL(custoHora)}</span>
                </div>
        
              </div>
            </section>
          )}

          {secao === 'servicos' && (
            <section className={cartao}>
              {cabecalho('Serviços', 'Cada serviço define as etapas, o checklist e os documentos sugeridos dos trabalhos. Mudanças valem na hora para todos os trabalhos daquele serviço; nada do que já foi marcado se perde.')}
              <ServicosEditor podeEditar={souAdmin} />
            </section>
          )}

          {secao === 'categorias' && (
            <section className={cartao}>
              {cabecalho('Categorias do financeiro', 'Com que nome cada receita e despesa aparece nos relatórios. Nas cobranças, a categoria vem do serviço do trabalho; e dá sempre para escrever outra na hora.')}
              <CategoriasEditor podeEditar={souAdmin} />
            </section>
          )}

          {secao === 'pagamento' && (
            <section className={cartao}>
              {cabecalho('Formas de pagamento', 'As opções que aparecem na proposta e no contrato. A padrão já vem preenchida; em cada proposta dá para trocar ou ajustar.')}
              <FormasPagamentoEditor podeEditar={souAdmin} />
            </section>
          )}

          {secao === 'modelos' && (
            <section className={cartao}>
              {cabecalho('Modelos de documento', 'Reescreva os textos dos documentos com o jeito da sua empresa. Vale para os próximos documentos; os já aprovados ficam como foram aprovados.')}
              <ModelosEditor podeEditar={souAdmin} />
            </section>
          )}

          {secao === 'plano' && (
            <section className={cartao}>
              {cabecalho('Plano', 'Situação da assinatura e como pagar.')}
              <SecaoPlano />
            </section>
          )}

          {secao === 'equipe' && (
            <section className={cartao}>
              {cabecalho('Equipe e acesso', 'O perfil atual controla o que cada pessoa pode administrar no portal.')}
              <div className="flex flex-wrap items-center gap-2 p-[22px]">
                <StatusChip tone="blue">{nomeDoPapel(profile?.role)}</StatusChip>
                <StatusChip tone="green">Operação liberada</StatusChip>
                {profile?.role !== 'admin' && <StatusChip tone="gray">Configurações restritas</StatusChip>}
              </div>
              {equipe.length > 0 && (
                <div>
                  {equipe.map(m => (
                    <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-[22px] py-[13px] border-t border-divider">
                      <span className="font-semibold text-[15px]">{m.nome || 'Sem nome'}{m.id === profile?.id && <span className="font-normal text-muted-foreground"> · você</span>}</span>
                      <span className="flex items-center gap-2">
                        <StatusChip tone={m.role === 'admin' ? 'blue' : 'gray'}>{nomeDoPapel(m.role)}</StatusChip>
                        {m.pode_aprovar_documentos && <StatusChip tone="green">Aprova documentos</StatusChip>}
                        {souAdmin && (
                          <button onClick={() => trocarAprovador(m.id, !m.pode_aprovar_documentos)} className="min-h-8 px-3 rounded-lg border border-border text-[13px] font-medium">
                            {m.pode_aprovar_documentos ? 'Tirar aprovação' : 'Pode aprovar'}
                          </button>
                        )}
                        {souAdmin && m.id !== profile?.id && (
                          <button onClick={() => trocarPapel(m.id, m.role === 'admin' ? 'membro' : 'admin')} className="min-h-8 px-3 rounded-lg border border-border text-[13px] font-medium">
                            {m.role === 'admin' ? 'Tornar membro' : 'Tornar administrador'}
                          </button>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {souAdmin && (
                <div className="flex flex-col gap-3 px-[22px] py-4 border-t border-divider">
                  <span className="flex flex-col gap-0.5">
                    <span className="text-[13px] font-semibold text-neutral">Convidar por e-mail</span>
                    <span className="text-[13px] text-muted-foreground">A pessoa recebe um link para criar a senha e já entra na sua empresa.</span>
                  </span>
                  <form onSubmit={e => { e.preventDefault(); enviarConviteEmail(); }} className="flex flex-wrap gap-2">
                    <input type="email" required value={novoEmail} onChange={e => setNovoEmail(e.target.value)} placeholder="email@exemplo.com.br" className="flex-1 min-w-[200px] min-h-10 px-3 rounded-lg border border-border text-[14px] bg-background" />
                    <select value={novoPapel} onChange={e => setNovoPapel(e.target.value as 'membro' | 'admin')} className="min-h-10 px-3 rounded-lg border border-border text-[14px] bg-background">
                      <option value="membro">Membro</option>
                      <option value="admin">Administrador</option>
                    </select>
                    <button type="submit" disabled={enviandoConvite} className="min-h-10 px-4 rounded-lg bg-primary text-primary-foreground text-[14px] font-medium disabled:opacity-60">{enviandoConvite ? 'Enviando…' : 'Enviar convite'}</button>
                  </form>
                  {pendentes.map(p => (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
                      <span>{p.email} <span className="text-muted-foreground">· {nomeDoPapel(p.papel)} · enviado em {new Date(p.criado_em).toLocaleDateString('pt-BR')}</span></span>
                      <button onClick={() => cancelarConvitePendente(p.id)} className="min-h-8 px-3 rounded-lg border border-border text-[13px] font-medium">Cancelar convite</button>
                    </div>
                  ))}
                </div>
              )}
              {souAdmin && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-[22px] py-4 border-t border-divider">
                  <span className="flex flex-col gap-0.5">
                    <span className="text-[13px] font-semibold text-neutral">Código de convite</span>
                    <span className="text-[13px] text-muted-foreground">Quem criar conta com este código entra como membro.</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <code className="px-3 py-1.5 rounded-lg bg-muted text-[15px] font-semibold tracking-wider">{convite || '—'}</code>
                    <button onClick={novoConvite} className="min-h-8 px-3 rounded-lg border border-border text-[13px] font-medium">Gerar novo</button>
                  </span>
                </div>
              )}
            </section>
          )}

          {secao === 'dados' && (
            <>
            {showImportacaoUnica && (
              <section className="bg-accent-soft border border-accent/30 rounded-xl p-[17px_18px] space-y-3">
                <div className="flex items-center gap-2">
                  <CloudUpload className="w-4 h-4 text-accent" />
                  <div className="text-[13.5px] font-semibold">Importar dados deste navegador para o Supabase</div>
                </div>
                <p className="text-[12.5px] text-muted-foreground">
                  Encontramos dados salvos localmente neste navegador que ainda não existem no Supabase. Importe uma vez aqui
                  (no computador com os dados reais) para que fiquem disponíveis em todos os dispositivos, inclusive no tablet.
                </p>
                <button onClick={handleImportacaoUnica} disabled={importando} className="min-h-10 px-4 bg-action text-action-foreground rounded-[10px] text-[14px] font-semibold disabled:opacity-60">
                  {importando ? 'Importando…' : 'Importar agora'}
                </button>
              </section>
            )}
      
      
              <section className={cartao}>
                {cabecalho('Segurança dos dados', 'Os dados ficam no Supabase, sincronizados entre todos os aparelhos. Faça backups regulares.')}
                {!souAdmin ? (
                  <p className="p-[22px] text-[13px] text-muted-foreground">Exportar, restaurar e limpar os dados da empresa é feito por um administrador. O arquivo exportado traz CPF, endereço e documentos de clientes e fica restrito a quem administra a conta.</p>
                ) : (
                <div className="p-[22px] flex flex-col gap-3.5">
                  <div className="grid gap-2.5" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
                    <button onClick={handleExport} className="h-[52px] px-3.5 border-2 rounded-lg text-left hover:border-hover transition-colors flex items-center gap-2.5">
                      <Download className="w-4 h-4 text-mute-2 flex-none" />
                      <div>
                        <div className="text-[12px] font-medium">Exportar todos os dados</div>
                        <div className="text-[12px] text-mute-2">Arquivo JSON com tudo da empresa (LGPD)</div>
                      </div>
                    </button>
                    <button onClick={() => fileRef.current?.click()} className="h-[52px] px-3.5 border-2 rounded-lg text-left hover:border-hover transition-colors flex items-center gap-2.5">
                      <Upload className="w-4 h-4 text-mute-2 flex-none" />
                      <div>
                        <div className="text-[12px] font-medium">Importar backup JSON</div>
                        <div className="text-[12px] text-mute-2">Restaurar dados a partir de arquivo</div>
                      </div>
                    </button>
                    <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={handleImport} />
                  </div>
          
                  <div className="bg-destructive-soft border border-destructive/30 rounded-lg p-[12px_14px] text-[12.5px] text-destructive">
                    Atenção: a importação substitui os dados atuais deste aparelho pelos dados do arquivo de backup.
                  </div>
          
                  <button onClick={handleClear} className="w-full h-[52px] px-3.5 border-2 border-destructive/30 rounded-lg text-left hover:bg-destructive-soft transition-colors flex items-center gap-2.5 text-destructive">
                    <Trash2 className="w-4 h-4 flex-none" />
                    <div>
                      <div className="text-[12px] font-medium">Apagar todo o financeiro</div>
                      <div className="text-[12px] opacity-70">Apagar transações, manter clientes</div>
                    </div>
                  </button>
          
                </div>
                )}
              </section>
              <section className={cartao}>
                {cabecalho('Informações', 'Armazenamento: Supabase, sincronizado entre aparelhos · Versão 1.1.0')}
              </section>
            </>
          )}

          {secao === 'aparencia' && (
            <section className={cartao}>
              {cabecalho('Aparência', 'Como o sistema aparece neste aparelho.')}
              <div className="flex items-center justify-between gap-3 p-[22px]">
                <span className="flex items-center gap-2 text-[15px] font-medium"><Moon className="w-4 h-4 text-muted-foreground" /> Modo escuro</span>
                <button role="switch" aria-checked={dark} aria-label="Modo escuro" onClick={() => toggleDark(!dark)} className={`w-11 h-6 rounded-full transition-colors relative ${dark ? 'bg-blue' : 'bg-input-border'}`}>
                  <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${dark ? 'translate-x-[20px]' : 'translate-x-0.5'}`} />
                </button>
              </div>
            </section>
          )}
        </div>
      </div>

      <AlertDialog open={confirmarImportacaoUnica} onOpenChange={setConfirmarImportacaoUnica}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Importar dados para o Supabase</AlertDialogTitle>
            <AlertDialogDescription>
              Importar os dados deste navegador (clientes, trabalhos, financeiro, etc.) para o Supabase? Pode rodar mais de uma vez com segurança — o que já foi importado não duplica.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarImportacaoUnicaAgora}>Importar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!backupPendente} onOpenChange={v => { if (!v) { setBackupPendente(null); setPalavraRestaurar(''); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Restaurar backup</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2.5">
                <p>Isso substitui TODOS os dados atuais deste aparelho (clientes, trabalhos, financeiro, tudo) pelos dados do arquivo de backup selecionado. Esta ação não pode ser desfeita.</p>
                <p>Para confirmar, digite <strong className="text-foreground font-medium">RESTAURAR</strong> abaixo:</p>
                <input value={palavraRestaurar} onChange={e => setPalavraRestaurar(e.target.value)} placeholder="RESTAURAR" autoFocus className={CAMPO} />
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={palavraRestaurar !== 'RESTAURAR'} onClick={confirmarImportarBackup} className="bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50 disabled:pointer-events-none">Restaurar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmarLimparLancamentos} onOpenChange={v => { setConfirmarLimparLancamentos(v); if (!v) setPalavraLimpar(''); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar todo o financeiro</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2.5">
                <p>Tem certeza que deseja apagar TODAS as cobranças, contas a pagar e repasses? Tudo fica 30 dias na lixeira, de onde dá para trazer de volta. Seus clientes serão mantidos.</p>
                <p>Para confirmar, digite <strong className="text-foreground font-medium">APAGAR</strong> abaixo:</p>
                <input value={palavraLimpar} onChange={e => setPalavraLimpar(e.target.value)} placeholder="APAGAR" autoFocus className={CAMPO} />
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={palavraLimpar !== 'APAGAR'} onClick={confirmarLimparLancamentosAgora} className="bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50 disabled:pointer-events-none">Apagar tudo</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
