import { Fragment } from 'react';
import { blocosDoTexto, preencher, textoDoTrecho, type ParteTexto } from '@/lib/documentos/modelos';

function Partes({ partes }: { partes: ParteTexto[] }) {
  return <>{partes.map((p, i) => p.forte ? <strong key={i}>{p.texto}</strong> : <Fragment key={i}>{p.texto}</Fragment>)}</>;
}

/** Trecho de um modelo de documento (Configurações › Modelos), já com os campos preenchidos. */
export function TextoModelo({ slug, trecho, valores, texto }: { slug: string; trecho: string; valores: Record<string, string | undefined>; texto?: string }) {
  const blocos = blocosDoTexto(preencher(texto ?? textoDoTrecho(slug, trecho), valores));
  return (
    <>
      {blocos.map((b, i) => {
        if (b.tipo === 'paragrafo') return <p key={i} className="documento-p"><Partes partes={b.partes} /></p>;
        const Lista = b.numerada ? 'ol' : 'ul';
        return (
          <Lista key={i} style={{ margin: '0 0 0.85rem 1.2rem', padding: 0, fontSize: '13.5px', lineHeight: 1.7 }}>
            {b.itens.map((item, j) => <li key={j}><Partes partes={item} /></li>)}
          </Lista>
        );
      })}
    </>
  );
}
