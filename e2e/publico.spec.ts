import { expect, test } from '@playwright/test';

// Telas abertas ao público. Nenhum teste aqui envia formulário nem cria dados.

test('quem não entrou vai para o login', async ({ page }) => {
  await page.goto('/clientes');
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('button', { name: /entrar/i })).toBeVisible();
});

test('login leva ao cadastro, aos termos e à privacidade', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('link', { name: 'Termos de uso' })).toBeVisible();
  await page.getByRole('link', { name: /criar conta/i }).click();
  await expect(page).toHaveURL(/\/cadastro/);
  await expect(page.getByRole('heading', { name: 'Criar conta' })).toBeVisible();
});

test('cadastro exige aceitar os termos', async ({ page }) => {
  await page.goto('/cadastro');
  const aceite = page.getByRole('checkbox');
  await expect(aceite).toBeVisible();
  await expect(aceite).not.toBeChecked();
  await expect(aceite).toHaveAttribute('required', '');
  await page.getByRole('tab', { name: 'Tenho um convite' }).click();
  await expect(page.getByText('Código de convite')).toBeVisible();
});

test('termos e política abrem sem login', async ({ page }) => {
  await page.goto('/termos');
  await expect(page.getByRole('heading', { name: 'Termos de uso' })).toBeVisible();
  await expect(page.getByText(/rascunhos até serem aprovados/)).toBeVisible();
  await page.goto('/privacidade');
  await expect(page.getByRole('heading', { name: 'Política de privacidade' })).toBeVisible();
  await expect(page.getByText(/operadora/).first()).toBeVisible();
});

test('esqueci a senha abre o formulário', async ({ page }) => {
  await page.goto('/esqueci-senha');
  await expect(page.getByRole('textbox').first()).toBeVisible();
});
