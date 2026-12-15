import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, Archive, Download, FileText, MessageCircle, ShieldCheck } from 'lucide-react';
import { Botao } from '@/components/hbs/Botao';
import { StatusChip } from '@/components/ui/StatusChip';
import { situacaoDocumentoNoCache, updateDocument, registrarEvento } from '@/lib/storage';
import { linkWhatsApp } from '@/lib/mensagens';
import type { Client, DocumentRecord } from '@/lib/types';
import {
  aprovarDocumento, linkDoArquivo, listarEnvios, listarVersoes, registrarEnvio,
  NOME_CANAL, type CanalEnvio, type EnvioDocumento, type VersaoAprovada,
} from '@/lib/documentos/ciclo';

const SETE_DIAS = 7 * 24 * 3600;

function dataHora(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/**
 * Passos Aprovar e Enviar do gerador. A aprovação congela a versão atual (texto, HTML e PDF);
 * mudar o documento depois cria uma versão nova, que precisa ser aprovada de novo.
 */
export function PainelCiclo(props: {
  etapa: 'aprovar' | 'enviar';
  documento: DocumentRecord | undefined;
  titulo: string;
  cliente: Client | undefined;
  trabalhoId: string;
  podeAprovar: boolean;
  errosRevisao: number;
  salvar: () => Promise<void>;
  textoAtual: (comIdentificacao?: boolean) => string;
  irPara: (etapa: 'revisar' | 'aprovar' | 'enviar') => void;
}) {
  const { etapa, documento, titulo, cliente, podeAprovar, errosRevisao } = props;
  const [versoes, setVersoes] = useState<VersaoAprovada[]>([]);
  const [envios, setEnvios] = useState<EnvioDocumento[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [conferido, setConferido] = useState(false);
  const [aprovando, setAprovando] = useState(false);
  const [canal, setCanal] = useState<CanalEnvio>('em_maos');
  const [destinatario, setDestinatario] = useState(cliente?.nome ?? '');
  const [observacao, setObservacao] = useState('');
  const [mudou, setMudou] = useState(false);

  const recarregar = useCallback(async () => {
    if (!documento) { setVersoes([]); setEnvios([]); return; }
    setCarregando(true);
    try {
      const [v, e] = await Promise.all([listarVersoes(documento.id), listarEnvios(documento.id)]);
      setVersoes(v);
      setEnvios(e);
    } catch {
      toast.error('Não foi possível carregar o histórico do documento.');
    } finally {
      setCarregando(false);
    }
  }, [documento]);

  useEffect(() => { void recarregar(); }, [recarregar]);

  const ultima = versoes[0];
  const versaoAtual = Number(documento?.versao || '1');
  const atualAprovada = !!ultima && ultima.versao === versaoAtual;

  // O texto na tela mudou desde a aprovação? (os dados vêm do trabalho e podem ter sido editados)
  useEffect(() => {
    if (!ultima) { setMudou(false); return; }
    const t = window.setTimeout(() => {
      const normalizar = (s: string) => s.replace(/\s+/g, ' ').trim();
      const aprovado = normalizar(ultima.texto);
      setMudou(normalizar(props.textoAtual()) !== aprovado && normalizar(props.textoAtual(true)) !== aprovado);
    }, 300);
    return () => window.clearTimeout(t);
  }, [ultima, props]);

  async function abrir(caminho: string | null) {
    if (!caminho) return;
    try {
      window.open(await linkDoArquivo(caminho), '_blank', 'noreferrer');
    } catch {
      toast.error('Não foi possível abrir o arquivo.');
    }
  }

  async function aprovar() {
    if (!documento) return;
    setAprovando(true);
    try {
      await props.salvar();
      const folhas = Array.from(document.querySelectorAll<HTMLElement>('.documento-folha'));
      const v = await aprovarDocumento({ documentoId: documento.id, versao: documento.versao || '1', texto: props.textoAtual(), folhas, titulo });
      situacaoDocumentoNoCache(documento.id, 'Aprovado');
      registrarEvento({ modulo: 'Produção Técnica', texto: `Documento aprovado (v${v})${documento.numero ? ` — ${documento.numero}` : ''} — ${titulo}`, clienteId: documento.clienteId ?? undefined, trabalhoId: props.trabalhoId });
      toast.success(`Versão ${v} aprovada e congelada.`);
      setConferido(false);
      await recarregar();
      props.irPara('enviar');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível aprovar.');
    } finally {
      setAprovando(false);
    }
  }

  async function registrar(c: CanalEnvio, para?: string) {
    if (!documento) return;
    try {
      await registrarEnvio(documento.id, c, para, observacao);
      situacaoDocumentoNoCache(documento.id, 'Enviado');
      registrarEvento({ modulo: 'Produção Técnica', texto: `Documento enviado (${NOME_CANAL[c]}${para ? ` para ${para}` : ''}) — ${titulo}`, clienteId: documento.clienteId ?? undefined, trabalhoId: props.trabalhoId });
      setObservacao('');
      await recarregar();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível registrar o envio.');
    }
  }

  async function enviarWhatsApp() {
    if (!ultima?.pdfPath || !cliente?.telefone?.ddd || !cliente.telefone.numero) return;
    try {
      const link = await linkDoArquivo(ultima.pdfPath, SETE_DIAS);
      const mensagem = `Olá, ${cliente.nome.split(' ')[0]}! Segue o documento ${titulo}${ultima.numero ? ` (${ultima.numero})` : ''}:\n${link}\n\nO link vale por 7 dias.`;
      window.open(linkWhatsApp(cliente.telefone.ddd, cliente.telefone.numero, mensagem), '_blank', 'noreferrer');
      await registrar('whatsapp', cliente.nome);
      toast.success('Envio registrado.');
    } catch {
      toast.error('Não foi possível montar o envio.');
    }
  }

  async function baixarPdf() {
    if (!ultima?.pdfPath) return;
    await abrir(ultima.pdfPath);
    await registrar('pdf_baixado');
  }

  function arquivar() {
    if (!documento) return;
    updateDocument({ ...documento, situacao: 'Arquivado' });
    toast.success('Documento arquivado.');
  }

  const cartao = 'no-print mx-7 mt-6 rounded-[12px] border border-border bg-[#F8FAFC] px-5 py-4 flex flex-col gap-3';

  if (!documento) {
    return (
      <div className={cartao}>
        <span className="text-[15px] font-semibold">Salve o documento antes de {etapa === 'aprovar' ? 'aprovar' : 'enviar'}.</span>
        <div><Botao variante="primario" onClick={() => void props.salvar()}>Salvar agora</Botao></div>
      </div>
    );
  }

  const historicoVersoes = versoes.length > 0 && (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] font-semibold text-[#33404F]">Versões aprovadas</span>
      {versoes.map(v => (
        <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 text-[14px] border-t border-divider pt-1.5">
          <span>v{v.versao}{v.numero ? ` · ${v.numero}` : ''} · {v.aprovadoPorNome} · {dataHora(v.aprovadoEm)}</span>
          <span className="flex gap-1.5">
            {v.pdfPath && <Botao pequeno onClick={() => abrir(v.pdfPath)}><Download className="w-3.5 h-3.5" /> PDF</Botao>}
            {v.htmlPath && <Botao pequeno onClick={() => abrir(v.htmlPath)}><FileText className="w-3.5 h-3.5" /> Original</Botao>}
          </span>
        </div>
      ))}
    </div>
  );

  if (etapa === 'aprovar') {
    return (
      <div className={cartao}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[17px] font-bold">Aprovar a versão {versaoAtual}</span>
          {atualAprovada && !mudou && <StatusChip tone="green">Aprovada</StatusChip>}
        </div>

        {carregando ? <span className="text-[14px] text-muted-foreground">Carregando…</span> : atualAprovada && !mudou ? (
          <span className="text-[14px] text-muted-foreground">Aprovada por {ultima.aprovadoPorNome} em {dataHora(ultima.aprovadoEm)}. Para mudar, edite e salve: vira a versão {versaoAtual + 1}, que precisa de nova aprovação.</span>
        ) : (
          <>
            {mudou && (
              <div className="flex items-start gap-2 rounded-[10px] bg-tone-yellow-bg text-tone-yellow-fg px-3 py-2 text-[14px]">
                <AlertTriangle className="w-4 h-4 mt-0.5 flex-none" />
                O documento mudou desde a aprovação da v{ultima?.versao}. Ao aprovar, o sistema salva uma versão nova; a aprovada continua guardada.
              </div>
            )}
            {errosRevisao > 0 ? (
              <div className="flex items-start gap-2 rounded-[10px] bg-tone-red-bg text-tone-red-fg px-3 py-2 text-[14px]">
                <AlertTriangle className="w-4 h-4 mt-0.5 flex-none" />
                A revisão automática encontrou {errosRevisao} {errosRevisao === 1 ? 'erro' : 'erros'}. Corrija antes de aprovar.
                <button className="underline font-semibold" onClick={() => props.irPara('revisar')}>Ver revisão</button>
              </div>
            ) : !podeAprovar ? (
              <span className="text-[14px] text-muted-foreground">Só o responsável técnico aprova documentos. Peça a quem tem essa permissão em Configurações › Equipe e acesso.</span>
            ) : (
              <>
                <label className="flex items-start gap-2 text-[14px]">
                  <input type="checkbox" className="mt-1" checked={conferido} onChange={e => setConferido(e.target.checked)} />
                  Conferi o documento abaixo e ele está pronto para ser assinado. Ao aprovar, esta versão fica congelada (PDF e original).
                </label>
                <div>
                  <Botao variante="primario" onClick={aprovar} disabled={!conferido || aprovando}>
                    <ShieldCheck className="w-4 h-4" /> {aprovando ? 'Aprovando…' : 'Aprovar e congelar'}
                  </Botao>
                </div>
              </>
            )}
          </>
        )}
        {historicoVersoes}
      </div>
    );
  }

  const temTelefone = !!(cliente?.telefone?.ddd && cliente.telefone.numero);
  return (
    <div className={cartao}>
      <span className="text-[17px] font-bold">Enviar</span>
      {!ultima ? (
        <span className="text-[14px] text-muted-foreground">Só um documento aprovado pode ser enviado. <button className="underline font-semibold" onClick={() => props.irPara('aprovar')}>Ir para Aprovar</button></span>
      ) : (
        <>
          {mudou && (
            <div className="flex items-start gap-2 rounded-[10px] bg-tone-yellow-bg text-tone-yellow-fg px-3 py-2 text-[14px]">
              <AlertTriangle className="w-4 h-4 mt-0.5 flex-none" />
              O que vai é a versão aprovada (v{ultima.versao}). A tela mostra mudanças ainda não aprovadas.
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Botao variante="primario" onClick={enviarWhatsApp} disabled={!temTelefone || !ultima.pdfPath}><MessageCircle className="w-4 h-4" /> Enviar por WhatsApp</Botao>
            <Botao onClick={baixarPdf} disabled={!ultima.pdfPath}><Download className="w-4 h-4" /> Baixar PDF</Botao>
          </div>
          {!temTelefone && <span className="text-[13px] text-muted-foreground">O cliente não tem telefone cadastrado para o WhatsApp.</span>}
          <div className="flex flex-wrap items-end gap-2 border-t border-divider pt-3">
            <label className="flex flex-col gap-1 text-[13px] font-semibold text-[#33404F]">Outro envio
              <select value={canal} onChange={e => setCanal(e.target.value as CanalEnvio)} className="min-h-9 rounded-lg border border-border bg-white px-2 text-[14px] font-normal">
                <option value="em_maos">Entregue em mãos</option>
                <option value="protocolo">Protocolo</option>
                <option value="email">E-mail</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[13px] font-semibold text-[#33404F] flex-1 min-w-[160px]">Para quem
              <input value={destinatario} onChange={e => setDestinatario(e.target.value)} className="min-h-9 rounded-lg border border-border bg-white px-2 text-[14px] font-normal" />
            </label>
            <label className="flex flex-col gap-1 text-[13px] font-semibold text-[#33404F] flex-1 min-w-[160px]">Observação
              <input value={observacao} onChange={e => setObservacao(e.target.value)} placeholder="Opcional" className="min-h-9 rounded-lg border border-border bg-white px-2 text-[14px] font-normal" />
            </label>
            <Botao onClick={async () => { await registrar(canal, destinatario); toast.success('Envio registrado.'); }}>Registrar</Botao>
          </div>
          {envios.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold text-[#33404F]">Envios</span>
              {envios.map(e => (
                <div key={e.id} className="text-[14px] border-t border-divider pt-1.5">
                  v{e.versao} · {NOME_CANAL[e.canal]}{e.destinatario ? ` para ${e.destinatario}` : ''} · {e.enviadoPorNome} · {dataHora(e.enviadoEm)}{e.observacao ? ` · ${e.observacao}` : ''}
                </div>
              ))}
            </div>
          )}
          {documento.situacao !== 'Arquivado' && (
            <div><Botao pequeno onClick={arquivar}><Archive className="w-3.5 h-3.5" /> Arquivar documento</Botao></div>
          )}
        </>
      )}
      {historicoVersoes}
    </div>
  );
}
