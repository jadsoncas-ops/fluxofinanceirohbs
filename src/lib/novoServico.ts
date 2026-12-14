/** Contas do "Novo serviço" (NovoServicoWizard): valor digitado, datas e divisão em parcelas. */

export function hojeIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Mesmo dia do mês, `n` meses depois (31/01 + 1 mês = 28/02 ou 29/02, sem pular pra março). */
export function somarMeses(iso: string, n: number) {
  const [a, m, d] = iso.split('-').map(Number);
  const alvo = new Date(a, m - 1 + n, 1);
  const ultimoDia = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate();
  alvo.setDate(Math.min(d, ultimoDia));
  return `${alvo.getFullYear()}-${String(alvo.getMonth() + 1).padStart(2, '0')}-${String(alvo.getDate()).padStart(2, '0')}`;
}

/** Valor digitado no padrão brasileiro ("1.500,50") ou com ponto ("1500.50"). */
export function lerValor(txt: string) {
  const limpo = txt.replace(/[^\d,.]/g, '');
  // Com vírgula: '1.500,50'. Sem vírgula, ponto seguido de 3 dígitos é milhar ('3.000'); senão é decimal ('2500.75').
  const n = limpo.includes(',')
    ? Number(limpo.replace(/\./g, '').replace(',', '.'))
    : /^\d{1,3}(\.\d{3})+$/.test(limpo) ? Number(limpo.replace(/\./g, '')) : Number(limpo);
  return Number.isFinite(n) ? n : 0;
}

export function dividirParcelas(total: number, n: number, primeira: string) {
  const cada = Math.floor((total / n) * 100) / 100;
  return Array.from({ length: n }, (_, i) => ({
    data: somarMeses(primeira, i),
    valor: i === n - 1 ? Math.round((total - cada * (n - 1)) * 100) / 100 : cada,
  }));
}
