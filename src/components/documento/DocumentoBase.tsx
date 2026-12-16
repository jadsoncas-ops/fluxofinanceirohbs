/**
 * SMART DOCUMENTS — componente base de todos os documentos gerados.
 * Memorial, laudo, requerimento, procuração, declaração, Quadros NBR 12721…
 * Cada tipo de documento só monta o CONTEÚDO (seções); timbrado, identificação,
 * paginação, rodapé, local/data e assinaturas são sempre estes.
 *
 * O estilo fica em src/styles/documento-base.css e a impressão em src/styles/print-fix.css.
 * Nas telas, use <DocumentoPadrao> (FolhaPadrao.tsx), que já preenche empresa, número e versão.
 */
import { Children, Fragment, type ReactNode } from 'react';

/* ---------- Tipos ---------- */
export type Empresa = {
  nome: string;           // razão social
  cnpj?: string;
  endereco?: string;
  contato?: string;       // telefones · e-mail · site
  logoUrl?: string;
  corMarca?: string;      // ex.: "#6B3A12" — usada só em filetes
};

export type Signatario = {
  nome: string;
  papel: ReactNode;       // "Proprietário(a) · CPF 000.000.000-00" | "Engenheiro Civil · CREA-BA … · ART …"
};

export type LinhaIdentificacao = { rotulo: string; conteudo: ReactNode };

export type DocumentoBaseProps = {
  empresa: Empresa;
  kicker?: string;        // "Conforme ABNT NBR 12721:2006"
  titulo: string;         // "Memorial descritivo"
  subtitulo?: string;
  /** Letra menor no título, para nomes longos caberem em duas linhas. */
  tituloLongo?: boolean;
  numero?: string;        // "MEM-2026-0014"; sem número ou versão (rascunho, avaliação), a linha não aparece
  versao?: string | number;
  emissao: string;        // "16/12/2026"
  identificacao: LinhaIdentificacao[];
  localData: string;      // "Itabuna/BA, 16 de dezembro de 2026."
  /** A data é sempre a de hoje (o usuário não escolhe): não conta como mudança de texto ao salvar. */
  dataAutomatica?: boolean;
  signatarios: Signatario[];
  testemunhas?: Signatario[];
  numeroSecaoAssinaturas?: string;
  children: ReactNode;    // as seções do documento
  anexos?: ReactNode;     // o que vem depois das assinaturas
};

/* ---------- Margens da página (cabeçalho corrido, rodapé, Página X de Y) ---------- */
const cssString = (s: string) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/</g, '\\3c ').replace(/\s+/g, ' ')}"`;

export function linhasDoRodape(empresa: Empresa): [string, string] {
  return [
    [empresa.nome, empresa.cnpj && `CNPJ ${empresa.cnpj}`, empresa.endereco].filter(Boolean).join(' · '),
    empresa.contato ?? '',
  ];
}

export function montarCssPaginas(empresa: Empresa, tituloCurto: string) {
  const caixa = `font-family: Arial, "Liberation Sans", sans-serif; font-size: 7.5pt; color: #4d4d4d;`;
  const topo = `vertical-align: bottom; padding-bottom: 3mm; margin-bottom: 7mm; border-bottom: .4pt solid #a6a6a6;`;
  const base = `vertical-align: top; padding-top: 3mm; border-top: .4pt solid #a6a6a6;`;
  const [linha1, linha2] = linhasDoRodape(empresa);
  return `
@page {
  @top-left   { content: ${cssString(empresa.nome)}; ${caixa} width: 50mm; ${topo} }
  @top-right  { content: ${cssString(tituloCurto)}; ${caixa} white-space: nowrap; width: 110mm; text-align: right; ${topo} }
  @bottom-left  { content: ${cssString(linha1)} "\\A " ${cssString(linha2)}; ${caixa} font-size: 7pt; white-space: pre-wrap; width: 140mm; ${base} }
  @bottom-right { content: "Página " counter(page) " de " counter(pages); ${caixa} ${base} }
}
@page :first {
  @top-left { content: none; border: 0; } @top-right { content: none; border: 0; }
}`;
}

/* ---------- Peças ---------- */
/** Só o título: para textos corridos em que a seção não dá para envolver (capítulos da Convenção). */
export function TituloSecao({ n, titulo }: { n: string | number; titulo: string }) {
  return <div className="sd-secao-titulo"><span className="sd-secao-n">{n}</span>{titulo}</div>;
}

export function Secao({ n, titulo, children }: { n: string | number; titulo: string; children?: ReactNode }) {
  return (
    <section className="sd-secao">
      <TituloSecao n={n} titulo={titulo} />
      {children}
    </section>
  );
}

/** Nota em letra menor. Com vários filhos, o primeiro segue o rótulo e os demais viram parágrafos. */
export function Nota({ rotulo = 'Nota.', children }: { rotulo?: string; children: ReactNode }) {
  const [primeiro, ...resto] = Children.toArray(children);
  return <div className="sd-nota"><b>{rotulo}</b> {primeiro}{resto.map((r, i) => <p key={i}>{r}</p>)}</div>;
}

export type ColunaTabela = { titulo: string; detalhe?: string; alinhar?: 'esq' | 'dir' | 'centro'; largura?: string };

