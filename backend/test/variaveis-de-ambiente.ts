// Os testes e2e usam um banco próprio, para nunca apagar os dados do banco de desenvolvimento.
process.env.DATABASE_URL ??= 'postgresql://postgres:postgres@localhost:5432/chamados_teste';
process.env.JWT_SECRET ??= 'segredo-dos-testes';
