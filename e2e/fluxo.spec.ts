import { expect, test } from '@playwright/test';

/**
 * Fluxo principal com login: entrar, criar cliente, criar trabalho, abrir um documento e
 * registrar um pagamento. GRAVA DADOS: só roda com uma conta de teste num projeto Supabase de
 * teste (E2E_EMAIL, E2E_SENHA e E2E_URL apontando para o ambiente de teste).
 */
const email = process.env.E2E_EMAIL;
const senha = process.env.E2E_SENHA;
const ambienteDeTeste = !!process.env.E2E_URL && !/hbs-portal-gestao\.vercel\.app/.test(process.env.E2E_URL);

test.skip(!email || !senha || !ambienteDeTeste, 'Precisa de E2E_EMAIL, E2E_SENHA e E2E_URL de um ambiente de teste.');

test('entrar e ver o Início', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel(/e-mail/i).fill(email!);
  await page.getByLabel(/senha/i).fill(senha!);
  await page.getByRole('button', { name: /entrar/i }).click();
  await expect(page).toHaveURL(/\/$|\/primeiro-acesso/);
});

test.fixme('criar cliente, trabalho, documento e pagamento', async () => {
  // A escrever quando o ambiente de teste existir (ver docs/fase-h-produto.md).
});
