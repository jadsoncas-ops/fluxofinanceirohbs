import { ContratoDoc, type ContratanteDoc } from '@/lib/comercial/contratoDoc';
import type { AjustesClausulas } from '@/lib/types';
import { ClausulasContratoEditor } from './ClausulasContratoEditor';
import { DocumentoPadrao, Pessoa } from './FolhaPadrao';
import { localEData } from '@/lib/documentos/localData';

const documentoDe = (c: ContratanteDoc) => `${c.representado ? 'CNPJ' : 'CPF'} ${c.documento}`;

/** Contrato na folha padrão: partes, abertura, cláusulas e assinaturas (contratantes, profissional e testemunhas). */
export function DocumentoContrato({ dados, ajustes, onMudarClausulas }: {
  dados: ContratoDoc;
  ajustes?: AjustesClausulas;
  /** Sem isto, as cláusulas ficam só para leitura. */
  onMudarClausulas?: (novos: AjustesClausulas | undefined, aviso: string) => void;
}) {
  const profissional = [dados.contratado.titulo, dados.contratado.crea].filter(Boolean).join(' · ');
  return (
    <DocumentoPadrao
      titulo="Contrato de prestação de serviços"
      tituloLongo
      subtitulo="Serviços técnicos de engenharia"
      numero={dados.codigo}
      emissao={dados.emissao}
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

      <ClausulasContratoEditor grupos={dados.clausulas} ajustes={ajustes} onMudar={onMudarClausulas} />
    </DocumentoPadrao>
  );
}
