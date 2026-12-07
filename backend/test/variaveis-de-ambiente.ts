// Os testes e2e usam um banco próprio, para nunca apagar os dados do banco de desenvolvimento.
process.env.DATABASE_URL ??= 'postgresql://postgres:postgres@localhost:5432/chamados_teste';
process.env.JWT_SECRET ??= 'segredo-dos-testes';
// Os testes fazem muitos logins seguidos; o limite real é testado em seguranca.e2e-spec.ts.
process.env.LIMITE_LOGIN_POR_MINUTO ??= '1000';
