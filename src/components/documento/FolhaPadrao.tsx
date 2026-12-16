import { createContext, useContext, type ReactNode } from 'react';
import type { CompanyConfig } from '@/lib/types';
import logoPadrao from '@/assets/logo-jadson-castro.png';
import { useAuth } from '@/hooks/useAuth';
import { getCompanyConfig } from '@/lib/storage';
import { usaMarcaPadraoHbs } from '@/lib/empresa';
import type { ConjugeAssinatura } from '@/lib/producao/documentoShared';
import { DocumentoBase, type DocumentoBaseProps, type Empresa, type LinhaIdentificacao, type Signatario } from './DocumentoBase';

/**
 * Liga o modelo único (DocumentoBase) aos dados do sistema: empresa de Configurações, número e
 * versão do documento salvo. Todos os documentos, inclusive os de cartório, usam esta folha.
 */

/** Número e versão do documento salvo, fornecidos pela tela que mostra o documento. */
export const IdentificacaoDocumento = createContext<{ numero?: string; versao?: string } | undefined>(undefined);

/** Cor da marca usada nos filetes. Sem cor válida, fica o padrão do modelo. */
export function corDaMarca(config: CompanyConfig): string | undefined {
  const cor = config.corPrimaria?.trim();
  return cor && /^#[0-9a-fA-F]{6}$/.test(cor) ? cor : undefined;
}

export function empresaDoDocumento(config: CompanyConfig, logoReserva?: string): Empresa {
  return {
    nome: config.razaoSocial || config.nomeFantasia || 'Nome da empresa',
    cnpj: config.cnpj,
    endereco: config.endereco,
    contato: [config.telefone, config.email, config.site, config.numeracaoDocumentos].filter(Boolean).join(' · '),
    logoUrl: config.logoUrl || logoReserva,
    corMarca: corDaMarca(config),
  };
}

type Props = Omit<DocumentoBaseProps, 'empresa' | 'numero' | 'versao' | 'emissao'> & {
  /** Sem isto, usa a empresa de Configurações. */
  config?: CompanyConfig;
  numero?: string;
  emissao?: string;
};

export function DocumentoPadrao({ config = getCompanyConfig(), ...resto }: Props) {
  const ident = useContext(IdentificacaoDocumento);
  const { profile } = useAuth();
  return (
    <DocumentoBase
      numero={ident?.numero}
      versao={ident?.versao}
      emissao={new Date().toLocaleDateString('pt-BR')}
      {...resto}
      empresa={empresaDoDocumento(config, usaMarcaPadraoHbs(profile?.empresa_id) ? logoPadrao : undefined)}
    />
  );
}

/** Formulário do documento: fica acima da folha e não é impresso. */
export function PainelEdicao({ children }: { children: ReactNode }) {
  return <div className="no-print w-full max-w-[210mm] mx-auto mb-6 flex flex-col gap-3 rounded-[10px] border border-border bg-bg-header p-4">{children}</div>;
}

/* ---------- Identificação e assinaturas comuns ---------- */

/** Nome em negrito e o resto da qualificação como veio (o texto já começa pelo nome). */
export function Pessoa({ nome, detalhe, qualificacao }: { nome?: string; detalhe?: string; qualificacao?: string }) {
  if (qualificacao) {
    const fim = qualificacao.indexOf(',');
    const corte = fim > 0 ? fim : qualificacao.length;
    return <div className="sd-pessoa"><strong>{qualificacao.slice(0, corte)}</strong>{qualificacao.slice(corte)}</div>;
  }
  return <div className="sd-pessoa"><strong>{nome}</strong>{detalhe ? ` · ${detalhe}` : ''}</div>;
}

export function linhaImovel(endereco?: string, matricula?: string, cartorio?: string): LinhaIdentificacao {
  const registro = matricula ? `Matrícula nº ${matricula}${cartorio ? ` · ${cartorio}` : ''}` : '';
  return { rotulo: 'Imóvel', conteudo: [endereco || '(endereço a preencher)', registro].filter(Boolean).join(' · ') };
}

export function papelResponsavel(config: CompanyConfig, art?: string): string {
  return [config.responsavelTitulo, config.responsavelCrea, art && `ART nº ${art}`].filter(Boolean).join(' · ') || 'Responsável técnico';
}

const nomeResponsavel = (config: CompanyConfig) => config.responsavelNome || '(configure em Configurações)';

export function linhaResponsavel(config: CompanyConfig, art?: string): LinhaIdentificacao {
  return { rotulo: 'Responsável técnico', conteudo: <Pessoa nome={nomeResponsavel(config)} detalhe={papelResponsavel(config, art)} /> };
}

export function assinaturaResponsavel(config: CompanyConfig, art?: string): Signatario {
  return { nome: nomeResponsavel(config), papel: papelResponsavel(config, art) };
}

type Titular = { nome: string; cpf?: string; conjuge?: ConjugeAssinatura; unidades?: string };

/** Uma assinatura por titular, com a do cônjuge antes quando ele também assina. */
export function assinaturasTitulares(titulares: Titular[], papel: string): Signatario[] {
  if (titulares.length === 0) return [{ nome: '(a preencher)', papel }];
  return titulares.flatMap(t => {
    const nome = t.nome || '(a preencher)';
    const titular: Signatario = { nome, papel: [papel, t.cpf ? `CPF/CNPJ ${t.cpf}` : '(CPF/CNPJ não informado)', t.unidades].filter(Boolean).join(' · ') };
    if (!t.conjuge) return [titular];
    return [{ nome: t.conjuge.nome, papel: `Cônjuge de ${nome} · ${t.conjuge.cpf ? `CPF ${t.conjuge.cpf}` : '(CPF não informado)'}` }, titular];
  });
}

/** Resumo das partes quando a qualificação completa já está no texto do documento. */
export function listaTitulares(titulares: Titular[]): ReactNode {
  if (titulares.length === 0) return '(a preencher)';
  return titulares.map((t, i) => <Pessoa key={i} nome={t.nome || '(a preencher)'} detalhe={t.cpf ? `CPF/CNPJ ${t.cpf}` : undefined} />);
}

const plural = (n: number, um: string, varios: string) => (n > 1 ? varios : um);
export const rotuloProprietarios = (n: number) => plural(n, 'Proprietário(a)', 'Proprietários');
export const rotuloRequerentes = (n: number) => plural(n, 'Requerente', 'Requerentes');
