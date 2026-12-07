# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## O que é

Sistema de abertura de chamados (helpdesk) com 3 camadas, cada uma rodando no
seu próprio container/pod: **nginx** (front-end + proxy reverso de `/api/*`),
**backend** (API Node.js/NestJS + TypeScript + Prisma, com auth JWT) e
**postgres** (banco). O mesmo conjunto de imagens roda tanto via Docker
Compose (dev local) quanto via Kubernetes (Ingress na frente, HPA em nginx e
backend). É o projeto final da disciplina; o material das aulas está em
`Aulas-20261201T224232Z-1-001/` e o planejamento (personas, RF/RNF, MVP,
backlog MoSCoW) em `docs/planejamento.md`.

## Comandos comuns

### Backend (`backend/`)

```bash
cd backend
npm install
npx prisma generate              # regenera o client após mudar schema.prisma
npx prisma migrate dev --name x  # cria + aplica uma migration (precisa de Postgres acessível)
npm run dev                      # ts-node — sem hot reload, reinicie após mudar o código
npx tsc --noEmit                 # type-check
npm test                         # testes unitários (Jest, *.spec.ts ao lado do código)
npm run test:e2e                 # e2e com Supertest (test/); DATABASE_URL precisa terminar em _teste
npm run seed                     # categorias padrão + primeiro ADMIN (ADMIN_EMAIL/ADMIN_SENHA)
npm run build && npm start       # build de produção + rodar o compilado
docker compose exec backend npx prisma studio   # inspecionar dados (com a stack no ar)
```

### Frontend (`frontend/`)

```bash
cd frontend
npm install
npm run dev      # servidor do Vite com HMR
npm run build    # type-check (vue-tsc) + build de produção em dist/
npm run lint     # oxlint + eslint, ambos com --fix
npm run test:e2e # Playwright (e2e/) contra a stack no ar em :8080 (E2E_URL muda)
npm run gerar:tipos  # regenera src/types/api.d.ts do Swagger (/api/docs-json, stack no ar)
```

### Docker Compose (desenvolvimento local)

```bash
docker compose up -d --build   # subir (reconstruindo imagens)
docker compose logs -f          # logs em tempo real
docker compose down             # parar e remover containers/rede
docker compose down -v          # idem, e apagar também o volume do Postgres
```

Acesso local, sempre pela porta única do nginx: site em `http://localhost:8080`,
API em `http://localhost:8080/api/...`. Em dev o nginx faz proxy de `/` para o
servidor do Vite (porta 5173, com HMR via WebSocket) — não serve estático
nenhum nesse modo.

### Kubernetes (via cluster Kind local)

```bash
"./1 - iniciar_kubernetes.sh"  # cria/atualiza cluster Kind "fullstack", builda e carrega as imagens,
                                 # instala Metrics Server e aplica k8s/ (idempotente, pode rodar de novo)
"./2 - terminar_kubernetes.sh" # salva o banco em backups/, remove os manifests e destrói o cluster Kind
```

Ambos aceitam `KIND_CLUSTER_NAME=<nome>` para usar outro cluster. O `2` faz
`pg_dump` em `backups/k8s-<data>.sql` antes de destruir (aborta se falhar;
`SEM_BACKUP=1` pula) e o `1` sobe o Postgres antes do resto e, se o banco não
tiver `_prisma_migrations`, restaura o `backups/k8s-*.sql` mais recente antes do
backend rodar migrations/seed (`RESTAURAR_BACKUP=0` ou `BACKUP_ARQUIVO=...`).
Sem backup (máquina nova; `backups/` está no `.gitignore`) sobe vazio com o seed. Após `1 - iniciar_kubernetes.sh`,
acesse `http://localhost:8080` (o cluster Kind mapeia a NodePort 30080 do Ingress Controller
para a 8080 do host; não dá para usar junto com o Compose, que ocupa a mesma porta).

Build manual das imagens (usadas pelos manifests em `k8s/`):

```bash
docker build -f devops/nginx/Dockerfile.prod -t projeto-nginx:latest .  # builda o frontend e embute o dist/
docker build -t projeto-backend:latest ./backend --target prod
```

