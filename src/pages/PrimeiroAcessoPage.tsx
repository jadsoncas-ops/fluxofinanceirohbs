import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ImagePlus } from 'lucide-react';
import { toast } from 'sonner';
import { CAMPO as ENTRADA } from '@/components/hbs/SideDrawer';
import { cn } from '@/lib/utils';
import { getCompanyConfig, saveCompanyConfig, enviarLogoEmpresa } from '@/lib/storage';
import { concluirPrimeiroAcesso, convidarPorEmail, minhaEmpresa, renomearEmpresa } from '@/lib/auth';
import { TIPOS_SERVICO_PADRAO } from '@/lib/trabalhos/tiposServico';
import type { CompanyConfig } from '@/lib/types';
import { ADIAR_PRIMEIRO_ACESSO } from '@/lib/empresa';

/** Primeiro acesso de uma empresa nova (molde docs/design/PrimeiroAcesso.dc.html): 4 passos,
 *  tudo opcional e editável depois em Configurações. Só aparece para o administrador de uma
 *  empresa que ainda não concluiu; "Terminar depois" deixa para a próxima vez. */

const PALETA = [
  { nome: 'Azul', hex: '#1A56A6' },
  { nome: 'Verde-petróleo', hex: '#0F766E' },
  { nome: 'Terracota', hex: '#B4532A' },
  { nome: 'Índigo', hex: '#4338CA' },
  { nome: 'Grafite', hex: '#1F2937' },
];

const PASSOS = [
  { titulo: 'Empresa e marca', sub: 'Logo, dados e cor' },
  { titulo: 'Responsável técnico', sub: 'Quem assina os documentos' },
  { titulo: 'Serviços', sub: 'Etapas e modelos prontos' },
  { titulo: 'Cobrança e equipe', sub: 'Pix e convites' },
];

const CAMPO = 'flex flex-col gap-1.5 text-[14px] font-semibold text-foreground';

function Campo({ rotulo, children, className }: { rotulo: string; children: ReactNode; className?: string }) {
  return <label className={cn(CAMPO, className)}>{rotulo}{children}</label>;
}

