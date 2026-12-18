// Telefone num campo só e busca de empresa pelo CNPJ (item 9 da auditoria de usabilidade).
// O banco continua guardando o telefone como { ddd, numero }: só a tela muda.

export interface TelefoneCliente { ddd: string | null; numero: string }

/** Máscara enquanto digita: "(71) 99999-9999" (celular) ou "(71) 3333-4444" (fixo). */
export function formatarTelefone(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 11);
  if (d.length === 0) return '';
  if (d.length <= 2) return `(${d}`;
  const ddd = d.slice(0, 2);
  const resto = d.slice(2);
  if (resto.length <= 4) return `(${ddd}) ${resto}`;
  const corte = resto.length === 9 ? 5 : 4;
  return `(${ddd}) ${resto.slice(0, corte)}-${resto.slice(corte)}`;
}

/** Texto digitado -> { ddd, numero }. Com 8 ou 9 dígitos (sem DDD) guarda só o número. */
export function telefoneDeTexto(raw: string): TelefoneCliente | null {
  const d = raw.replace(/\D/g, '');
  if (!d) return null;
  if (d.length <= 9) return { ddd: null, numero: d };
  return { ddd: d.slice(0, 2), numero: d.slice(2, 11) };
}

/** { ddd, numero } -> texto com máscara, para abrir na tela. */
export function telefoneEmTexto(t?: { ddd?: string | null; numero?: string | null } | null): string {
  if (!t?.numero) return '';
  const ddd = (t.ddd || '').replace(/\D/g, '');
  const numero = t.numero.replace(/\D/g, '');
  if (!ddd) return numero.length === 9 ? `${numero.slice(0, 5)}-${numero.slice(5)}` : numero.length === 8 ? `${numero.slice(0, 4)}-${numero.slice(4)}` : numero;
  return formatarTelefone(ddd + numero);
}

/** O que a busca por CNPJ devolve para preencher o cadastro. */
export interface EmpresaPorCnpj {
  razaoSocial: string;
  nomeFantasia: string;
  telefone: string;
  cep: string;
  rua: string;
  numero: string;
  bairro: string;
  cidade: string;
  uf: string;
}

/** Converte a resposta da BrasilAPI (/api/cnpj/v1). */
export function empresaDaBrasilApi(j: Record<string, unknown>): EmpresaPorCnpj {
  const s = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
  const tipoRua = s(j.descricao_tipo_de_logradouro);
  const logradouro = s(j.logradouro);
  const rua = tipoRua && logradouro && !logradouro.toUpperCase().startsWith(tipoRua.toUpperCase()) ? `${tipoRua} ${logradouro}` : logradouro;
  const cep = s(j.cep).replace(/\D/g, '');
  return {
    razaoSocial: s(j.razao_social),
    nomeFantasia: s(j.nome_fantasia),
    telefone: formatarTelefone(s(j.ddd_telefone_1)),
    cep: cep.length === 8 ? `${cep.slice(0, 5)}-${cep.slice(5)}` : cep,
    rua: emTitulo(rua),
    numero: s(j.numero),
    bairro: emTitulo(s(j.bairro)),
    cidade: emTitulo(s(j.municipio)),
    uf: s(j.uf).toUpperCase(),
  };
}

const MINUSCULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
const ROMANO = /^(i{1,3}|iv|vi{0,3}|ix|xi{0,3}|xi?v|xx)[,.;]?$/;
/** "AVENIDA SETE DE SETEMBRO" -> "Avenida Sete de Setembro" (a Receita manda tudo em maiúsculas). */
export function emTitulo(texto: string): string {
  if (!texto || texto !== texto.toUpperCase()) return texto;
  return texto.toLowerCase().split(' ').map((p, i) => {
    if (ROMANO.test(p)) return p.toUpperCase();
    if (i > 0 && MINUSCULAS.has(p)) return p;
    return p.charAt(0).toUpperCase() + p.slice(1);
  }).join(' ');
}

/** Busca a empresa na BrasilAPI. Devolve null se o CNPJ não existe; lança erro se a busca falhou. */
export async function buscarEmpresaPorCnpj(cnpj: string): Promise<EmpresaPorCnpj | null> {
  const d = cnpj.replace(/\D/g, '');
  if (d.length !== 14) return null;
  const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${d}`);
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error(`BrasilAPI ${res.status}`);
  return empresaDaBrasilApi(await res.json());
}