Validação: testes unitários do backend (`npm test`), e2e da API
(`npm run test:e2e`, Supertest), e2e da interface (Playwright), type-check
(`tsc`/`vue-tsc`), lint e a aplicação em funcionamento via Compose/k8s. O
mesmo roda no GitHub Actions (`.github/workflows/ci.yml`; o job `e2e` sobe as
imagens de produção com o `docker-compose.prod.yml`, e os manifests passam pelo
`kubeconform`); `release.yml` publica as imagens no GHCR
(`ghcr.io/<dono>/projeto-{backend,nginx}:<versão>`) e cria a GitHub Release
com tag e digest ao enviar uma tag `vX.Y.Z`; `mensagem-push.yml` só ecoa o push
(tarefas da aula 4). Branches: `main` (produção) ← `homolog` (integração) ←
`feature/*`; commits em Conventional Commits.

## Arquitetura

### Backend — módulos por domínio, não por camada técnica

`backend/src/modules/{autenticacao,usuarios,categorias,prioridades,tipos,chamados,dashboard,auditoria,eventos}/`, cada um com
`*.module.ts` → `*.controller.ts` → `*.service.ts` e `dto/` para validação de
entrada. Regras transversais ficam em `backend/src/shared/`: `PrismaService`
(única instância do client do banco, via DI), `validarVariaveisDeAmbiente` (o boot falha se
faltar `DATABASE_URL`/`JWT_SECRET`), `validacao/campos-visuais.ts` (`@IsCor`/`@IsIcone`)
e `FiltroDeErros` (registrado como `APP_FILTER`, com DI; converte exceções do Nest e
erros conhecidos do Prisma — `P2025`/`P2002`/`P2003` — em respostas
`{ status: 'error', message }` e registra 401/403 na auditoria).
`configurar-aplicacao.ts` (prefixo `/api`, `ValidationPipe`, `trust proxy`) é usado
pelo `main.ts` e pelos testes e2e, para os dois subirem a API igual.
`main.ts` chama `enableShutdownHooks()` (graceful shutdown no SIGTERM do k8s) e
as imagens de produção têm `HEALTHCHECK` em `/api/health`.

### Auth e papéis

JWT emitido em `POST /api/auth/registrar` (sempre cria papel `USUARIO`) e
`POST /api/auth/login` (200), ambos respondendo `{ accessToken, usuario }`;
`GET /api/auth/me` devolve o usuário do token (formato da aula de JWT). A
expiração vem de `JWT_EXPIRACAO` (padrão `8h`). `POST /api/auth/logout` grava
`sessaoValidaDesde` no usuário e o guard recusa tokens com `iat` anterior (o
front chama no "Sair" e as outras abas saem pelo evento `storage`). Login e
registro têm `ThrottlerGuard` (`LIMITE_LOGIN_POR_MINUTO`, padrão 5/min por IP,
em memória por réplica); o 429 vira `TENTATIVAS_EXCEDIDAS` na auditoria pelo
`FiltroDeErros`. `helmet` em `configurar-aplicacao.ts` (sem CSP/HSTS: a CSP fica
no nginx de produção, que esconde os headers repetidos do backend com
`proxy_hide_header`). Swagger só sobe com `NODE_ENV !== 'production'` ou `SWAGGER=1`. Os dois guards são globais (`APP_GUARD`), então toda
rota exige token, exceto as marcadas com `@RotaPublica()`. O
`AutenticacaoGuard` verifica o token e popula o usuário autenticado na
requisição; o `PermissaoPorPapelGuard` barra por papel (`USUARIO` | `AGENTE` |
`ADMIN`) quando a rota tem `@PermitirPapeis(...)`. Regra
de escopo dos chamados vive em `chamados.service.ts`: `USUARIO` só vê/comenta
os próprios chamados (filtro por `solicitanteId`); `AGENTE`/`ADMIN` veem
todos, e só eles podem mudar `status`/`responsavel` e definir a prioridade (o
`USUARIO` que manda `prioridadeId` ao criar/editar recebe 403; o chamado nasce
com a prioridade padrão e a equipe ajusta no `PainelAtendimento`). O primeiro `ADMIN` vem do
seed (`prisma/seed.ts`, rodado pelo entrypoint a cada boot, idempotente);
o ADMIN define os papéis dos outros em Administração → Usuários, mas não pode
mudar o próprio papel nem se excluir (regra no `usuarios.service.ts`; a UI só
trava o campo).

### Auditoria

