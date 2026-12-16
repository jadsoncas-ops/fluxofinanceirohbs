const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "16/12/2026" ou Date → "16 de dezembro de 2026". Texto em outro formato volta como veio. */
export function dataPorExtenso(data: string | Date): string {
  if (data instanceof Date) return `${data.getDate()} de ${MESES[data.getMonth()]} de ${data.getFullYear()}`;
  const m = data.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const mes = m && MESES[Number(m[2]) - 1];
  return m && mes ? `${Number(m[1])} de ${mes} de ${m[3]}` : data.trim();
}

/** "Itabuna/BA, 16 de dezembro de 2026." O cadastro guarda só a cidade: a UF só é completada para
 *  Itabuna (que os documentos sempre trataram como BA); para outra cidade, sai como foi digitada. */
export function localEData(cidade: string | undefined, data: string | Date): string {
  const c = (cidade || '').trim().replace(/[,.]+$/, '');
  const local = /^itabuna$/i.test(c) ? `${c}/BA` : c;
  return `${[local, dataPorExtenso(data)].filter(Boolean).join(', ').replace(/\.$/, '')}.`;
}
