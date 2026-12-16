import { ContratoDoc, type ContratanteDoc } from '@/lib/comercial/contratoDoc';
import { DocumentoPadrao, Pessoa } from './FolhaPadrao';
import { localEData } from '@/lib/documentos/localData';

const documentoDe = (c: ContratanteDoc) => `${c.representado ? 'CNPJ' : 'CPF'} ${c.documento}`;

/** Contrato na folha padrão: partes, abertura, cláusulas e assinaturas (contratantes, profissional e testemunhas). */
export function DocumentoContrato({ dados }: { dados: ContratoDoc }) {
  const profissional = [dados.contratado.titulo, dados.contratado.crea].filter(Boolean).join(' · ');
  return (
    <DocumentoPadrao
      titulo="Contrato de prestação de serviços técnicos de engenharia"
      numero={dados.codigo}
      identificacao={[
        { rotulo: dados.plural ? 'Contratantes' : 'Contratante', conteudo: dados.contratantes.map((c, i) => <Pessoa key={i} nome={c.nome} detalhe={documentoDe(c)} />) },
        { rotulo: 'Contratado', conteudo: <Pessoa nome={dados.contratado.nome} detalhe={profissional} /> },
      ]}
      localData={localEData(dados.cidade, dados.data)}
      signatarios={[
        ...dados.contratantes.map(c => ({ nome: c.nome, papel: ['Contratante', c.representado && 'Representante legal', documentoDe(c)].filter(Boolean).join(' · ') })),
        { nome: dados.contratado.nome, papel: `Profissional · ${profissional}` },
      ]}
      testemunhas={dados.testemunhas ? [1, 2].map(n => ({ nome: `Testemunha ${n}`, papel: <><div>Nome: ______________________________</div><div>CPF: ______________________________</div></> })) : undefined}
    >
      <p>{dados.abertura}</p>

      {dados.clausulas.map(cl => (
        <div key={cl.titulo}>
          <p className="sd-subtitulo"><strong>{cl.titulo}</strong></p>
          {cl.blocos.map((b, i) => (
            <p key={i} className={b.recuo ? 'sd-recuo' : undefined}>{b.texto}</p>
          ))}
        </div>
      ))}
    </DocumentoPadrao>
  );
}