`AuditoriaModule` é `@Global` e exporta `AuditoriaService.registrar(...)`
(nunca lança: falha ao gravar vai só para o console). O `AuditoriaInterceptor`
(`APP_INTERCEPTOR`) registra todo `POST`/`PATCH`/`PUT`/`DELETE` — a ação vem do
método, a entidade do caminho da rota, `login`/`registrar` viram
`LOGIN`/`LOGIN_FALHOU`/`REGISTRO` — e marca `req.auditado` em erro para o
filtro não duplicar. IP e user-agent vêm de um `AsyncLocalStorage`
(`contexto-requisicao.ts`, middleware em `main.ts`, com `trust proxy` só para
redes privadas). `removerCamposSensiveis` tira chaves com
`senha|password|token|secret|authorization` de qualquer `detalhes`. Tentativa de
abrir chamado alheio (`buscarOuFalhar`) gera `ACESSO_NEGADO` e responde 404.
Rota nova que muda dado já é auditada sem fazer nada; para uma descrição
melhor, adicione o recurso em `NOMES_ENTIDADE` no interceptor e em
`ROTULOS_ENTIDADE` no front.

### Tempo real (`eventos/`)

`GET /api/eventos` é um stream SSE (`@Sse()`), protegido pelo guard como as
outras rotas. `ChamadosService` chama `EventosService.publicar(...)` depois de
criar/editar/excluir/comentar/mudar status ou responsável; `publicar` faz
`pg_notify` no canal `eventos_chamados` (nunca lança). Cada réplica mantém uma
conexão `pg` própria com `LISTEN` (reconecta sozinha) e repassa o aviso aos
seus clientes — é assim que um evento gravado no pod B chega a quem está
conectado no pod A, sem Redis. O controller filtra por papel (`USUARIO` só
recebe eventos com o próprio `solicitanteId`), manda `ping` a cada 25 s e
encerra os streams no shutdown (`encerrado$`). No front, `stores/eventos.ts`
lê o stream com `fetch` (o `EventSource` não manda `Authorization`), é ligada
pelo `LayoutPrincipal` (que mostra o toast quando `autorId` não é o usuário
atual) e as views de lista/detalhe observam `eventos.ultimo` para recarregar.
Evento novo: adicione em `TipoEvento` (DTO) e em `ROTULOS_EVENTO` no front.

### Testes e2e

`backend/test/`: `preparar-banco.ts` (globalSetup) recusa banco cujo nome não
termine em `_teste`, roda `migrate deploy` e faz `TRUNCATE` de tudo;
`utilitarios.ts` sobe a API com `Test.createTestingModule` +
`configurarAplicacao`. `frontend/e2e/`: Playwright contra a stack no ar, com
dois contextos de navegador (usuário e atendente).

### Chamados, prioridades e tipos

Prioridade e tipo são tabelas (`Prioridade` com `nivel` e `padrao`,
`TipoChamado` com `cor`/`icone`), não enums: o chamado guarda `prioridadeId`
(obrigatório; sem valor usa a padrão via `PrioridadesService.idPadrao()`) e
`tipoId` (opcional, `SET NULL` ao excluir). `resolvidoEm` é preenchido quando o
status vira `RESOLVIDO`/`FECHADO` e limpo ao reabrir (base do tempo médio do
dashboard). `GET /chamados` é paginado e devolve `porStatus` calculado com os
mesmos filtros exceto `status` (os cards de resumo da fila usam isso).

Swagger em `/api/docs`. Os DTOs de entrada têm `@ApiProperty` e as respostas
são descritas por classes `*-resposta.dto.ts`; o front gera `src/types/api.d.ts`
a partir disso (`npm run gerar:tipos`) — mudou DTO/resposta, regenere e commite.

### Modelo de dados (`backend/prisma/schema.prisma`)

`Usuario` (papel, senhaHash), `Categoria`, `Chamado` (status, prioridade,
FKs para categoria/solicitante/responsavel) e `Comentario` (FK para chamado e
autor). Nomes de campo em camelCase no client Prisma, mapeados via
`@map`/`@@map` para colunas/tabelas em snake_case no Postgres (convenção
herdada do `server.js` original do mural de recados). Mudança de schema =
`npx prisma migrate dev --name <nome>`, o que gera SQL versionado em
`prisma/migrations/` — isso precisa ser commitado, não é gerado em build.

### Como as migrations chegam ao banco em cada ambiente

`backend/docker-entrypoint.sh` roda `npx prisma migrate deploy` toda vez que o
container sobe, antes de iniciar o servidor — inclusive em produção/k8s, com
múltiplas réplicas do `backend` subindo em paralelo (é seguro: é o padrão que
a própria Prisma recomenda para esse cenário, `migrate deploy` é idempotente).
Se `DATABASE_URL` não estiver definida, o entrypoint monta a partir de
`PGUSER`/`PGPASSWORD`/`PGHOST`/`PGPORT`/`PGDATABASE` (é assim que o k8s injeta
as credenciais do `postgres-secret`, já que Prisma exige uma URL única em vez
de variáveis separadas).

