import { useState } from 'react';
import { UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { Client, EstadoCivil, Process, TipoDocumentoTecnico } from '@/lib/types';
import { updateClient, updateProcess } from '@/lib/storage';
import { Campo, CAMPO } from '@/components/hbs/SideDrawer';
import { Botao } from '@/components/hbs/Botao';
import { precisaQualificarConjuge } from '@/lib/producao/documentoShared';
import {
  PessoaIncompleta, ValoresQualificacao, ROTULO_CAMPO,
  pessoasIncompletas, clienteComQualificacao, trabalhoComQualificacao,
} from '@/lib/producao/qualificacaoFaltando';

const ESTADOS_CIVIS: EstadoCivil[] = ['Solteiro(a)', 'Casado(a)', 'Divorciado(a)', 'Viúvo(a)', 'União Estável'];

/** Na revisão do documento: quem assina e está sem RG, estado civil, endereço… Os campos abrem aqui
 *  mesmo e gravam no cadastro (ou no trabalho, quando a pessoa só existe nele). */
export function CompletarQualificacao({ trabalho, cliente, clientes, tipo, onSalvo }: {
  trabalho: Process; cliente: Client | undefined; clientes: Client[]; tipo: TipoDocumentoTecnico; onSalvo: () => void;
}) {
  const [oculto, setOculto] = useState(false);
  const pessoas = pessoasIncompletas(trabalho, cliente, clientes, tipo);
  if (oculto || pessoas.length === 0) return null;

  return (
    <section className="no-print rounded-[12px] border border-tone-yellow-fg/25 bg-tone-yellow-bg/60 px-4 py-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-[16px] font-bold text-foreground">
            {pessoas.length === 1 ? 'Falta completar quem assina' : `Falta completar ${pessoas.length} pessoas que assinam`}
          </h2>
          <p className="text-[14px] text-muted-foreground">Sem isso a qualificação sai incompleta no documento. O que você preencher aqui fica gravado no cadastro.</p>
        </div>
        <Botao pequeno onClick={() => setOculto(true)}>Agora não</Botao>
      </div>
      {pessoas.map(p => (
        <FormPessoa key={p.chave} pessoa={p} trabalho={trabalho} clientes={clientes} onSalvo={onSalvo} />
      ))}
    </section>
  );
}

function FormPessoa({ pessoa, trabalho, clientes, onSalvo }: { pessoa: PessoaIncompleta; trabalho: Process; clientes: Client[]; onSalvo: () => void }) {
  const [v, setV] = useState<ValoresQualificacao>({});
  const muda = (campo: keyof ValoresQualificacao) => (e: { target: { value: string } }) => setV(x => ({ ...x, [campo]: e.target.value }));
  const pede = (c: PessoaIncompleta['faltando'][number]) => pessoa.faltando.includes(c);
  const estadoCivil = (v.estadoCivil || pessoa.estadoCivil) as EstadoCivil | undefined;
  const pedeConjuge = pede('conjugeNome') || (pede('estadoCivil') && precisaQualificarConjuge(estadoCivil));
  const enderecoEmPartes = pessoa.fonte.tipo === 'cliente';
  const algo = Object.values(v).some(x => !!x && String(x).trim());

  function salvar() {
    if (pessoa.fonte.tipo === 'cliente') {
      const id = pessoa.fonte.clienteId;
      const c = clientes.find(x => x.id === id);
      if (!c) { toast.error('Cadastro não encontrado.'); return; }
      updateClient(clienteComQualificacao(c, v));
    } else {
      updateProcess(trabalhoComQualificacao(trabalho, pessoa.fonte.indice, v));
    }
    toast.success(`Dados de ${pessoa.nome} gravados.`);
    setV({});
    onSalvo();
  }

  return (
    <div className="rounded-[10px] bg-card border border-border px-4 py-3.5 flex flex-col gap-3">
      <div className="flex items-center gap-2 min-w-0">
        <UserRound className="w-4 h-4 text-muted-foreground shrink-0" />
        <span className="text-[15px] font-semibold truncate">{pessoa.nome}</span>
        <span className="text-[13px] text-tone-yellow-fg truncate">Falta: {pessoa.faltando.map(c => ROTULO_CAMPO[c].toLowerCase()).join(', ')}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {pede('nacionalidade') && (
          <Campo rotulo="Nacionalidade"><input className={CAMPO} value={v.nacionalidade || ''} onChange={muda('nacionalidade')} placeholder="brasileiro(a)" /></Campo>
        )}
        {pede('estadoCivil') && (
          <Campo rotulo="Estado civil">
            <select className={CAMPO} value={v.estadoCivil || ''} onChange={muda('estadoCivil')}>
              <option value="">Escolha</option>
              {ESTADOS_CIVIS.map(e => <option key={e} value={e}>{e}</option>)}
            </select>
          </Campo>
        )}
        {pedeConjuge && (
          <Campo rotulo="Nome do cônjuge"><input className={CAMPO} value={v.conjugeNome || ''} onChange={muda('conjugeNome')} /></Campo>
        )}
        {pede('profissao') && (
          <Campo rotulo="Profissão"><input className={CAMPO} value={v.profissao || ''} onChange={muda('profissao')} /></Campo>
        )}
        {pede('rg') && (
          <Campo rotulo="RG"><input className={CAMPO} value={v.rg || ''} onChange={muda('rg')} placeholder="Número e órgão, ex.: 1234567 SSP/GO" /></Campo>
        )}
        {pede('endereco') && !enderecoEmPartes && (
          <Campo rotulo="Endereço" className="sm:col-span-2"><input className={CAMPO} value={v.endereco || ''} onChange={muda('endereco')} placeholder="Rua, número, bairro, cidade/UF" /></Campo>
        )}
        {pede('endereco') && enderecoEmPartes && (
          <>
            <Campo rotulo="Rua e número" className="sm:col-span-2"><input className={CAMPO} value={v.rua || ''} onChange={muda('rua')} /></Campo>
            <Campo rotulo="Bairro"><input className={CAMPO} value={v.bairro || ''} onChange={muda('bairro')} /></Campo>
            <div className="grid grid-cols-[1fr_88px] gap-3">
              <Campo rotulo="Cidade"><input className={CAMPO} value={v.cidade || ''} onChange={muda('cidade')} /></Campo>
              <Campo rotulo="UF"><input className={CAMPO} value={v.estado || ''} onChange={muda('estado')} maxLength={2} /></Campo>
            </div>
          </>
        )}
      </div>
      <div className="flex justify-end">
        <Botao variante="primario" pequeno disabled={!algo} onClick={salvar}>Gravar e atualizar o documento</Botao>
      </div>
    </div>
  );
}
