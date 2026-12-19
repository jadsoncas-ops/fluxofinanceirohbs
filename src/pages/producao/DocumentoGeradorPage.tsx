import { useMemo, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { MODELOS } from '@/lib/documentos/modelos';
import { ArrowRight, Check, Printer, Save } from 'lucide-react';
import { StatusChip } from '@/components/ui/StatusChip';
import { Botao } from '@/components/hbs/Botao';
import { EmptyState } from '@/components/hbs/EmptyState';
import { toneDe } from '@/lib/statusTone';
import { getProcesses, getClients, getCompanyConfig, getDocuments, addDocument, updateDocument, registrarEvento, numerarDocumento } from '@/lib/storage';
import { TipoDocumentoTecnico } from '@/lib/types';
import { buscarTemplate } from '@/lib/producao/registry';
import { montarMemorial } from '@/lib/producao/memorial';
import { montarInstituicao } from '@/lib/producao/instituicao';
import { montarConvencao } from '@/lib/producao/convencao';
import { montarInstituicaoSimplificada } from '@/lib/producao/instituicaoSimplificada';
import { montarRequerimento } from '@/lib/producao/requerimento';
import { proprietariosDoTrabalho, conjugeParaAssinatura, qualificacoesComConjuge } from '@/lib/producao/documentoShared';
import { DadosTecnicosForm } from '@/components/producao/DadosTecnicosForm';
import { PreencherDeArquivo } from '@/components/producao/PreencherDeArquivo';
import { DocumentoMemorial } from '@/components/documento/DocumentoMemorial';
import { DocumentoAbnt } from '@/components/documento/DocumentoAbnt';
import { DocumentoInstituicao } from '@/components/documento/DocumentoInstituicao';
import { DocumentoConvencao } from '@/components/documento/DocumentoConvencao';
import { DocumentoInstituicaoSimplificada } from '@/components/documento/DocumentoInstituicaoSimplificada';
import { DocumentoLaudo } from '@/components/documento/DocumentoLaudo';
import { DocumentoRequerimento } from '@/components/documento/DocumentoRequerimento';
import { DocumentoProcuracao } from '@/components/documento/DocumentoProcuracao';
import { DocumentoCartaReforma } from '@/components/documento/DocumentoCartaReforma';
import { DocumentoAnuencia } from '@/components/documento/DocumentoAnuencia';
import { DocumentoDescarteEntulhos } from '@/components/documento/DocumentoDescarteEntulhos';
import { RequerimentoAverbacaoWizard } from './RequerimentoAverbacaoWizard';
import { usePrintTitle } from '@/hooks/use-print-title';
import { montarChecklist, proximoDocumento } from '@/lib/producao/checklist';
import { cn } from '@/lib/utils';
import { conferirDocumento, type OndeCorrigir } from '@/lib/producao/conferencia';
import { cidadePadrao } from '@/lib/empresa';
import { ConferenciaDocumento } from '@/components/documento/ConferenciaDocumento';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { IdentificacaoDocumento } from '@/components/documento/FolhaPadrao';
import { PainelCiclo } from '@/components/documento/PainelCiclo';
import { CompletarQualificacao } from '@/components/documento/CompletarQualificacao';
import { SITUACOES_APROVADAS } from '@/lib/documentos/ciclo';
import { useAuth } from '@/hooks/useAuth';

// Texto do documento como sai impresso (sem os controles de tela) — serve pra saber se mudou algo
// desde o último salvamento. Guardado por documento neste navegador; em outro aparelho, no pior caso,
// sobe uma versão a mais.
// O número e a versão são carimbados no cabeçalho depois de salvar: não contam como mudança de texto.
// `comIdentificacao` só serve para comparar com versões guardadas antes desta regra.
function textoDoDocumento(comIdentificacao = false) {
  return Array.from(document.querySelectorAll('.sd-doc')).map(folha => {
    const copia = folha.cloneNode(true) as HTMLElement;
    copia.querySelectorAll(comIdentificacao ? '.no-print' : '.no-print, .doc-identificacao').forEach(e => e.remove());
    return copia.textContent || '';
  }).join('\n').replace(/\s+/g, ' ').trim();
}
const chaveAssinatura = (docId: string) => `hbs_doc_assinatura_${docId}`;
function lerAssinatura(docId: string) { try { return localStorage.getItem(chaveAssinatura(docId)); } catch { return null; } }
function gravarAssinatura(docId: string, texto: string) { try { localStorage.setItem(chaveAssinatura(docId), texto); } catch { /* sem espaço/privado */ } }

const TIPOS_SEM_DADOS_TECNICOS: TipoDocumentoTecnico[] = ['procuracao', 'carta_reforma', 'declaracao_anuencia', 'descarte_entulhos'];

export default function DocumentoGeradorPage() {
  const { trabalhoId, tipo } = useParams<{ trabalhoId: string; tipo: TipoDocumentoTecnico }>();
  const navigate = useNavigate();
  const [key, setKey] = useState(0);
  const [gerado, setGerado] = useState<string | null>(null);
  const [passo, setPasso] = useState<'dados' | 'revisar' | 'aprovar' | 'enviar'>('dados');
  const [confirmar, setConfirmar] = useState<null | (() => void)>(null);
  const { profile } = useAuth();

  const { trabalho, cliente, clientes, config, template } = useMemo(() => {
    void key;
    const trabalho = getProcesses().find(p => p.id === trabalhoId) || null;
    const clientes = getClients();
    const cliente = trabalho ? clientes.find(c => c.id === trabalho.clienteId) : undefined;
    const config = getCompanyConfig();
    const template = tipo ? buscarTemplate(tipo) : null;
    return { trabalho, cliente, clientes, config, template };
  }, [trabalhoId, tipo, key]);

  usePrintTitle(template ? `${template.label} - ${cliente?.nome || trabalho?.objeto || ''}` : undefined);

  if (!trabalho || !template) {
    return (
      <div className="py-20 text-center text-muted-foreground">
        <p className="text-sm font-semibold">Trabalho ou documento não encontrado</p>
        <button onClick={() => navigate('/producao')} className="mt-4 h-9 px-3.5 border-2 rounded-lg text-xs">Voltar para Documentos</button>
      </div>
    );
  }

  if (tipo === 'requerimento_averbacao') {
    return <RequerimentoAverbacaoWizard trabalho={trabalho} cliente={cliente} />;
  }

  // Salvar acontece sozinho ao imprimir. Só sobe a versão se o texto do documento mudou desde o
  // último salvamento — imprimir de novo o mesmo documento não cria versão nova.
  async function salvarDocumento(opcoes: { silencioso?: boolean } = {}) {
    const existente = getDocuments().find(d => d.processId === trabalho!.id && d.tipoTecnico === tipo);
    const texto = textoDoDocumento();

    const salvo = existente && lerAssinatura(existente.id);
    if (existente && texto && (salvo === texto || salvo === textoDoDocumento(true))) {
      if (!existente.numero) await numerarDocumento(existente.id);
      setGerado(existente.id);
      if (!opcoes.silencioso) toast.success('Documento já está salvo e atualizado.');
      return;
    }

    if (existente) {
      const proximaVersao = (parseInt(existente.versao || '1', 10) || 1) + 1;
      await updateDocument({ ...existente, versao: String(proximaVersao), situacao: 'Concluído', updatedAt: Date.now() });
      registrarEvento({ modulo: 'Produção Técnica', texto: `Documento atualizado (v${proximaVersao}) — ${template!.label}`, clienteId: trabalho!.clienteId, trabalhoId: trabalho!.id });
      setGerado(existente.id);
      gravarAssinatura(existente.id, texto);
      if (!existente.numero) await numerarDocumento(existente.id);
      toast.success(`Documento atualizado para a versão ${proximaVersao}.`);
    } else {
      const doc = {
        id: crypto.randomUUID(),
        nome: `${template!.label} — ${trabalho!.objeto}`,
        clienteId: trabalho!.clienteId,
        processId: trabalho!.id,
        tipoTecnico: tipo,
        versao: '1',
        situacao: 'Concluído' as const,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await addDocument(doc);
      const numero = await numerarDocumento(doc.id);
      registrarEvento({ modulo: 'Produção Técnica', texto: `Documento gerado — ${template!.label}`, clienteId: trabalho!.clienteId, trabalhoId: trabalho!.id });
      setGerado(doc.id);
      gravarAssinatura(doc.id, texto);
      toast.success(numero ? `Documento ${numero} gerado e salvo no trabalho.` : 'Documento gerado e salvo no trabalho.');
    }
  }

  const jaExiste = getDocuments().some(d => d.processId === trabalho.id && d.tipoTecnico === tipo);
  // Depois de salvar, sugere o próximo documento que falta neste trabalho (lista do tipo de serviço).
  const proximo = proximoDocumento(montarChecklist(trabalho, getDocuments()), tipo);
  const temFormulario = !TIPOS_SEM_DADOS_TECNICOS.includes(tipo!);
  // Conferência do que falta: empresa, responsável, quem assina e a revisão técnica, numa lista só.
  const conferencia = conferirDocumento({ trabalho, tipo: tipo!, cliente, clientes, config, cidade: config.cidade || cidadePadrao() });
  const errosRevisao = conferencia.filter(p => p.nivel === 'erro').length;
  function corrigir(onde: OndeCorrigir) {
    if (onde === 'empresa') navigate('/configuracoes?secao=empresa');
    else if (onde === 'responsavel') navigate('/configuracoes?secao=responsavel');
    else if (onde === 'pessoas') irPara('revisar');
    else irPara('dados');
  }
  // Com erro na conferência, salvar e imprimir (ou aprovar) pede confirmação antes.
  function comConferencia(acao: () => void) {
    if (errosRevisao > 0) setConfirmar(() => acao); else acao();
  }

  const docSalvo = getDocuments().find(d => d.processId === trabalho.id && d.tipoTecnico === tipo);
  const passos = [...(temFormulario ? [{ id: 'dados' as const, label: 'Dados' }] : []), { id: 'revisar' as const, label: 'Revisar' }, { id: 'aprovar' as const, label: 'Aprovar' }, { id: 'enviar' as const, label: 'Enviar' }];
  const etapa = !temFormulario && passo === 'dados' ? 'revisar' : passo;
  const aprovado = !!docSalvo && SITUACOES_APROVADAS.includes(docSalvo.situacao);
  const enviado = !!docSalvo && (docSalvo.situacao === 'Enviado' || docSalvo.situacao === 'Arquivado');
  const irPara = (p: typeof passo) => { setPasso(p); document.querySelector('.app-shell-main')?.scrollTo({ top: 0 }); };
  const idxAtual = passos.findIndex(p => p.id === etapa);
  const salvo = !!(gerado || jaExiste);

  return (
    <div className="max-w-[920px] w-full mx-auto flex flex-col pb-10 print:pb-0 print:max-w-none animate-hbs-in">
      <div className="no-print bg-card border border-border rounded-t-[14px] px-7 pt-[22px] pb-4 flex flex-col gap-3.5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5 min-w-0">
            <span className="text-[12px] font-semibold text-muted-foreground truncate">
              Dentro do trabalho <button onClick={() => navigate(`/trabalhos/${trabalho.id}`)} className="uppercase hover:text-foreground">{trabalho.objeto}</button>{cliente ? ` · ${cliente.nome}` : ''}
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[22px] font-bold leading-tight">{template.label}</h1>
              {docSalvo ? <StatusChip tone={toneDe('documento', docSalvo.situacao)}>{docSalvo.situacao}{docSalvo.versao ? ` · v${docSalvo.versao}` : ''}</StatusChip> : <StatusChip tone="gray">Rascunho</StatusChip>}
            </div>
          </div>
          <Botao pequeno onClick={() => navigate(`/trabalhos/${trabalho.id}?aba=documentos`)}>Fechar</Botao>
        </div>
        {template.disponivel && (
          <ol className="flex flex-wrap gap-0.5 p-1 rounded-[10px] bg-muted w-fit" aria-label="Passos">
            {passos.map((p, i) => {
              const feito = p.id === 'aprovar' ? aprovado : p.id === 'enviar' ? enviado : i < idxAtual;
              const atual = i === idxAtual;
              return (
                <li key={p.id}>
                  <button
                    onClick={() => irPara(p.id)}
                    aria-current={atual ? 'step' : undefined}
                    className={cn('inline-flex items-center gap-2 min-h-9 px-3 rounded-[8px] text-[14px]', atual ? 'bg-card font-semibold shadow-sm' : 'font-medium text-foreground hover:bg-white/60')}
                  >
                    <span className={cn('w-[22px] h-[22px] rounded-full grid place-items-center text-[12px] font-bold', feito ? 'bg-ok text-white' : atual ? 'bg-blue text-white' : 'bg-white text-muted-foreground border border-input-border')}>
                      {feito ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : i + 1}
                    </span>
                    {p.label}
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {!template.disponivel ? (
        <div className="no-print bg-card border border-t-0 border-border rounded-b-[14px]">
          <EmptyState texto={`${template.label} ainda não tem gerador. Memorial descritivo e Quadro NBR 12721 já estão disponíveis.`} />
        </div>
      ) : (
        <div className="bg-card border border-t-0 border-border rounded-b-[14px] print:border-0 print:bg-transparent">
          {temFormulario && (
            <div className={cn('no-print px-7 py-6 flex flex-col gap-3 [&>*]:shrink-0', etapa !== 'dados' && 'hidden')}>
              <div className="flex flex-col gap-1">
                <h2 className="text-[18px] font-bold">Dados do documento</h2>
                <span className="text-[14px] text-muted-foreground">O que já está no cliente e no trabalho vem preenchido. Complete o que falta.</span>
              </div>
              <ConferenciaDocumento itens={conferencia}
                rotuloDe={o => o === 'empresa' ? 'Abrir dados da empresa' : o === 'responsavel' ? 'Abrir responsável técnico' : o === 'pessoas' ? 'Completar' : null}
                onCorrigir={corrigir} />
              <PreencherDeArquivo trabalho={trabalho} onApplied={() => setKey(k => k + 1)} />
              <DadosTecnicosForm trabalho={trabalho} onChange={() => setKey(k => k + 1)} />
            </div>
          )}

          {(etapa === 'aprovar' || etapa === 'enviar') && (
            <PainelCiclo
              etapa={etapa}
              documento={docSalvo}
              titulo={template.label}
              cliente={cliente}
              trabalhoId={trabalho.id}
              podeAprovar={!!profile?.pode_aprovar_documentos}
              errosRevisao={errosRevisao}
              salvar={() => salvarDocumento({ silencioso: true })}
              textoAtual={textoDoDocumento}
              irPara={irPara}
            />
          )}
          <div className={cn('flex flex-col gap-3 min-w-0 px-7 py-6 print:p-0', etapa === 'dados' && 'hidden print:flex')}>
          {etapa === 'revisar' && <CompletarQualificacao trabalho={trabalho} cliente={cliente} clientes={clientes} tipo={tipo!} onSalvo={() => setKey(k => k + 1)} />}
          {/* Conferência: o que costuma voltar como exigência, conferido antes de imprimir. A qualificação
              de quem assina se completa logo acima (CompletarQualificacao), por isso fica de fora aqui. */}
          {etapa === 'revisar' && (
            <ConferenciaDocumento itens={conferencia.filter(i => i.onde !== 'pessoas')}
              rotuloDe={o => o === 'empresa' ? 'Abrir dados da empresa' : o === 'responsavel' ? 'Abrir responsável técnico' : o === 'dados' && temFormulario ? 'Corrigir nos dados' : null}
              onCorrigir={corrigir} />
          )}
          {profile?.role === 'admin' && MODELOS.some(m => m.slug === tipo) && (
            <div className="no-print text-[13px] text-muted-foreground">
              Quer outro texto neste documento? <Link to={`/configuracoes?secao=modelos&modelo=${tipo}`} className="font-semibold text-blue">Editar o texto para os próximos</Link>
            </div>
          )}
          <div className="overflow-x-auto print:overflow-visible">
          <IdentificacaoDocumento.Provider value={docSalvo ? { numero: docSalvo.numero, versao: docSalvo.versao } : undefined}>
            {tipo === 'memorial' && (
              <DocumentoMemorial dados={montarMemorial(trabalho, cliente, config, clientes)} trabalho={trabalho} onSaved={() => setKey(k => k + 1)} />
            )}
            {tipo === 'abnt' && (
              <DocumentoAbnt
                trabalho={trabalho}
                units={trabalho.tecnico?.units || []}
                responsavel={config}
                art={trabalho.tecnico?.art || ''}
                proprietarios={proprietariosDoTrabalho(trabalho, cliente).map(p => ({ ...p, conjuge: conjugeParaAssinatura(p.cpf, clientes) }))}
                qualificacoes={qualificacoesComConjuge(proprietariosDoTrabalho(trabalho, cliente), clientes)}
                onSaved={() => setKey(k => k + 1)}
              />
            )}
            {tipo === 'instituicao' && (
              <DocumentoInstituicao dados={montarInstituicao(trabalho, cliente, clientes)} trabalho={trabalho} onSaved={() => setKey(k => k + 1)} />
            )}
            {tipo === 'convencao' && (
              <DocumentoConvencao dados={montarConvencao(trabalho, cliente, clientes)} trabalho={trabalho} onSaved={() => setKey(k => k + 1)} />
            )}
            {tipo === 'instituicao_simplificada' && (
              <DocumentoInstituicaoSimplificada dados={montarInstituicaoSimplificada(trabalho, cliente, clientes)} trabalho={trabalho} onSaved={() => setKey(k => k + 1)} />
            )}
            {tipo === 'laudo' && (
              <DocumentoLaudo trabalho={trabalho} cliente={cliente} clientes={clientes} config={config} />
            )}
            {tipo === 'requerimento' && (
              <DocumentoRequerimento dados={montarRequerimento(trabalho, cliente, clientes)} />
            )}
            {tipo === 'procuracao' && (
              <DocumentoProcuracao trabalho={trabalho} cliente={cliente} onSaved={() => setKey(k => k + 1)} />
            )}
            {tipo === 'carta_reforma' && (
              <DocumentoCartaReforma trabalho={trabalho} config={config} onSaved={() => setKey(k => k + 1)} />
            )}
            {tipo === 'declaracao_anuencia' && (
              <DocumentoAnuencia trabalho={trabalho} cliente={cliente} onSaved={() => setKey(k => k + 1)} />
            )}
            {tipo === 'descarte_entulhos' && (
              <DocumentoDescarteEntulhos trabalho={trabalho} config={config} onSaved={() => setKey(k => k + 1)} />
            )}
          </IdentificacaoDocumento.Provider>
          </div>
          </div>

          <div className="no-print sticky bottom-0 flex flex-wrap items-center justify-between gap-3 px-7 py-4 border-t border-divider bg-card rounded-b-[14px]">
            <div className="flex flex-wrap items-center gap-2">
              {temFormulario && etapa === 'revisar' && <Botao onClick={() => setPasso('dados')}>Voltar aos dados</Botao>}
              {salvo && <span className="text-[14px] font-semibold text-tone-green-fg">Salvo no trabalho</span>}
            </div>
            <div className="flex flex-wrap gap-2">
              {etapa === 'dados' ? (
                <Botao variante="primario" onClick={() => { setPasso('revisar'); document.querySelector('.app-shell-main')?.scrollTo({ top: 0 }); }}>Revisar documento</Botao>
              ) : (
                <>
                  {salvo && proximo && <Botao onClick={() => navigate(`/producao/${trabalho.id}/${proximo.template.slug}`)}>Próximo: {proximo.template.label} <ArrowRight className="w-4 h-4" /></Botao>}
                  {etapa === 'revisar' && <Botao onClick={() => comConferencia(async () => { await salvarDocumento({ silencioso: true }); irPara('aprovar'); })}>Salvar e aprovar <ArrowRight className="w-4 h-4" /></Botao>}
                  <Botao onClick={() => salvarDocumento()}><Save className="w-4 h-4" /> Salvar</Botao>
                  <Botao variante="primario" onClick={() => comConferencia(async () => { await salvarDocumento({ silencioso: true }); setTimeout(() => window.print(), 50); })}><Printer className="w-4 h-4" /> Salvar e imprimir / PDF</Botao>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      <AlertDialog open={!!confirmar} onOpenChange={o => { if (!o) setConfirmar(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>O documento tem {errosRevisao === 1 ? '1 erro' : `${errosRevisao} erros`}</AlertDialogTitle>
            <AlertDialogDescription>
              {conferencia.filter(i => i.nivel === 'erro').slice(0, 3).map(i => i.texto).join(' ')} Corrija antes de entregar, ou siga se já conferiu.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Corrigir primeiro</AlertDialogCancel>
            <AlertDialogAction onClick={() => { const a = confirmar; setConfirmar(null); a?.(); }}>Seguir mesmo assim</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
