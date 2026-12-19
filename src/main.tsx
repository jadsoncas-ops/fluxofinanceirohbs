import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App.tsx";
import { ErrorBoundary } from "./components/ErrorBoundary.tsx";
import { iniciarMonitoramento, registrarErro } from "./lib/monitoramento";
import { ligarDemonstracaoSePedida, travarBancoNaDemonstracao } from "./lib/demo/modo";
// Mantém o repasse de cada parcela igual à regra do trabalho (escuta as mudanças de parcela).
import "./lib/financeiro/repasseSync";
import "./index.css";
import "./styles/documento-print.css";
import "./styles/documento-base.css";
import "./styles/print-fix.css";

// Demonstração (/demo): trava o banco antes de qualquer tela começar a ler ou gravar.
if (ligarDemonstracaoSePedida()) travarBancoNaDemonstracao();

// Aplica o tema antes do render pra evitar flash — o claro (azul institucional + dourado) é o
// padrão do HBS Portal 2.0; o escuro é opt-in (a escolha fica em localStorage 'theme').
if (localStorage.getItem('theme') === 'dark') {
  document.documentElement.classList.add('dark');
}

registerSW({ immediate: true });

// Monitoramento de erros: só liga com VITE_SENTRY_DSN configurada (ver src/lib/monitoramento.ts).
void iniciarMonitoramento();
window.addEventListener('unhandledrejection', e => registrarErro(e.reason, 'promessa'));

// registerType "autoUpdate" troca o Service Worker por baixo dos panos sem avisar — se isso
// acontecer com a página aberta (comum em tablet/celular, que fica com o app aberto por dias),
// o JavaScript antigo continua rodando em cima de um cache novo e quebra de formas estranhas
// (tela branca, botão que não faz nada). Recarregar uma vez assim que o novo SW assume evita isso.
if ('serviceWorker' in navigator) {
  let recarregando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (recarregando) return;
    recarregando = true;
    window.location.reload();
  });
}

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
