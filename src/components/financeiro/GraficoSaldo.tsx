import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';

/** Valor curto no eixo: R$ 30 mil, R$ 1,2 mi. */
const eixo = (v: number) => {
  const a = Math.abs(v);
  if (a >= 1_000_000) return `R$ ${(v / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;
  if (a >= 1_000) return `R$ ${Math.round(v / 1_000)} mil`;
  return `R$ ${Math.round(v)}`;
};

/** Gráfico do saldo projetado (Resumo do Financeiro). Fica num arquivo próprio para a biblioteca de
 *  gráficos (cerca de 400 KB) só ser baixada quando a pessoa abre a análise do caixa. */
export default function GraficoSaldo({ pontos, formatar }: { pontos: { date: string; saldo: number }[]; formatar: (v: number) => string }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={pontos} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
        <defs>
          <linearGradient id="saldoFillVG" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.22} />
            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
        <XAxis dataKey="date" tick={{ fontSize: 13 }} axisLine={false} tickLine={false} />
        <YAxis width={76} tick={{ fontSize: 13 }} axisLine={false} tickLine={false} tickFormatter={eixo} />
        <ReferenceLine y={0} stroke="hsl(var(--destructive))" strokeDasharray="4 4" />
        <Tooltip formatter={(value: number) => [formatar(value), 'Saldo projetado']} contentStyle={{ borderRadius: '10px', border: '1px solid hsl(var(--border))', fontSize: '14px' }} />
        <Area type="monotone" dataKey="saldo" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#saldoFillVG)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}