### nginx diverge entre dev e produção (por isso duas pastas `conf.d`)

`devops/nginx/conf.d.dev/default.conf` (copiado pela imagem de dev,
`devops/nginx/Dockerfile`, usada pelo `docker-compose`) só faz proxy: `/` vai
pro servidor de dev do Vite (`frontend:5173`, com headers de upgrade pra
WebSocket/HMR) e `/api/` vai pro `backend:3000`. `devops/nginx/conf.d.prod/default.conf`
(copiado por `devops/nginx/Dockerfile.prod`, buildado com a raiz como contexto, usado pelo k8s) serve os arquivos
estáticos do `dist/` do frontend com fallback de SPA (`try_files $uri $uri/
/index.html`, necessário pro Vue Router em modo history não quebrar num
refresh de rota profunda tipo `/chamados/5`) e também faz proxy de `/api/`
pro `backend:3000`. O front-end nunca fala direto com a API sem passar pelo
nginx (ou pelo proxy do Vite em dev, que tem o mesmo efeito).

### Frontend (`frontend/src/`)

SPA em Vue 3 + TypeScript. O código dos componentes segue o formato dos
exemplos das aulas de front (`ref`, `v-model`, `@submit.prevent`, `fetch` com
`try/catch/finally` e estados `carregando`/`erro`; ex.: `LoginForm.vue`,
`RegistroForm.vue`, `conferirSessao()` no store) — mantenha esse formato.

`main.ts` é procedural e instala nesta ordem: **Pinia primeiro** (o guard do
router usa o store), Router, PrimeVue (tema Aura), ToastService e
ConfirmationService. `stores/auth.ts` (Pinia, setup store) guarda
token/usuário, persiste o token em `localStorage` via `services/token.ts` e
expõe `iniciarSessao`, `conferirSessao` (`GET /api/auth/me`) e `sair`. Login e
registro fazem `fetch` direto (como na aula); o resto usa `services/api.ts`
(injeta o Bearer token, lança `Error` com a mensagem do backend e, em 401 com
token, limpa a sessão e recarrega em `/login`). Tipos em `types/index.ts` são
apelidos dos gerados em `types/api.d.ts`.

**Vue Router** (`router/index.ts`): rotas aninhadas por layout —
`LayoutPrincipal` (`meta.requerAuth`, topbar + menu lateral) envolve chamados e
`admin/*` (`meta.papeis: ['ADMIN']`); `LayoutAutenticacao`
(`meta.somenteVisitante`) envolve `/login` e `/registrar`; `/:caminho(.*)*` é o
404. Rotas com `:id(\d+)` usam `props: true` (as views recebem `id` por prop).
O `beforeEach` manda para `/login?redirecionar=<rota>` sem sessão (o
`LoginForm` volta para lá depois), e o `afterEach` define o `document.title`
por `meta.titulo`. Esse guard só roda em navegação, então quem encerra a
sessão fora de uma troca de rota (ex.: `AppTopbar`) precisa chamar
`router.push({ name: 'login' })`. **Navegação é por `RouterLink`** com rotas
nomeadas (`<Button :as="RouterLink" :to="...">` para botões); `router.push` só
depois de ações (salvar, excluir, login). No menu lateral use
`exact-active-class` — a rota `chamados` é filha de caminho vazio e com
`active-class` ficaria ativa em todas as páginas do layout.

**UI: PrimeVue 4 (MIT, fixado em 4.x — o 5 exige chave de licença) com tema
Aura (`@primeuix/themes`), PrimeIcons (`pi pi-*`) e Tailwind CSS v4 +
`tailwindcss-primeui`** para layout/espaçamento. Componentes do PrimeVue são
importados por arquivo (`import Button from 'primevue/button'`). Ordem das
camadas CSS em `assets/main.css`: `theme, base, primevue, components,
utilities` (utilitários do Tailwind vencem o tema). Use as cores semânticas do
plugin (`bg-surface-*`, `text-color`, `text-muted-color`, `bg-highlight`,
`bg-emphasis`, `bg-primary`) e o utilitário próprio `painel` para cartões. Tema
claro/escuro segue o sistema (`darkModeSelector: 'system'`, igual ao `dark:` do
Tailwind). Confirmações com `useConfirm` (`ConfirmDialog` em `App.vue`) e
feedback com `useToast` — não use `confirm()`/`alert()`. Rótulos e severidades
de status/prioridade/papel ficam em `utils/rotulos.ts`.