export function TabelaTecnica({ colunas, linhas, total }: {
  colunas: ColunaTabela[];
  linhas: ReactNode[][];
  total?: ReactNode[];
}) {
  const cls = (c: ColunaTabela) => (c.alinhar === 'dir' ? 'n' : c.alinhar === 'centro' ? 'c' : undefined);
  return (
    <table className="sd-tabela">
      <thead>
        <tr>{colunas.map((c, i) => (
          <th key={i} style={c.largura ? { width: c.largura } : undefined}>
            {c.titulo}{c.detalhe && <small>{c.detalhe}</small>}
          </th>))}
        </tr>
      </thead>
      <tbody>
        {linhas.map((l, i) => <tr key={i}>{l.map((v, j) => <td key={j} className={cls(colunas[j])}>{v}</td>)}</tr>)}
      </tbody>
      {total && <tfoot><tr>{total.map((v, j) => <td key={j} className={cls(colunas[j])}>{v}</td>)}</tr></tfoot>}
    </table>
  );
}

/** Números com hífen (CPF, CREA) não se partem no fim da linha. O texto continua igual. */
function semPartirNumeros(papel: ReactNode): ReactNode {
  if (typeof papel !== 'string') return papel;
  return papel.split(/(\S*-\S*)/).map((t, i) => (i % 2 ? <span key={i} style={{ whiteSpace: 'nowrap' }}>{t}</span> : t));
}

function GradeAssinaturas({ signatarios }: { signatarios: Signatario[] }) {
  return (
    <div className={`sd-ass-grid${signatarios.length === 1 ? ' sd-uma' : ''}`}>
      {signatarios.map((s, i) => (
        <div className="sd-ass" key={i}>
          <div className="sd-ass-area" />
          <div className="sd-ass-linha" />
          <div className="sd-ass-nome">{s.nome}</div>
          <div className="sd-ass-info">{semPartirNumeros(s.papel)}</div>
          <div className="sd-ass-dica">Assinatura física ou digital (gov.br / ICP-Brasil)</div>
        </div>
      ))}
    </div>
  );
}

export function Assinaturas({ localData, dataAutomatica, signatarios, testemunhas, n = '✓' }: {
  localData: string; dataAutomatica?: boolean; signatarios: Signatario[]; testemunhas?: Signatario[]; n?: string;
}) {
  return (
    <section className="sd-assinaturas">
      <TituloSecao n={n} titulo="Assinaturas" />
      <div className={`sd-local-data${dataAutomatica ? ' doc-identificacao' : ''}`}>{localData}</div>
      <GradeAssinaturas signatarios={signatarios} />
      {!!testemunhas?.length && <GradeAssinaturas signatarios={testemunhas} />}
    </section>
  );
}

/* ---------- Documento ---------- */
export function DocumentoBase(p: DocumentoBaseProps) {
  const tituloCurto = [p.titulo, p.numero, p.versao && `v${p.versao}`].filter(Boolean).join(' · ');
  const estiloMarca = p.empresa.corMarca ? { ['--doc-accent' as string]: p.empresa.corMarca } : undefined;
  const [rodape1, rodape2] = linhasDoRodape(p.empresa);
  return (
    <Fragment>
      <style>{montarCssPaginas(p.empresa, tituloCurto)}</style>
      {/* Os data-* repetem o cabeçalho e o rodapé para o PDF da aprovação (lib/documentos/ciclo.ts). */}
      <article className="sd-doc" style={estiloMarca} data-empresa={p.empresa.nome} data-titulo={tituloCurto} data-rodape1={rodape1} data-rodape2={rodape2}>
        <div className="sd-timbrado">
          {p.empresa.logoUrl ? <img className="sd-logo" src={p.empresa.logoUrl} alt={p.empresa.nome} /> : <div className="sd-logo-texto">{p.empresa.nome}</div>}
          <div className="sd-titulo">
            {p.kicker && <div className="sd-kicker">{p.kicker}</div>}
            <h1 className={p.tituloLongo ? 'sd-longo' : undefined}>{p.titulo}</h1>
            {p.subtitulo && <div className="sd-sub">{p.subtitulo}</div>}
          </div>
          {/* doc-identificacao: número, versão e data são carimbados ao salvar e não contam como mudança de texto. */}
          <table className="sd-controle doc-identificacao"><tbody>
            {p.numero && <tr><th>Nº</th><td>{p.numero}</td></tr>}
            {p.versao && <tr><th>Versão</th><td>{p.versao}</td></tr>}
            <tr><th>Emissão</th><td>{p.emissao}</td></tr>
          </tbody></table>
        </div>
        <div className="sd-filete" />

        {p.identificacao.length > 0 && (
          <table className="sd-ident"><tbody>
            {p.identificacao.map((l, i) => <tr key={i}><th>{l.rotulo}</th><td>{l.conteudo}</td></tr>)}
          </tbody></table>
        )}

        {p.children}

        <Assinaturas localData={p.localData} dataAutomatica={p.dataAutomatica} signatarios={p.signatarios} testemunhas={p.testemunhas} n={p.numeroSecaoAssinaturas} />

        {p.anexos}
      </article>
    </Fragment>
  );
}