export default function PrimeiroAcessoPage() {
  const navigate = useNavigate();
  const [passo, setPasso] = useState(1);
  const [cfg, setCfg] = useState<CompanyConfig>(() => ({ ...getCompanyConfig() }));
  const [enviandoLogo, setEnviandoLogo] = useState(false);
  const [convites, setConvites] = useState([{ email: '', papel: 'membro' as 'membro' | 'admin' }]);
  const [enviados, setEnviados] = useState(0);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    // O nome escolhido no cadastro fica em hbs_empresas; traz para o formulário se faltar.
    minhaEmpresa().then(e => { if (e && !getCompanyConfig().nomeFantasia) setCfg(c => ({ ...c, nomeFantasia: c.nomeFantasia || e.nome })); });
  }, []);

  const mudar = (parcial: Partial<CompanyConfig>) => setCfg(c => ({ ...c, ...parcial }));
  const cor = cfg.corPrimaria && /^#[0-9a-fA-F]{6}$/.test(cfg.corPrimaria) ? cfg.corPrimaria : PALETA[0].hex;
  const nomeEmpresa = cfg.nomeFantasia || cfg.razaoSocial || 'Sua empresa';

  function salvarDados() {
    saveCompanyConfig({ ...getCompanyConfig(), ...cfg });
    const nome = cfg.nomeFantasia?.trim();
    if (nome) renomearEmpresa(nome).catch(() => undefined);
  }

  async function enviarLogo(arquivo?: File) {
    if (!arquivo) return;
    if (!['image/png', 'image/jpeg', 'image/svg+xml'].includes(arquivo.type)) { toast.error('Escolha uma imagem PNG, JPG ou SVG.'); return; }
    if (arquivo.size > 2 * 1024 * 1024) { toast.error('A logo deve ter no máximo 2 MB.'); return; }
    setEnviandoLogo(true);
    try {
      mudar({ logoUrl: await enviarLogoEmpresa(arquivo) });
    } catch {
      toast.error('Não foi possível enviar a logo. Tente de novo.');
    } finally {
      setEnviandoLogo(false);
    }
  }

  async function enviarConvites(): Promise<boolean> {
    const validos = convites.filter(c => c.email.trim());
    let ok = 0;
    for (const c of validos) {
      try {
        await convidarPorEmail(c.email.trim(), c.papel, false);
        ok += 1;
      } catch (err) {
        toast.error(`${c.email.trim()}: ${err instanceof Error ? err.message : 'convite não enviado'}`);
        return false;
      }
    }
    setEnviados(n => n + ok);
    setConvites([{ email: '', papel: 'membro' }]);
    return true;
  }

  async function avancar() {
    if (passo <= 2 || passo === 4) salvarDados();
    if (passo === 4) {
      setSalvando(true);
      try {
        if (!(await enviarConvites())) return;
        await concluirPrimeiroAcesso();
        sessionStorage.removeItem(ADIAR_PRIMEIRO_ACESSO);
        setPasso(5);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Não foi possível concluir.');
      } finally {
        setSalvando(false);
      }
      return;
    }
    setPasso(p => p + 1);
  }

  function terminarDepois() {
    salvarDados();
    sessionStorage.setItem(ADIAR_PRIMEIRO_ACESSO, '1');
    navigate('/', { replace: true });
  }

  return (
    <div className="fixed inset-0 overflow-y-auto bg-muted text-foreground">
      <header className="flex items-center justify-between gap-3 px-6 md:px-10 py-4 bg-white border-b border-border">
        <span className="text-[15px] font-bold">Configurar sua empresa <span className="font-normal text-muted-foreground">· cerca de 5 minutos</span></span>
        {passo < 5 && <button onClick={terminarDepois} className="min-h-10 px-1 text-[14px] font-semibold text-blue hover:text-blue-hover">Terminar depois</button>}
      </header>

      {passo === 5 ? (
        <div className="max-w-[560px] mx-auto px-6 py-16 flex flex-col gap-6">
          <h1 className="text-[30px] font-extrabold -tracking-[.01em]">Tudo pronto, {nomeEmpresa}.</h1>
          <p className="text-[16px] text-muted-foreground">Sua marca já vale para os documentos e propostas. Dá para mudar tudo depois em Configurações.</p>
          <div className="flex flex-col gap-3">
            {[
              'Empresa, logo e cor da marca',
              cfg.responsavelNome ? `Responsável técnico: ${cfg.responsavelNome}` : 'Responsável técnico (preencha depois em Configurações)',
              `${TIPOS_SERVICO_PADRAO.length} tipos de serviço prontos`,
              enviados ? `${enviados} ${enviados === 1 ? 'convite enviado' : 'convites enviados'}` : 'Equipe: convide depois em Configurações › Equipe',
            ].map(t => (
              <div key={t} className="flex items-center gap-3 text-[15px]"><span className="w-6 h-6 rounded-full bg-ok text-white grid place-items-center"><Check className="w-3.5 h-3.5" strokeWidth={3} /></span>{t}</div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button onClick={() => navigate('/clientes', { replace: true })} className="min-h-11 px-[18px] rounded-[10px] bg-blue text-white font-semibold text-[15px]">Cadastrar meu primeiro cliente</button>
            <button onClick={() => navigate('/', { replace: true })} className="min-h-11 px-[18px] rounded-[10px] border border-input-border bg-white font-semibold text-[15px]">Ir para o Início</button>
          </div>
        </div>
      ) : (
        <div className="max-w-[1180px] mx-auto px-6 md:px-10 py-8 grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)_320px]">
          <nav className="flex flex-col gap-1">
            <span className="text-[12px] font-semibold text-muted-foreground mb-2">Passo {passo} de 4</span>
            {PASSOS.map((p, i) => {
              const n = i + 1;
              const feito = n < passo;
              return (
                <button key={p.titulo} onClick={() => setPasso(n)} className={cn('flex items-center gap-3 min-h-[60px] px-3 py-2.5 rounded-[10px] text-left', n === passo ? 'bg-white shadow-sm' : 'hover:bg-muted')}>
                  <span className={cn('w-7 h-7 flex-none rounded-full grid place-items-center text-[13px] font-bold', feito ? 'bg-ok text-white' : n === passo ? 'bg-blue text-white' : 'bg-border text-neutral')}>{feito ? '✓' : n}</span>
                  <span className="flex flex-col"><span className="text-[14px] font-semibold">{p.titulo}</span><span className="text-[12.5px] text-muted-foreground">{p.sub}</span></span>
                </button>
              );
            })}
            <span className="text-[12.5px] text-muted-foreground mt-3">Tudo pode ser mudado depois em Configurações › Empresa.</span>
          </nav>

          <main className="bg-white rounded-[14px] border border-border p-6 md:p-8 flex flex-col gap-6 min-w-0">
            {passo === 1 && (
              <>
                <div><h2 className="text-[22px] font-bold">Sua empresa e sua marca</h2><p className="text-[14px] text-muted-foreground">Aparecem nos laudos, documentos e propostas.</p></div>
                <div className="flex items-center gap-4 p-4 rounded-[12px] border border-dashed border-input-border">
                  <span className="w-16 h-16 flex-none rounded-[12px] bg-muted grid place-items-center overflow-hidden">
                    {cfg.logoUrl ? <img src={cfg.logoUrl} alt="" className="max-w-full max-h-full object-contain" /> : <ImagePlus className="w-6 h-6 text-muted-foreground" />}
                  </span>
                  <span className="flex-1 flex flex-col gap-0.5"><span className="text-[14px] font-semibold">Logo da empresa</span><span className="text-[13px] text-muted-foreground">PNG ou SVG, de preferência com fundo transparente. Até 2 MB.</span></span>
                  <input id="pa-logo" type="file" accept="image/png,image/jpeg,image/svg+xml" className="hidden" disabled={enviandoLogo} onChange={e => { enviarLogo(e.target.files?.[0]); e.target.value = ''; }} />
                  <label htmlFor="pa-logo" className="min-h-9 px-3 rounded-lg border border-input-border text-[13px] font-semibold grid place-items-center cursor-pointer">{enviandoLogo ? 'Enviando…' : 'Escolher arquivo'}</label>
                </div>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <Campo rotulo="Nome da empresa"><input value={cfg.nomeFantasia ?? ''} onChange={e => mudar({ nomeFantasia: e.target.value })} className={ENTRADA} /></Campo>
                  <Campo rotulo="Razão social"><input value={cfg.razaoSocial ?? ''} onChange={e => mudar({ razaoSocial: e.target.value })} className={ENTRADA} /></Campo>
                  <Campo rotulo="CNPJ"><input value={cfg.cnpj ?? ''} onChange={e => mudar({ cnpj: e.target.value })} inputMode="numeric" className={ENTRADA} /></Campo>
                  <Campo rotulo="WhatsApp comercial"><input value={cfg.telefone ?? ''} onChange={e => mudar({ telefone: e.target.value })} inputMode="tel" className={ENTRADA} /></Campo>
                  <Campo rotulo="E-mail comercial"><input type="email" value={cfg.email ?? ''} onChange={e => mudar({ email: e.target.value })} className={ENTRADA} /></Campo>
                  <Campo rotulo="Endereço, cidade e UF"><input value={cfg.endereco ?? ''} onChange={e => mudar({ endereco: e.target.value })} className={ENTRADA} /></Campo>
                  <Campo rotulo="Cidade dos documentos"><input value={cfg.cidade ?? ''} onChange={e => mudar({ cidade: e.target.value })} placeholder="Ex.: Itabuna" className={ENTRADA} /></Campo>
                </div>
                <div className="flex flex-col gap-2.5">
                  <span className="text-[13px] font-semibold text-neutral">Cor da marca nos documentos</span>
                  <div className="flex gap-3">
                    {PALETA.map(p => (
                      <button key={p.hex} type="button" title={p.nome} aria-label={p.nome} onClick={() => mudar({ corPrimaria: p.hex })}
                        className="w-10 h-10 rounded-full border-[3px] border-white" style={{ background: p.hex, boxShadow: cor === p.hex ? '0 0 0 3px hsl(var(--navy-950))' : '0 0 0 1px hsl(var(--input-border))' }} />
                    ))}
                  </div>
                </div>
              </>
            )}

            {passo === 2 && (
              <>
                <div><h2 className="text-[22px] font-bold">Responsável técnico</h2><p className="text-[14px] text-muted-foreground">Quem assina e aprova os laudos e documentos.</p></div>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <Campo rotulo="Nome completo" className="sm:col-span-2"><input value={cfg.responsavelNome ?? ''} onChange={e => mudar({ responsavelNome: e.target.value })} className={ENTRADA} /></Campo>
                  <Campo rotulo="Formação"><input value={cfg.responsavelTitulo ?? ''} onChange={e => mudar({ responsavelTitulo: e.target.value })} placeholder="Engenheiro civil" className={ENTRADA} /></Campo>
                  <Campo rotulo="Registro profissional"><input value={cfg.responsavelCrea ?? ''} onChange={e => mudar({ responsavelCrea: e.target.value })} placeholder="CREA-UF 000000000" className={ENTRADA} /></Campo>
                </div>
                <p className="text-[13px] text-muted-foreground">Quem pode aprovar documentos no sistema você define em Configurações › Equipe. O administrador que criou a conta já aprova.</p>
              </>
            )}

            {passo === 3 && (
              <>
                <div><h2 className="text-[22px] font-bold">Serviços que vocês fazem</h2><p className="text-[14px] text-muted-foreground">Estes já vêm prontos, cada um com etapas e checklist. Criar e editar serviços próprios chega numa próxima versão.</p></div>
                <div className="flex flex-col gap-2.5">
                  {TIPOS_SERVICO_PADRAO.map(t => (
                    <div key={t.id} className="flex items-start gap-3 p-3.5 rounded-[12px] border border-border">
                      <span className="w-6 h-6 flex-none rounded-full bg-ok text-white grid place-items-center mt-px"><Check className="w-3.5 h-3.5" strokeWidth={3} /></span>
                      <span className="flex flex-col"><span className="text-[15px] font-semibold">{t.nome}</span><span className="text-[13px] text-muted-foreground">{t.etapas.length} etapas · {t.etapas.map(e => e.nome).join(', ')}</span></span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {passo === 4 && (
              <>
                <div><h2 className="text-[22px] font-bold">Cobrança e equipe</h2><p className="text-[14px] text-muted-foreground">Como seus clientes pagam e quem mais usa o sistema.</p></div>
                <Campo rotulo="Chave Pix"><input value={cfg.chavePix ?? ''} onChange={e => mudar({ chavePix: e.target.value })} placeholder="CNPJ, e-mail, telefone ou chave aleatória" className={ENTRADA} /></Campo>
                <div className="flex flex-col gap-2.5">
                  <span className="text-[13px] font-semibold text-neutral">Convidar equipe</span>
                  {convites.map((c, i) => (
                    <div key={i} className="grid grid-cols-[minmax(0,1fr)_160px] gap-2">
                      <input type="email" value={c.email} placeholder="E-mail" onChange={e => setConvites(l => l.map((x, j) => j === i ? { ...x, email: e.target.value } : x))} className={ENTRADA} />
                      <select value={c.papel} onChange={e => setConvites(l => l.map((x, j) => j === i ? { ...x, papel: e.target.value as 'membro' | 'admin' } : x))}
                        className={ENTRADA}>
                        <option value="membro">Membro</option>
                        <option value="admin">Administrador</option>
                      </select>
                    </div>
                  ))}
                  <button type="button" onClick={() => setConvites(l => [...l, { email: '', papel: 'membro' }])} className="self-start min-h-10 text-[14px] font-semibold text-blue">+ Outro e-mail</button>
                  <span className="text-[13px] text-muted-foreground">Cada pessoa recebe um e-mail com o link para criar a senha. Membro usa o dia a dia; administrador também mexe em Configurações e na equipe.</span>
                </div>
              </>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-border">
              <button onClick={() => setPasso(p => Math.max(1, p - 1))} disabled={passo === 1} className="min-h-11 px-[18px] rounded-[10px] border border-input-border bg-white font-semibold text-[15px] disabled:opacity-40">Voltar</button>
              <span className="flex gap-2.5">
                {passo < 4 && <button onClick={() => setPasso(p => p + 1)} className="min-h-11 px-[18px] text-[15px] font-semibold text-muted-foreground">Pular este passo</button>}
                <button onClick={avancar} disabled={salvando} className="min-h-11 px-[18px] rounded-[10px] bg-blue text-white font-semibold text-[15px] disabled:opacity-60">{passo === 4 ? (salvando ? 'Concluindo…' : 'Concluir') : 'Continuar'}</button>
              </span>
            </div>
          </main>

          <aside className="hidden lg:flex flex-col gap-3">
            <span className="text-[12px] font-semibold text-muted-foreground">Prévia · como seus clientes vão ver</span>
            <div className="bg-white rounded-[12px] border border-border p-5 flex flex-col gap-4 font-serif text-[12px] leading-[1.55] text-papel-tinta">
              <div className="flex items-center gap-3 pb-3" style={{ borderBottom: `3px solid ${cor}` }}>
                {cfg.logoUrl ? <img src={cfg.logoUrl} alt="" className="h-9 w-auto max-w-[90px] object-contain" /> : <span className="w-9 h-9 rounded-lg grid place-items-center text-white font-sans font-bold text-[13px]" style={{ background: cor }}>{nomeEmpresa.slice(0, 2).toUpperCase()}</span>}
                <span className="flex flex-col font-sans"><strong className="text-[13px]">{nomeEmpresa}</strong><span className="text-[12.5px] text-muted-foreground">{[cfg.cnpj && `CNPJ ${cfg.cnpj}`, cfg.telefone].filter(Boolean).join(' · ') || 'CNPJ e contato'}</span></span>
              </div>
              <strong className="font-sans text-[12.5px] tracking-[.12em]" style={{ color: cor }}>LAUDO TÉCNICO</strong>
              <div className="flex flex-col gap-1.5"><span className="h-2 rounded bg-muted" /><span className="h-2 rounded bg-muted w-11/12" /><span className="h-2 rounded bg-muted w-4/5" /></div>
              <div className="mt-3 pt-2 border-t border-input-border text-center font-sans">
                <div className="text-[12px] font-semibold">{cfg.responsavelNome || 'Responsável técnico'}</div>
                <div className="text-[12.5px] text-muted-foreground">{[cfg.responsavelTitulo, cfg.responsavelCrea].filter(Boolean).join(' · ') || 'Formação · registro'}</div>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
