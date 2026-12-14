import { useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ChevronRight, Printer, Save, ShieldCheck, AlertTriangle, XCircle } from 'lucide-react';
import { getProcesses, getClients, getCompanyConfig, getDocuments, addDocument, updateDocument, registrarEvento } from '@/lib/storage';
import { TipoDocumentoTecnico } from '@/lib/types';
import { buscarTemplate } from '@/lib/producao/registry';
import { montarMemorial } from '@/lib/producao/memorial';
import { montarInstituicao } from '@/lib/producao/instituicao';
import { montarConvencao } from '@/lib/producao/convencao';
import { montarInstituicaoSimplificada } from '@/lib/producao/instituicaoSimplificada';
import { montarRequerimento } from '@/lib/producao/requerimento';
import { proprietariosDoTrabalho, conjugeParaAssinatura } from '@/lib/producao/documentoShared';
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
import { revisarDocumento } from '@/lib/producao/revisao';
import { toast } from 'sonner';

// Texto do documento como sai impresso (sem os controles de tela) — serve pra saber se mudou algo
// desde o último salvamento. Guardado por documento neste navegador; em outro aparelho, no pior caso,
// sobe uma versão a mais.
function textoDoDocumento() {
  return Array.from(document.querySelectorAll('.documento-folha')).map(folha => {
    const copia = folha.cloneNode(true) as HTMLElement;
    copia.querySelectorAll('.no-print').forEach(e => e.remove());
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
        <button onClick={() => navigate('/producao')} className="mt-4 h-9 px-3.5 border-2 rounded-lg text-xs">Voltar para Produção Técnica</button>
      </div>
    );
  }

  if (tipo === 'requerimento_averbacao') {
    return <RequerimentoAverbacaoWizard trabalho={trabalho} cliente={cliente} />;
  }

  // Salvar acontece sozinho ao imprimir. Só sobe a versão se o texto do documento mudou desde o
  // último salvamento — imprimir de novo o mesmo documento não cria versão nova.
  function salvarDocumento(opcoes: { silencioso?: boolean } = {}) {
    const existente = getDocuments().find(d => d.processId === trabalho!.id && d.tipoTecnico === tipo);
    const texto = textoDoDocumento();

    if (existente && texto && lerAssinatura(existente.id) === texto) {
      setGerado(existente.id);
      if (!opcoes.silencioso) toast.success('Documento já está salvo e atualizado.');
      return;
    }

    if (existente) {
      const proximaVersao = (parseInt(existente.versao || '1', 10) || 1) + 1;
      updateDocument({ ...existente, versao: String(proximaVersao), situacao: 'Concluído', updatedAt: Date.now() });
      registrarEvento({ modulo: 'Produção Técnica', texto: `Documento atualizado (v${proximaVersao}) — ${template!.label}`, clienteId: trabalho!.clienteId, trabalhoId: trabalho!.id });
      setGerado(existente.id);
      gravarAssinatura(existente.id, texto);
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
      addDocument(doc);
      registrarEvento({ modulo: 'Produção Técnica', texto: `Documento gerado — ${template!.label}`, clienteId: trabalho!.clienteId, trabalhoId: trabalho!.id });
      setGerado(doc.id);
      gravarAssinatura(doc.id, texto);
      toast.success('Documento gerado e salvo no trabalho.');
    }
  }

  const jaExiste = getDocuments().some(d => d.processId === trabalho.id && d.tipoTecnico === tipo);
  // Depois de salvar, sugere o próximo documento que falta neste trabalho (lista do tipo de serviço).
  const proximo = proximoDocumento(montarChecklist(trabalho, getDocuments()), tipo);
  const temFormulario = !TIPOS_SEM_DADOS_TECNICOS.includes(tipo!);
  const revisao = revisarDocumento(trabalho, tipo!);
  const errosRevisao = revisao.filter(p => p.nivel === 'erro').length;

  return (
    <div className="flex flex-col gap-[18px] pb-10 animate-hbs-in">
      <div className="no-print flex flex-col gap-1">
        <div className="flex items-center gap-1 text-[11px] text-mute-2 flex-wrap">
          <button onClick={() => navigate('/trabalhos')} className="hover:text-foreground transition-colors">Trabalhos</button>
          <ChevronRight className="w-2.5 h-2.5 text-mute-3" />
          <button onClick={() => navigate(`/trabalhos/${trabalho.id}`)} className="hover:text-foreground transition-colors">{trabalho.objeto}</button>
          <ChevronRight className="w-2.5 h-2.5 text-mute-3" />
          <span className="text-mute-3">{template.label}</span>
        </div>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-1">
            <button onClick={() => navigate(`/trabalhos/${trabalho.id}`)} className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1">
              <ArrowLeft className="w-3 h-3" />
            </button>
            <span className="text-[13px] font-semibold">Gerando: {template.label} <span className="font-normal text-muted-foreground">para {trabalho.objeto}</span></span>
          </div>
          {template.disponivel && (
          <div className="flex items-center gap-2">
            {(gerado || jaExiste) && <span className="text-[11.5px] text-success font-medium">✓ Salvo no trabalho</span>}
            {(gerado || jaExiste) && proximo && (
              <button onClick={() => navigate(`/producao/${trabalho.id}/${proximo.template.slug}`)} title="Próximo documento que falta neste trabalho" className="h-9 px-3 rounded-lg text-[12.5px] font-medium text-accent hover:bg-accent-soft transition-colors flex items-center gap-1.5">
                Próximo: {proximo.template.label} <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button onClick={() => salvarDocumento()} title="Salva no trabalho sem imprimir" className="h-9 px-3 rounded-lg text-[12.5px] font-medium text-muted-foreground hover:text-foreground hover:bg-surface-3 transition-colors flex items-center gap-1.5">
              <Save className="w-3.5 h-3.5" /> Salvar
            </button>
            <button onClick={() => { salvarDocumento({ silencioso: true }); setTimeout(() => window.print(), 50); }} title="Salva no trabalho e abre a impressão" className="h-9 px-3.5 bg-primary text-primary-foreground rounded-lg text-[12.5px] font-medium hover:bg-primary-hover transition-colors flex items-center gap-1.5">
              <Printer className="w-3.5 h-3.5" /> Salvar e imprimir / PDF
            </button>
          </div>
          )}
        </div>
      </div>

      {!template.disponivel ? (
        <div className="no-print bg-card border border-border rounded-xl py-16 text-center">
          <div className="text-3xl mb-3">{template.icon}</div>
          <p className="text-sm font-semibold">{template.label} — em desenvolvimento</p>
          <p className="text-xs text-muted-foreground mt-1.5 max-w-[420px] mx-auto">Este gerador ainda não foi portado para a HBS Engineering. Memorial Descritivo e Quadro NBR 12721 já estão disponíveis.</p>
        </div>
      ) : (
        // Telas largas: formulário à esquerda (rola sozinho) e documento ao vivo à direita.
        <div className={cn('flex flex-col gap-[18px]', temFormulario && 'min-[1380px]:grid min-[1380px]:grid-cols-[minmax(400px,520px)_minmax(0,1fr)] min-[1380px]:gap-5 min-[1380px]:items-start')}>
          {temFormulario && (
            <div className="no-print flex flex-col gap-2.5 [&>*]:shrink-0 min-[1380px]:overscroll-contain min-[1380px]:sticky min-[1380px]:top-0 min-[1380px]:max-h-[calc(100vh-150px)] min-[1380px]:overflow-y-auto min-[1380px]:rounded-xl">
              <PreencherDeArquivo trabalho={trabalho} onApplied={() => setKey(k => k + 1)} />
              <DadosTecnicosForm trabalho={trabalho} onChange={() => setKey(k => k + 1)} />
            </div>
          )}

          {/* overflow-x-auto contém a rolagem do preview de impressão (largura fixa, .documento-folha,
              pra espelhar a página impressa) dentro do próprio card — sem isso a página inteira rola
              de lado no mobile. Não afeta a formatação de impressão/PDF em si. */}
          <div className="flex flex-col gap-3 min-w-0">
          {/* Revisão automática — o que costuma voltar como exigência, conferido antes de imprimir. */}
          <div className={cn('no-print rounded-xl border px-4 py-2.5 text-[12px]',
            revisao.length === 0 ? 'border-success/30 bg-success-soft' : errosRevisao > 0 ? 'border-destructive/30 bg-destructive-soft' : 'border-warning/30 bg-warning-soft')}>
            {revisao.length === 0 ? (
              <div className="flex items-center gap-2 text-success font-medium"><ShieldCheck className="w-4 h-4" /> Revisão automática: nada a corrigir.</div>
            ) : (
              <>
                <div className={cn('flex items-center gap-2 font-semibold', errosRevisao > 0 ? 'text-destructive' : 'text-warning')}>
                  {errosRevisao > 0 ? <XCircle className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                  Revisão automática: {errosRevisao > 0 ? `${errosRevisao} ${errosRevisao === 1 ? 'erro' : 'erros'}` : ''}{errosRevisao > 0 && revisao.length > errosRevisao ? ' e ' : ''}{revisao.length > errosRevisao ? `${revisao.length - errosRevisao} ${revisao.length - errosRevisao === 1 ? 'aviso' : 'avisos'}` : ''}
                </div>
                <ul className="mt-1 flex flex-col gap-0.5 pl-6">
                  {revisao.map((p, i) => (
                    <li key={i} className={cn('list-disc', p.nivel === 'erro' ? 'text-destructive' : 'text-foreground/80')}>{p.texto}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
          <div className="overflow-x-auto print:overflow-visible">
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
              <DocumentoLaudo trabalho={trabalho} cliente={cliente} config={config} />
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
          </div>
          </div>
        </div>
      )}
    </div>
  );
}
