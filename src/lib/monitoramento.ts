/**
 * Monitoramento de erros (fase H). Desligado até existir VITE_SENTRY_DSN no ambiente: sem a
 * chave, nada é carregado nem enviado. Com a chave, os erros chegam ao Sentry com a empresa
 * (id, sem nome) e a tela, e NUNCA com dados pessoais: e-mail, CPF/CNPJ, telefone e valores
 * são apagados do texto antes do envio, e não vão usuário, cookies nem corpo de requisições.
 */
type Sentry = typeof import('@sentry/react');

const DSN = import.meta.env.VITE_SENTRY_DSN as string | undefined;
let sentry: Sentry | null = null;
let empresaPendente: string | null = null;

/** Tira do texto o que pode identificar uma pessoa. */
export function limparTexto(v: string): string {
  return v
    .replace(/[^\s@"'<>]+@[^\s@"'<>]+\.[a-z]{2,}/gi, '[e-mail]')
    .replace(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g, '[cnpj]')
    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[cpf]')
    .replace(/\(?\b\d{2}\)?\s?9?\d{4}-?\d{4}\b/g, '[telefone]')
    .replace(/R\$\s?[\d.,]+/g, 'R$ [valor]')
    .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[token]');
}

function limparUrl(url?: string): string | undefined {
  return url?.split(/[?#]/)[0];
}

export async function iniciarMonitoramento(): Promise<void> {
  if (!DSN || sentry) return;
  const S = await import('@sentry/react');
  S.init({
    dsn: DSN,
    environment: import.meta.env.MODE,
    sendDefaultPii: false,
    tracesSampleRate: 0,
    // Console e corpo de requisições podem ter dados de clientes: fora.
    beforeBreadcrumb(b) {
      if (b.category === 'console' || b.category === 'ui.input') return null;
      if (b.data?.url) b.data.url = limparUrl(String(b.data.url));
      if (b.message) b.message = limparTexto(b.message);
      return b;
    },
    beforeSend(evento) {
      delete evento.user;
      delete evento.extra;
      if (evento.request) evento.request = { url: limparUrl(evento.request.url) };
      if (evento.message) evento.message = limparTexto(evento.message);
      evento.exception?.values?.forEach(e => { if (e.value) e.value = limparTexto(e.value); });
      return evento;
    },
  });
  sentry = S;
  if (empresaPendente) S.setTag('empresa_id', empresaPendente);
}

/** A empresa vai como etiqueta (id), para saber quem foi afetado sem expor nome. */
export function marcarEmpresaNoMonitoramento(empresaId: string | null | undefined): void {
  empresaPendente = empresaId ?? null;
  sentry?.setTag('empresa_id', empresaPendente ?? 'sem-empresa');
}

export function registrarErro(erro: unknown, onde?: string): void {
  if (!sentry) return;
  sentry.withScope(scope => {
    if (onde) scope.setTag('onde', onde);
    scope.setTag('tela', window.location.pathname.replace(/[0-9a-f-]{36}/gi, ':id'));
    sentry!.captureException(erro instanceof Error ? erro : new Error(limparTexto(String((erro as { message?: string })?.message ?? erro))));
  });
}
