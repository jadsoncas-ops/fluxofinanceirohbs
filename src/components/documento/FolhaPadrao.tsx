import type { CSSProperties, ReactNode } from 'react';
import type { CompanyConfig } from '@/lib/types';
import logoPadrao from '@/assets/logo-jadson-castro.png';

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

export function CabecalhoDocumento({ config, direita, children }: { config: CompanyConfig; direita?: ReactNode; children: ReactNode }) {
  const nome = config.nomeFantasia || config.razaoSocial || 'Logo da empresa';
  return (
    <div className="documento-header">
      <img src={config.logoUrl || logoPadrao} alt={nome} className="documento-logo" />
      <div style={{ flex: 1, textAlign: 'center' }}>{children}</div>
      <div className="kicker">{direita ?? ' '}</div>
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