`src/components/`: `layout/AppTopbar.vue` (logo, novo chamado, menu do usuário
com sair), `layout/AppMenu.vue` (seções do menu lateral por papel, usado também
no `Drawer` do celular), `LoginForm.vue`/`RegistroForm.vue`, `ChamadoCard.vue`
(`RouterLink` com faixa lateral da cor da prioridade), `ChamadosFiltros.vue`,
`PainelAtendimento.vue` (status/responsável, só `AGENTE`/`ADMIN`),
`ComentarioForm.vue` (v-model + evento `enviar`), `EtiquetaCor.vue` (pílula com a
cor/ícone vindos do banco — `PriorityBadge` usa ela), `CampoSenha.vue` (`Password`
com `toggleMask`), `AvatarIniciais.vue`, `StatusBadge.vue`/`PriorityBadge.vue`
(`Tag`) e `AlertError.vue` (`Message`). Admin (`views/admin/`, abas em `AdminView`): `DashboardView` (Chart do PrimeVue,
exige `chart.js`), `AuditoriaView` (`DataTable` `lazy` paginado no servidor),
`PrioridadesAdminView`, `UsuariosAdminView` e categorias/tipos, que usam o
mesmo `components/admin/CadastroVisualAdmin.vue` (com `SeletorCor`/`SeletorIcone`).
`ChamadosFiltros.vue` tem o botão discreto de filtro (`Popover` com
prioridades, tipo, categoria e ordenação). A diretiva `v-tooltip` é registrada
em `main.ts`.

### `k8s/`

Um manifest por recurso/componente. A entrada externa é o **Ingress**
(`ingress.yaml`: `/api` → Service `backend`, `/` → Service `projeto-nginx`),
atendido pelo controller em `ingress-nginx/controller.yaml` (namespace
`ingress-nginx`, Service `NodePort` 30080; baseado no `ingress-controller.yml`
da aula 9, com `POD_NAME`/`POD_NAMESPACE`, RBAC de nodes/events e probe na
10254, sem os quais ele não sobe). `nginx` (Service `ClusterIP`, HPA 3–10
réplicas) e `backend` (Service `ClusterIP`, HPA 2–8 réplicas, baseado em
CPU/memória) escalam horizontalmente, com rolling update `maxUnavailable: 0`;
`postgres` fica fixo em 1 réplica (sem replicação de dados, usa PVC para
persistência). Configuração não sensível do backend em `backend-configmap.yaml`
(`envFrom`); `backend-secret.yaml` guarda `JWT_SECRET` e o admin inicial; as
credenciais do Postgres continuam em `postgres-secret.yaml` e são
reaproveitadas pelo `backend` (via `secretKeyRef`) pro entrypoint montar a
`DATABASE_URL`. O script de subida aplica `k8s/` **antes** de
`k8s/ingress-nginx/` (em clusters antigos a NodePort 30080 era do
`projeto-nginx`) e faz `rollout restart` de backend/nginx quando já existiam. HPA exige `metrics-server` no cluster — `1 - iniciar_kubernetes.sh` já cuida
disso, incluindo o patch `--kubelet-insecure-tls` necessário em Kind.

## Coisas a observar ao editar

- Alterar `devops/nginx/conf.d.dev/` só afeta o comportamento em
  `docker-compose`; alterar `devops/nginx/conf.d.prod/` só afeta produção/k8s
  — são arquivos diferentes agora, não o mesmo copiado duas vezes.
- Ao mudar `backend/prisma/schema.prisma`, rode `npx prisma migrate dev
  --name <nome>` (com a stack no ar) e commite os arquivos gerados em
  `prisma/migrations/` — sem isso, `migrate deploy` no próximo boot não tem o
  que aplicar.
- Ao mudar algo em `backend/` ou `frontend/` ou em `devops/nginx/Dockerfile.prod`, lembre
  que as imagens usadas pelo Kubernetes precisam ser reconstruídas e
  recarregadas no cluster (`docker build` + `kind load docker-image`, ou
  simplesmente rodar `1 - iniciar_kubernetes.sh` de novo) — `kubectl apply` sozinho não repuxa
  uma imagem `:latest` já cacheada no cluster.
- Credenciais do Postgres em `k8s/postgres-secret.yaml`, o `JWT_SECRET` em
  `k8s/backend-secret.yaml` e as credenciais no `docker-compose.yml` são fixas
  para dev/local — não representam prática de produção.
