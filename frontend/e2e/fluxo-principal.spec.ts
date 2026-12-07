import { expect, test, type Page } from '@playwright/test'

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@local.dev'
const ADMIN_SENHA = process.env.E2E_ADMIN_SENHA || 'admin123'

async function entrar(pagina: Page, email: string, senha: string) {
  await pagina.goto('/login')
  await pagina.getByLabel('E-mail').fill(email)
  await pagina.locator('#senha').fill(senha)
  await pagina.getByRole('button', { name: 'Entrar' }).click()
  await expect(pagina).toHaveURL('/')
}

// Fluxo principal do sistema: o usuário abre um chamado e o atendente responde.
test('usuário abre um chamado e vê a resposta do atendente em tempo real', async ({ browser }) => {
  const sufixo = Date.now()
  const email = `usuario${sufixo}@teste.dev`
  const titulo = `Computador não liga ${sufixo}`

  const usuario = await (await browser.newContext()).newPage()
  await usuario.goto('/registrar')
  await usuario.getByLabel('Nome').fill('Usuário de Teste')
  await usuario.getByLabel('E-mail').fill(email)
  await usuario.locator('#senha').fill('senha123')
  await usuario.getByRole('button', { name: 'Criar conta' }).click()
  await expect(usuario).toHaveURL('/')

  await usuario.goto('/chamados/novo')
  await expect(usuario.getByText('Prioridade')).toHaveCount(0)
  await usuario.getByLabel('Título').fill(titulo)
  await usuario.getByLabel('Descrição').fill('Apertei o botão e nada acontece.')
  await usuario.getByRole('button', { name: 'Criar chamado' }).click()
  await expect(usuario).toHaveURL(/\/chamados\/\d+$/)
  await expect(usuario.getByRole('heading', { name: titulo })).toBeVisible()
  const enderecoDoChamado = new URL(usuario.url()).pathname

  const atendente = await (await browser.newContext()).newPage()
  await entrar(atendente, ADMIN_EMAIL, ADMIN_SENHA)
  await atendente.goto(enderecoDoChamado)
  await expect(atendente.getByRole('heading', { name: titulo })).toBeVisible()

  await atendente.locator('#status').click()
  await atendente.getByRole('option', { name: 'Em andamento' }).click()
  await expect(atendente.getByText('Chamado atualizado')).toBeVisible()

  await atendente.locator('#prioridade').click()
  await atendente.getByRole('option', { name: 'Alta' }).click()
  await expect(atendente.locator('#prioridade')).toHaveText('Alta')

  await atendente.getByLabel('Comentário').fill('Já estamos verificando, aguarde.')
  await atendente.getByRole('button', { name: 'Comentar' }).click()
  await expect(atendente.getByText('Já estamos verificando, aguarde.')).toBeVisible()

  // Sem recarregar a página: o comentário chega ao usuário em tempo real (SSE).
  await expect(usuario.getByText('Novo comentário')).toBeVisible()
  await expect(usuario.getByText('Já estamos verificando, aguarde.')).toBeVisible()
  await expect(usuario.getByText('Em andamento').first()).toBeVisible()
})

test('visitante sem sessão é mandado para o login', async ({ page }) => {
  await page.goto('/chamados/novo')
  await expect(page).toHaveURL(/\/login\?redirecionar=/)
})

test('sair em uma aba encerra a sessão nas outras e invalida o token', async ({ browser }) => {
  const contexto = await browser.newContext()
  const aba1 = await contexto.newPage()
  await entrar(aba1, ADMIN_EMAIL, ADMIN_SENHA)
  const token = await aba1.evaluate(() => localStorage.getItem('chamados.token'))

  const aba2 = await contexto.newPage()
  await aba2.goto('/')
  await expect(aba2.locator('[aria-controls="menu-usuario"]')).toBeVisible()

  await aba1.locator('[aria-controls="menu-usuario"]').click()
  await aba1.getByRole('menuitem', { name: 'Sair' }).click()
  await expect(aba1).toHaveURL(/\/login/)
  await expect(aba2).toHaveURL(/\/login/)

  const resposta = await aba1.request.get('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } })
  expect(resposta.status()).toBe(401)
})
