import { defineConfig, devices } from '@playwright/test';

/**
 * Testes de ponta a ponta (fase H). Rodam contra o servidor de desenvolvimento (porta 8080),
 * reaproveitando o que já estiver aberto. Os testes de e2e/publico.spec.ts não entram em conta
 * nem gravam nada. Os fluxos com login (e2e/fluxo.spec.ts) só rodam com E2E_EMAIL e E2E_SENHA
 * de uma conta de TESTE, num projeto Supabase de teste — nunca a produção.
 */
// E2E_NAVEGADOR=chrome (ou msedge) usa o navegador instalado no computador, sem baixar o do Playwright.
const canal = process.env.E2E_NAVEGADOR ? { channel: process.env.E2E_NAVEGADOR } : {};

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  // O servidor de desenvolvimento compila sob demanda: poucos navegadores ao mesmo tempo.
  workers: 2,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_URL || 'http://localhost:8080',
    trace: 'retain-on-failure',
    locale: 'pt-BR',
    // O service worker recarrega a página quando assume e derruba a navegação do teste.
    serviceWorkers: 'block',
    navigationTimeout: 45_000,
  },
  projects: [
    { name: 'computador', use: { ...devices['Desktop Chrome'], ...canal } },
    { name: 'celular', use: { ...devices['Pixel 7'], ...canal } },
  ],
  webServer: process.env.E2E_URL ? undefined : {
    command: 'npm run dev',
    url: 'http://localhost:8080',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
