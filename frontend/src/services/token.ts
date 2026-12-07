const CHAVE_TOKEN = 'chamados.token'

export function obterToken(): string | null {
  try {
    return localStorage.getItem(CHAVE_TOKEN)
  } catch {
    return null
  }
}

export function definirToken(token: string): void {
  try {
    localStorage.setItem(CHAVE_TOKEN, token)
  } catch {
    // localStorage indisponível (modo privado, storage bloqueado) — segue só em memória
  }
}

// O evento "storage" só dispara nas outras abas: é assim que um logout derruba todas elas.
export function aoSairEmOutraAba(acao: () => void): void {
  window.addEventListener('storage', (evento) => {
    if (evento.key === CHAVE_TOKEN && !evento.newValue) acao()
  })
}

export function limparToken(): void {
  try {
    localStorage.removeItem(CHAVE_TOKEN)
  } catch {
    // ignora
  }
}
