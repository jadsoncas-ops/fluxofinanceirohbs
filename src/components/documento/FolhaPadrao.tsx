import { createContext, useContext, type CSSProperties, type ReactNode } from 'react';
import type { CompanyConfig } from '@/lib/types';
import logoPadrao from '@/assets/logo-jadson-castro.png';
import { useAuth } from '@/hooks/useAuth';
import { usaMarcaPadraoHbs } from '@/lib/empresa';

/**
 * Folha padrão dos documentos com a marca da empresa: o mesmo cabeçalho, rodapé e cor
 * em todos. Cada documento só fornece o título e o miolo. Os documentos de cartório
 * (convenção, instituição, requerimentos) não usam a marca, de propósito.
 */

/** Cor da marca aplicada à folha (linha do cabeçalho, destaques). Sem cor válida, fica o padrão. */
export function estiloDaMarca(config: CompanyConfig): CSSProperties | undefined {
  const cor = config.corPrimaria?.trim();
  if (!cor || !/^#[0-9a-fA-F]{6}$/.test(cor)) return undefined;
  return { '--doc-accent': cor, '--doc-accent-soft': `${cor}1A` } as CSSProperties;
}

/** Número e versão do documento salvo, fornecidos pela tela que mostra o documento. */
export const IdentificacaoDocumento = createContext<{ numero?: string; versao?: string } | undefined>(undefined);

const ESPACO = ' ';

export function CabecalhoDocumento({ config, direita, children }: { config: CompanyConfig; direita?: ReactNode; children: ReactNode }) {
  const nome = config.nomeFantasia || config.razaoSocial || 'Logo da empresa';
  const ident = useContext(IdentificacaoDocumento);
  const { profile } = useAuth();
  const logo = config.logoUrl || (usaMarcaPadraoHbs(profile?.empresa_id) ? logoPadrao : null);
  const versao = ident?.versao && ident.versao !== '1' ? ` · v${ident.versao}` : '';
  return (
    <div className="documento-header">
      {logo ? <img src={logo} alt={nome} className="documento-logo" /> : <span className="documento-logo-texto">{nome}</span>}
      <div style={{ flex: 1, textAlign: 'center' }}>{children}</div>
      <div className="kicker" style={{ textAlign: 'right' }}>
        {ident?.numero && <div className="doc-identificacao">{ident.numero}{versao}</div>}
        {direita ?? (ident?.numero ? null : <span className="doc-identificacao">{ESPACO}</span>)}
      </div>
    </div>
  );
}

export function RodapeDocumento({ config }: { config: CompanyConfig }) {
  const nome = config.nomeFantasia || config.razaoSocial;
  const identificacao = [nome, config.cnpj && `CNPJ ${config.cnpj}`].filter(Boolean).join(' · ');
  const contato = [config.telefone, config.email, config.site].filter(Boolean).join(' | ');
  return (
    <div className="documento-footer">
      {identificacao && <div>{identificacao}</div>}
      {config.endereco && <div>{config.endereco}</div>}
      {contato && <div>{contato}</div>}
      {config.numeracaoDocumentos && <div>{config.numeracaoDocumentos}</div>}
    </div>
  );
}
