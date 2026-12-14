import { Process, TipoDocumentoTecnico } from '@/lib/types';
import { buscarTemplate } from '@/lib/producao/registry';
import { calcularQuadroFracao } from '@/lib/producao/fracaoIdeal';

/** Revisão automática antes de gerar: confere o que costuma dar exigência na prefeitura/cartório
 *  (CPF errado, soma das frações que não fecha, unidade sem área…). Regras fixas, sem IA — o
 *  resultado é sempre o mesmo pros mesmos dados. */
export interface PontoRevisao {
  nivel: 'erro' | 'aviso';
  texto: string;
}

export function cpfValido(cpf: string): boolean {
  const d = cpf.replace(/\D/g, '');
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const digito = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += parseInt(d[i], 10) * (n + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return digito(9) === parseInt(d[9], 10) && digito(10) === parseInt(d[10], 10);
}

// Documentos que dependem das unidades e da fração ideal.
const USA_UNIDADES: TipoDocumentoTecnico[] = ['memorial', 'abnt', 'instituicao', 'convencao', 'instituicao_simplificada', 'laudo'];
const USA_FRACAO: TipoDocumentoTecnico[] = ['memorial', 'abnt', 'instituicao', 'convencao', 'instituicao_simplificada'];
const USA_ART: TipoDocumentoTecnico[] = ['memorial', 'abnt', 'laudo'];

const fmt = (n: number, casas = 2) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

export function revisarDocumento(trabalho: Process, tipo: TipoDocumentoTecnico): PontoRevisao[] {
  const pontos: PontoRevisao[] = [];
  const t = trabalho.tecnico;
  const units = t?.units || [];

  // Requisitos do próprio gerador (registry.ts).
  try {
    buscarTemplate(tipo).requisitos(trabalho).filter(r => !r.ok).forEach(r => {
      pontos.push({ nivel: r.nivel === 'bloqueante' ? 'erro' : 'aviso', texto: `Falta: ${r.label.toLowerCase()}.` });
    });
  } catch { /* tipo desconhecido — sem requisitos */ }

  if (!trabalho.endereco?.trim()) pontos.push({ nivel: 'aviso', texto: 'Endereço do imóvel em branco.' });
  if (USA_ART.includes(tipo) && !t?.art?.trim()) pontos.push({ nivel: 'aviso', texto: 'Número da ART/RRT em branco.' });

  (t?.proprietariosGerais || []).forEach(p => {
    if (!p.nome?.trim()) pontos.push({ nivel: 'erro', texto: `Proprietário sem nome (CPF ${p.cpf || '—'}).` });
    if (!cpfValido(p.cpf || '')) pontos.push({ nivel: 'erro', texto: `CPF inválido para ${p.nome || 'proprietário'}: ${p.cpf || 'em branco'}.` });
  });

  if (USA_UNIDADES.includes(tipo) && units.length > 0) {
    const nomes = new Map<string, number>();
    units.forEach(u => {
      const rotulo = u.nome?.trim() || 'Unidade sem nome';
      if (!u.nome?.trim()) pontos.push({ nivel: 'erro', texto: 'Há uma unidade sem nome.' });
      if (!u.pavimento?.trim()) pontos.push({ nivel: 'aviso', texto: `${rotulo}: pavimento em branco.` });
      if (u.autonoma !== false && !(u.areaPrivativa > 0)) pontos.push({ nivel: 'erro', texto: `${rotulo}: área privativa zerada.` });
      const chave = (u.nome || '').trim().toLowerCase();
      if (chave) nomes.set(chave, (nomes.get(chave) || 0) + 1);
    });
    nomes.forEach((qtd, nome) => {
      if (qtd > 1) pontos.push({ nivel: 'erro', texto: `Nome de unidade repetido: "${units.find(u => u.nome.trim().toLowerCase() === nome)?.nome}" aparece ${qtd} vezes.` });
    });
    const comInscricao = units.filter(u => u.inscricao?.trim()).length;
    if (comInscricao > 0 && comInscricao < units.length) {
      pontos.push({ nivel: 'aviso', texto: `Inscrição municipal preenchida em ${comInscricao} de ${units.length} unidades.` });
    }
  }

  // Ajustes manuais no quadro podem fazer a fração não fechar em 100% / na área do terreno.
  if (USA_FRACAO.includes(tipo) && units.length > 0 && !t?.semFracao) {
    const overrides = t?.quadroFracaoOverrides || {};
    const linhas = calcularQuadroFracao(units, t?.terreno || 0);
    const somaPct = linhas.reduce((s, l) => s + (overrides[l.unidade.id]?.fracaoPct ?? l.fracaoPct), 0);
    if (Math.abs(somaPct - 100) > 0.005) pontos.push({ nivel: 'erro', texto: `As frações ideais somam ${fmt(somaPct)}%, não 100%. Confira os ajustes manuais do quadro.` });
    if (t?.terreno) {
      const somaM2 = linhas.reduce((s, l) => s + (overrides[l.unidade.id]?.fracaoM2 ?? l.fracaoM2), 0);
      if (Math.abs(somaM2 - t.terreno) > 0.005) pontos.push({ nivel: 'erro', texto: `As frações em m² somam ${fmt(somaM2, 4)} m², mas o terreno tem ${fmt(t.terreno)} m².` });
    }
  }

  return pontos;
}
