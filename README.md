# Projeto Lucas e Vitor

Sistema de abertura de chamados (helpdesk) com 3 camadas, cada uma no seu
próprio container/pod:

- **nginx** — serve o front-end (SPA em Vue) e faz proxy reverso de `/api/*` para a API
- **backend** — API em Node.js/NestJS + TypeScript, com Prisma falando com o Postgres
- **postgres** — banco de dados

Deploy no Kubernetes com um `Deployment` por componente e um **Ingress** na
frente dos Services (`/api` → backend, `/` → nginx). `nginx` e `backend`
têm `HorizontalPodAutoscaler` (nginx: 3-10 réplicas, backend: 2-8 réplicas,
baseado em CPU/memória) — o `postgres` fica fixo em **1 réplica** (não escala
horizontalmente sem replicação de dados).

O planejamento do projeto (problema, personas, histórias de usuário, requisitos,
MVP e backlog com MoSCoW) está em [`docs/planejamento.md`](docs/planejamento.md).

## Versões

As dependências npm são fixas (sem `^`/`~`) nos `package.json`, e as imagens
Docker usam tags exatas.

| Camada | Tecnologia | Versão |
|---|---|---|
| Infra | Node.js (imagem) | 22.23.5 (`node:22.23.5-alpine3.24`) |
| Infra | nginx | 1.30.8 (`nginx:1.30.8-alpine3.24`) |
| Infra | PostgreSQL | 16.16 (`postgres:16.16-alpine3.24`) |
| Infra | Kubernetes (nó do Kind) | 1.36.1 |
| Infra | Metrics Server | 0.9.1 |
| Infra | ingress-nginx (controller) | 1.12.1 |
| Backend | NestJS | 11.2.7 |
| Backend | Prisma | 6.19.3 |
| Backend | TypeScript | 5.9.3 |
| Backend | Jest | 30.5.2 |
| Frontend | Vue | 3.5.42 |
| Frontend | Vue Router | 5.3.1 |
| Frontend | Pinia | 4.0.3 |
| Frontend | Vite | 8.3.0 |
| Frontend | TypeScript | 6.0.3 |
| Frontend | PrimeVue | 4.5.5 |
| Frontend | PrimeUIX Themes (Aura) | 2.0.3 |
| Frontend | PrimeIcons | 7.0.0 |
| Frontend | Tailwind CSS (+ tailwindcss-primeui) | 4.3.5 |

## Autenticação e papéis

A API usa autenticação por **JWT** (`Authorization: Bearer <token>`), emitido
em `POST /api/auth/registrar` e `POST /api/auth/login` (resposta
`{ accessToken, usuario }`). `GET /api/auth/me` devolve o usuário do token —
sem token ou com token adulterado/expirado a resposta é **401**; com papel sem
permissão, **403**. A expiração vem de `JWT_EXPIRACAO` (padrão `8h`). Todo usuário novo é
criado com o papel `USUARIO`. O primeiro `ADMIN` é criado pelo seed
(`backend/prisma/seed.ts`) a partir de `ADMIN_EMAIL`/`ADMIN_SENHA` — em dev e
no k8s local: `admin@local.dev` / `admin123`. Os papéis dos outros usuários
são definidos pelo ADMIN em **Administração → Usuários** (ele não pode mudar o
próprio papel nem excluir a própria conta, então o sistema nunca fica sem
administrador).

Documentação da API (Swagger): `http://localhost:8080/api/docs` (só fora de
produção; no k8s fica desligada, `SWAGGER=1` liga).

### Segurança

- **Logout de verdade:** `POST /api/auth/logout` grava `sessaoValidaDesde` no
  usuário e o guard recusa qualquer token emitido antes disso (o atual e os de
  outros dispositivos). Sair numa aba encerra a sessão nas outras abas também
  (evento `storage` do navegador).
- **Limite de tentativas:** login e cadastro aceitam `LIMITE_LOGIN_POR_MINUTO`
  (padrão 5) requisições por minuto por IP (`@nestjs/throttler`); acima disso,
  **429**, registrado na auditoria como `TENTATIVAS_EXCEDIDAS`. A contagem é
  em memória, por réplica.
- **Cabeçalhos:** `helmet` na API (sem `X-Powered-By`) e, no nginx,
  `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`,
  `server_tokens off` e, em produção, uma `Content-Security-Policy` que só
  aceita scripts do próprio site.
- **CSRF:** não se aplica, porque o token vai no cabeçalho `Authorization` e
  não em cookie, e a API não habilita CORS. **IDOR:** chamado de outra pessoa
  responde 404 e gera `ACESSO_NEGADO` (testado em `test/seguranca.e2e-spec.ts`).

| Papel | O que pode fazer |
|---|---|
| `USUARIO` | Abrir chamados (sempre com a prioridade padrão), ver/comentar apenas os próprios chamados |
| `AGENTE` | Ver e comentar todos os chamados, definir prioridade, mudar status, definir responsável |
| `ADMIN` | Tudo que `AGENTE` faz, além do dashboard, da auditoria e do cadastro de usuários, categorias, prioridades e tipos |

### Administração (só `ADMIN`)

- **Dashboard** (`GET /api/dashboard`): indicadores (pendentes, sem
  responsável, críticos, tempo médio de resolução, taxa de resolução) e
  gráficos por dia, status, prioridade, categoria e tipo (PrimeVue Chart +
  Chart.js), carga da equipe e chamados recentes.
- **Personalização**: categorias e tipos de chamado têm nome, cor e ícone
  (PrimeIcons); prioridades têm nome, cor, **nível** (ordena a fila por
  urgência) e uma marcada como **padrão** (usada quando o chamado é aberto sem
  prioridade). Não dá para excluir a prioridade padrão nem uma prioridade em
  uso; excluir um tipo/categoria deixa os chamados sem tipo/categoria.
- **Auditoria** (`GET /api/auditoria`, paginada e filtrável): toda requisição
  `POST`/`PATCH`/`DELETE` vira um registro (interceptor global), além de
  login, login com falha, cadastro e **acesso negado** (401/403 dos guards e
  tentativas de abrir chamado de outro usuário — IDOR, que a API responde com
  404 para não revelar que o chamado existe). Cada registro guarda usuário,
  ação, entidade/id, resultado, status HTTP, IP, user-agent e o corpo enviado
  **sem** campos sensíveis (`senha`, `token`, `secret`, `authorization` são
  removidos antes de gravar).

### Fila de chamados

`GET /api/chamados` é paginado (`pagina`, `tamanho` até 100) e devolve
`{ itens, total, pagina, tamanho, porStatus }`. Filtros: `status`, `busca`,
`atribuicao`, `prioridades` (ids separados por vírgula), `tipoId`,
`categoriaId` e `ordenar` (`RECENTES` | `PRIORIDADE`). No front, os filtros
extras ficam no botão discreto de filtro ao lado da busca.

### Atualização em tempo real

Quando alguém cria, edita, exclui ou comenta um chamado, as outras pessoas que
podem vê-lo recebem a mudança na hora, sem recarregar a página: a lista e o
detalhe se atualizam e aparece um aviso (toast).

- **SSE (Server-Sent Events)**: o navegador abre `GET /api/eventos` e a conexão
  fica aberta recebendo eventos. É HTTP comum, então passa pelo nginx e pelo
  Ingress sem configuração especial (o Nest envia `X-Accel-Buffering: no` para o
  nginx não segurar a resposta, e um `ping` a cada 25 s evita que o proxy feche
  a conexão parada). O front lê o stream com `fetch`, porque o `EventSource`
  do navegador não envia o header `Authorization`.
- **Várias réplicas**: com o HPA, o usuário pode estar conectado no pod A
  enquanto a alteração acontece no pod B. Para o evento chegar mesmo assim, os
  pods usam o próprio Postgres como canal: quem grava faz `NOTIFY` e todos os
  pods, que fazem `LISTEN` no mesmo canal, repassam o aviso aos seus
  navegadores. Assim não é preciso um serviço extra (como Redis) no cluster.
- **Escopo**: `USUARIO` só recebe eventos dos próprios chamados; `AGENTE` e
  `ADMIN` recebem todos — a mesma regra da listagem.

## Estrutura de pastas

```
projeto/
├── .github/workflows/      # CI (testes, lint, build, imagens), mensagem no push e release por tag
├── docs/planejamento.md    # Problema, personas, histórias, RF/RNF, MVP e backlog (MoSCoW)
├── docker-compose.yml      # Ambiente de desenvolvimento local (nginx + backend + frontend + postgres)
├── devops/
│   └── nginx/
│       ├── Dockerfile          # Imagem de dev usada pelo docker-compose
│       ├── Dockerfile.prod     # Imagem de produção (builda o frontend e embute o dist/) — usada pelo k8s
│       ├── nginx.conf          # Configuração principal do Nginx
│       ├── conf.d.dev/
│       │   └── default.conf    # Dev: proxy de "/" pro Vite (com HMR) e de "/api/" pro backend
│       └── conf.d.prod/
│           └── default.conf    # Prod: serve o dist/ do frontend e faz proxy de "/api/" pro backend
├── backend/
│   ├── Dockerfile           # Multi-stage: dev (ts-node), build e prod (compilado)
│   ├── docker-entrypoint.sh # Monta DATABASE_URL se necessário, roda `prisma migrate deploy` e o seed antes de subir
│   ├── prisma/
│   │   ├── schema.prisma    # Usuario, Categoria, Prioridade, TipoChamado, Chamado, Comentario, LogAuditoria
│   │   ├── seed.ts          # Categorias, prioridades e tipos padrão + primeiro ADMIN (idempotente)
│   │   └── migrations/      # Histórico de migrations (gerado via `prisma migrate dev`)
│   └── src/
│       ├── modules/         # autenticacao/, usuarios/, categorias/, prioridades/, tipos/, chamados/, dashboard/, auditoria/, eventos/
│       ├── shared/          # PrismaService, filtro global de erros e validação das variáveis de ambiente
│       ├── app.module.ts
│       ├── configurar-aplicacao.ts  # prefixo /api, validação e proxy (usado pelo main e pelos testes e2e)
│       └── main.ts          # bootstrap + Swagger em /api/docs
│   └── test/                # testes e2e da API (Supertest) com banco próprio *_teste
├── frontend/
│   ├── Dockerfile           # Multi-stage: dev (servidor do Vite) e build (gera dist/)
│   └── src/
│       ├── main.ts          # Pinia → Router → PrimeVue (tema Aura) → Toast/Confirm
│       ├── layouts/         # LayoutPrincipal (topbar + menu lateral) e LayoutAutenticacao (login/registro)
│       ├── views/           # Lista, formulário e detalhe de chamados, admin, login, registro e 404
│       ├── components/      # layout/ (AppTopbar, AppMenu), LoginForm, RegistroForm, badges, cards...
│       ├── types/           # api.d.ts gerado do Swagger (`npm run gerar:tipos`) + apelidos em index.ts
│       ├── stores/auth.ts   # Pinia — sessão (token + usuário logado, conferirSessao via /api/auth/me)
│       ├── services/        # wrapper de fetch pra API e funções por domínio
│       └── router/          # rotas aninhadas por layout, props, meta (auth/papéis/título) e 404
├── k8s/
│   ├── ingress-nginx/controller.yaml  # Ingress Controller (NodePort 30080), baseado no da aula 9
│   ├── ingress.yaml           # Ingress: /api → backend, / → projeto-nginx
│   ├── nginx-deployment.yaml
│   ├── nginx-service.yaml     # Service ClusterIP — atrás do Ingress
│   ├── nginx-hpa.yaml         # HorizontalPodAutoscaler (3-10 réplicas)
│   ├── backend-deployment.yaml
│   ├── backend-service.yaml   # Service ClusterIP — só acessível dentro do cluster
│   ├── backend-hpa.yaml       # HorizontalPodAutoscaler (2-8 réplicas)
│   ├── backend-configmap.yaml # NODE_ENV, PORT, PGHOST, PGPORT, JWT_EXPIRACAO, LIMITE_LOGIN_POR_MINUTO
│   ├── backend-secret.yaml    # JWT_SECRET e admin inicial (dev/local apenas)
│   ├── postgres-deployment.yaml
│   ├── postgres-service.yaml  # Service ClusterIP
│   ├── postgres-secret.yaml   # Credenciais (dev/local apenas)
│   └── postgres-pvc.yaml      # Armazenamento persistente do banco
```

> **Por que existem dois Dockerfiles de nginx (e duas pastas `conf.d`)?**
> `devops/nginx/Dockerfile` é a imagem de **dev** usada pelo `docker-compose`:
> nela o nginx só faz proxy — para o servidor de dev do Vite (porta 5173, com
> hot reload) e para a API — sem servir nenhum arquivo estático próprio. O
> `devops/nginx/Dockerfile.prod` é a imagem de **produção** usada pelo Kubernetes
> (buildada com a raiz do repo como contexto): ela
> builda o frontend (`npm run build`) em um estágio e copia o `dist/` gerado
> para dentro da imagem final do nginx, que aí sim serve arquivos estáticos
> (com fallback de SPA para o Vue Router).

---

## Prisma (schema, migrations e dados)

O schema do banco vive em `backend/prisma/schema.prisma`. Ao mudar um modelo:

```bash
# dentro do container do backend (docker compose exec backend sh), ou localmente
# com um Postgres acessível via DATABASE_URL:
npx prisma migrate dev --name <nome-da-mudanca>
```

Isso gera o SQL em `backend/prisma/migrations/` (deve ser commitado) e já
aplica no banco. Em produção/containers, quem aplica as migrations pendentes é
o `docker-entrypoint.sh`, que roda `npx prisma migrate deploy` automaticamente
antes de subir o servidor — seguro mesmo com múltiplas réplicas rodando em
paralelo (é o padrão que a própria Prisma recomenda para esse cenário). Em
seguida ele roda o seed (`prisma/seed.ts`), que só cria o que ainda não existe.
Para rodar o seed manualmente: `docker compose exec backend npm run seed`.

## Testes e tipos do front

| Tipo | Ferramenta | Onde | O que cobre |
|---|---|---|---|
| Unitário | Jest | `backend/src/**/*.spec.ts` | Regras dos services e guards, com o banco simulado |
| E2E da API | Jest + Supertest | `backend/test/*.e2e-spec.ts` | Requisições HTTP reais contra a API e um Postgres de teste |
| E2E da interface | Playwright | `frontend/e2e/*.spec.ts` | O fluxo principal no navegador, passando pelo nginx |

```bash
cd backend && npm test              # testes unitários
cd frontend && npm run gerar:tipos  # regenera src/types/api.d.ts a partir de /api/docs-json (stack no ar)
```

**E2E da API (Supertest).** Seguem o roteiro do laboratório da aula de JWT
(sem token → 401, login → token, token válido → 200, token alterado ou
expirado → 401), as regras de papel dos chamados e o tempo real com **duas
instâncias da API ao mesmo tempo**, simulando duas réplicas do backend. Usam
um banco separado, que é esvaziado antes de cada execução — por segurança, o
nome dele precisa terminar em `_teste`:

```bash
docker run -d --rm --name pg-teste -e POSTGRES_PASSWORD=postgres -p 55432:5432 postgres:16.16-alpine3.24
cd backend
DATABASE_URL=postgresql://postgres:postgres@localhost:55432/chamados_teste npm run test:e2e
```

**E2E da interface (Playwright).** Rodam contra a stack no ar (Compose ou
Kubernetes) em `http://localhost:8080`: um usuário abre um chamado, o atendente
muda o status e comenta, e o usuário vê a resposta chegar sem recarregar a
página.

```bash
cd frontend
npx playwright install chromium   # só na primeira vez
npm run test:e2e                  # E2E_URL, E2E_ADMIN_EMAIL e E2E_ADMIN_SENHA mudam os padrões
```

Ao mudar um DTO ou uma resposta da API, regenere os tipos e commite o
`api.d.ts`.

Para inspecionar os dados visualmente:

```bash
docker compose exec backend npx prisma studio
# depois acesse http://localhost:5555 (é preciso publicar a porta do serviço
# backend no docker-compose.yml, ou rodar `prisma studio` localmente com
# DATABASE_URL apontando para localhost)
```

---

## Docker / Docker Compose (desenvolvimento local)

| Ação | Comando |
|---|---|
| Subir o ambiente | `docker compose up -d` |
| Subir e reconstruir as imagens | `docker compose up -d --build` |
| Ver containers rodando | `docker compose ps` |
| Ver logs (em tempo real) | `docker compose logs -f` |
| Parar os containers | `docker compose stop` |
| Parar e remover containers/rede | `docker compose down` |
| Entrar no container do backend | `docker compose exec backend sh` |

Comandos gerais de Docker que também são úteis:

| Ação | Comando |
|---|---|
| Listar containers rodando | `docker ps` |
| Listar todos os containers (incl. parados) | `docker ps -a` |
| Listar imagens locais | `docker images` |
| Remover um container | `docker rm <container>` |
| Remover uma imagem | `docker rmi <imagem>` |
| Ver logs de um container específico | `docker logs -f <container>` |
| Limpar containers/imagens/redes não usados | `docker system prune` |

Acesso local (tudo através do nginx, porta única):
- Site: **http://localhost:8080**
- API: **http://localhost:8080/api/health**, **http://localhost:8080/api/chamados**, etc.

> Em dev, o nginx faz proxy de `/` para o servidor do Vite (`frontend`,
> porta 5173) com suporte a WebSocket — então o hot reload funciona
> normalmente acessando só a porta 8080. Se preferir, também dá pra acessar o
> Vite direto em `http://localhost:5173` (o `docker-compose.yml` não publica
> essa porta por padrão; adicione `ports: ["5173:5173"]` ao serviço
> `frontend` se quiser isso).

Para testar as **imagens de produção** (as mesmas do Kubernetes e do GHCR:
backend compilado e nginx servindo o build do frontend) sem cluster, use o
`docker-compose.prod.yml`. Ele usa a mesma porta 8080 (a variável
`PORTA_HTTP` muda), então não suba junto com o de dev:

```bash
docker compose -f docker-compose.prod.yml up -d --build --wait
docker compose -f docker-compose.prod.yml down -v
```

---

## Kubernetes

### 1. Build das imagens de produção

O Deployment do nginx usa a imagem `projeto-nginx:latest` (`devops/nginx/Dockerfile.prod`
— builda o frontend e embute o `dist/`) e o Deployment da API usa
`projeto-backend:latest` (`backend/Dockerfile`, estágio `prod`). O Postgres
usa a imagem oficial `postgres:16.16-alpine3.24`, não precisa de build.

```bash
docker build -f devops/nginx/Dockerfile.prod -t projeto-nginx:latest .
docker build -t projeto-backend:latest ./backend --target prod
```

### 2. Pré-requisito: metrics-server (necessário para o HPA)

O `HorizontalPodAutoscaler` só funciona com o `metrics-server` instalado no
cluster (ele que expõe uso de CPU/memória dos pods pra API do Kubernetes).
Clusters gerenciados (EKS/GKE/AKS) geralmente já vêm com um equivalente; em
Minikube/Kind precisa instalar manualmente:

```bash
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/download/v0.9.1/components.yaml

# Minikube
minikube addons enable metrics-server

# Kind (certificado do kubelet é self-signed, precisa dessa flag extra)
kubectl patch deployment metrics-server -n kube-system --type=json \
  -p='[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'
```

Verifique com `kubectl top nodes` — se retornar números (não erro), está pronto.

### 3. Disponibilizar as imagens para o cluster local

Se o cluster roda em outro daemon Docker (Minikube, Kind), o `kubectl` não
enxerga as imagens construídas no seu Docker "normal" — é preciso carregá-las
no cluster. Use o comando referente ao ambiente que você tiver:

```bash
# Minikube
eval $(minikube docker-env)
docker build -f devops/nginx/Dockerfile.prod -t projeto-nginx:latest .
docker build -t projeto-backend:latest ./backend --target prod

# Kind
kind load docker-image projeto-nginx:latest
kind load docker-image projeto-backend:latest

# Docker Desktop (Kubernetes integrado) ou k3s com containerd local
# nenhum passo extra é necessário, o daemon já é compartilhado
```

### 4. Aplicar os manifests

```bash
# aplica tudo de uma vez (os probes cuidam da ordem de disponibilidade)
kubectl apply -f k8s/
kubectl apply -f k8s/ingress-nginx/

# ou, se preferir subir na ordem lógica (banco → API → nginx, com os HPAs):
kubectl apply -f k8s/postgres-secret.yaml -f k8s/postgres-pvc.yaml -f k8s/postgres-deployment.yaml -f k8s/postgres-service.yaml
kubectl apply -f k8s/backend-configmap.yaml -f k8s/backend-secret.yaml -f k8s/backend-deployment.yaml -f k8s/backend-service.yaml -f k8s/backend-hpa.yaml
kubectl apply -f k8s/nginx-deployment.yaml -f k8s/nginx-service.yaml -f k8s/nginx-hpa.yaml
kubectl apply -f k8s/ingress-nginx/ -f k8s/ingress.yaml
```

O acesso externo passa pelo **Ingress Controller** (Service `NodePort` 30080 no
namespace `ingress-nginx`), que roteia por caminho para os Services internos:

```
Cliente → Ingress Controller (:30080) → Ingress projeto-ingress
            ├── /api → Service backend (ClusterIP) → Pods da API
            └── /    → Service projeto-nginx (ClusterIP) → Pods do front
```

```bash
kubectl get ingress
# Kind (com o mapeamento do script): http://localhost:8080
# sem o mapeamento:
kubectl -n ingress-nginx port-forward service/nginx-ingress-controller 8080:80
```

### 5. Comandos de gerenciamento do cluster

| Ação | Comando |
|---|---|
| Ver info do cluster | `kubectl cluster-info` |
| Listar nodes | `kubectl get nodes` |
| Ver contexto atual | `kubectl config current-context` |
| Listar contexts disponíveis | `kubectl config get-contexts` |
| Trocar de context | `kubectl config use-context <nome>` |

### 6. Comandos de gerenciamento de Deployments

| Ação | Comando |
|---|---|
| Listar deployments | `kubectl get deployments` |
| Detalhes do deployment | `kubectl describe deployment projeto-nginx` |
| Escalar réplicas manualmente | `kubectl scale deployment projeto-nginx --replicas=3` |
| Atualizar imagem (rolling update, `maxUnavailable: 0`) | `kubectl set image deployment/projeto-nginx nginx=projeto-nginx:latest` |
| Ver histórico de rollout | `kubectl rollout history deployment/projeto-nginx` |
| Status do rollout | `kubectl rollout status deployment/projeto-nginx` |
| Desfazer último rollout | `kubectl rollout undo deployment/projeto-nginx` |
| Reiniciar todos os pods do deployment | `kubectl rollout restart deployment/projeto-nginx` |
| Remover o deployment | `kubectl delete -f k8s/nginx-deployment.yaml` |

> Os mesmos comandos valem para os outros dois componentes, trocando o nome
> do deployment: `backend` (`k8s/backend-deployment.yaml`) e `postgres`
> (`k8s/postgres-deployment.yaml`).
>
> **Atenção:** `nginx` e `backend` têm HPA — escalar manualmente com `kubectl
> scale` só tem efeito até o próximo ciclo de avaliação do HPA (a cada ~15s),
> que reajusta pro número de réplicas que a métrica de CPU/memória mandar. Pra
> mudar o comportamento de verdade, edite `minReplicas`/`maxReplicas` no
> `*-hpa.yaml`.

### 7. Comandos de gerenciamento do HPA (HorizontalPodAutoscaler)

| Ação | Comando |
|---|---|
| Listar HPAs (réplicas atuais/min/max, uso de CPU/memória) | `kubectl get hpa` |
| Acompanhar em tempo real | `kubectl get hpa -w` |
| Detalhes e eventos de scaling | `kubectl describe hpa backend` |
| Ver uso real de CPU/memória por pod | `kubectl top pods` |
| Remover o HPA (volta a réplicas fixas do Deployment) | `kubectl delete -f k8s/backend-hpa.yaml` |

Pra testar o scale-up na prática, gere carga contra o serviço `backend` de
dentro do cluster e acompanhe com `kubectl get hpa -w`:

```bash
kubectl run load-test --image=busybox --restart=Never -- /bin/sh -c \
  'for i in $(seq 1 40); do (while true; do wget -q -O- http://backend:3000/api/health >/dev/null; done) & done; sleep 180'

# em outro terminal
kubectl get hpa -w

# ao terminar o teste
kubectl delete pod load-test
```

Depois de parar a carga, o `scaleDown.stabilizationWindowSeconds: 300`
configurado nos HPAs faz o cluster esperar 5 minutos de métricas baixas antes
de remover réplicas — evita ficar oscilando (scale up/down) à toa.

### 8. Comandos de gerenciamento de Pods

| Ação | Comando |
|---|---|
| Listar pods | `kubectl get pods` |
| Listar pods com mais detalhes (nó, IP) | `kubectl get pods -o wide` |
| Ver pods em tempo real | `kubectl get pods -w` |
| Detalhes de um pod | `kubectl describe pod <nome-do-pod>` |
| Ver logs de um pod | `kubectl logs <nome-do-pod>` |
| Ver logs em tempo real | `kubectl logs -f <nome-do-pod>` |
| Entrar em um pod (shell) | `kubectl exec -it <nome-do-pod> -- sh` |
| Apagar um pod (o Deployment recria automaticamente) | `kubectl delete pod <nome-do-pod>` |

### 9. Comandos de gerenciamento de Services

| Ação | Comando |
|---|---|
| Listar services | `kubectl get svc` |
| Detalhes do service | `kubectl describe svc projeto-nginx` |
| Encaminhar porta local → service (sem passar pelo Ingress) | `kubectl port-forward svc/projeto-nginx 8080:80` |
| Remover o service | `kubectl delete -f k8s/nginx-service.yaml` |

> `projeto-nginx`, `backend` e `postgres` são `ClusterIP` — só o Ingress
> Controller fica exposto. Para
> depurar diretamente: `kubectl port-forward svc/backend 3000:3000` ou
> `kubectl port-forward svc/postgres 5432:5432`.

### 10. Aplicar/remover tudo de uma vez

```bash
# aplicar todos os manifests da pasta k8s/
kubectl apply -f k8s/

# remover todos os manifests da pasta k8s/
kubectl delete -f k8s/
kubectl delete -f k8s/ingress-nginx/
```

---

## Scripts de inicialização e encerramento

Os scripts da raiz automatizam o ciclo completo do ambiente Kubernetes local
com Kind. Antes de executar, confirme que `docker`, `kind` e `kubectl` estão
instalados e que o Docker está em execução.

### Inicializar o ambiente

```bash
"./1 - iniciar_kubernetes.sh"
```

O script:

1. cria o cluster Kind `fullstack` caso ele ainda não exista;
2. configura o contexto do `kubectl`;
3. constrói as imagens `projeto-nginx:latest` e `projeto-backend:latest`;
4. carrega as imagens no cluster;
5. instala/configura o Metrics Server;
6. sobe primeiro o Postgres e, **se o banco estiver vazio**, restaura o backup
   mais recente de `backups/k8s-*.sql` (veja abaixo);
7. aplica os demais manifests de `k8s/` (reiniciando backend e nginx se já existiam, para pegar as imagens novas);
8. instala o Ingress Controller (`k8s/ingress-nginx/`) e aguarda os deployments.

Para usar outro nome de cluster:

```bash
KIND_CLUSTER_NAME=meu-cluster "./1 - iniciar_kubernetes.sh"
```

Ao final, acesse a aplicação em **http://localhost:8080**: o cluster é criado
com a `NodePort` 30080 (do Ingress Controller) mapeada para a porta 8080 da máquina. Por isso, o Docker
Compose e o cluster não podem estar no ar ao mesmo tempo.

> Clusters criados antes desse mapeamento precisam ser recriados (apaga o
> Postgres) ou acessados com `kubectl port-forward service/projeto-nginx 8080:80`.

### Encerrar o ambiente

```bash
"./2 - terminar_kubernetes.sh"
```

O script **salva o banco** em `backups/k8s-AAAA-MM-DD_HH-MM-SS.sql`
(`pg_dump`), remove os recursos definidos em `k8s/` e destrói o cluster Kind,
incluindo o PVC do Postgres. Se o dump falhar, ele para sem remover nada. Para
selecionar outro cluster, use a mesma variável:

```bash
KIND_CLUSTER_NAME=meu-cluster "./2 - terminar_kubernetes.sh"
```

### Backup e restauração do banco

O Postgres roda dentro do cluster, então destruir o cluster apaga os dados. Os
dois scripts cuidam disso juntos:

| Situação | O que acontece |
|---|---|
| `2 - terminar` com o cluster no ar | Grava `backups/k8s-<data>.sql` antes de destruir |
| `1 - iniciar` com banco vazio e algum `backups/k8s-*.sql` | Restaura o mais recente, antes de o backend subir |
| `1 - iniciar` com banco vazio e sem backup (ex.: máquina nova) | Sobe vazio; o seed cria o admin, categorias, prioridades e tipos |
| `1 - iniciar` com o banco já populado | Não restaura nada |

O backup é restaurado **antes** do backend porque o backend roda as migrations
e o seed ao subir: com o dump já carregado, `migrate deploy` só aplica as
migrations novas e o seed não duplica nada. A pasta `backups/` fica fora do git
(os dumps têm hashes de senha), por isso um clone novo sempre começa vazio.

```bash
SEM_BACKUP=1 "./2 - terminar_kubernetes.sh"                 # encerra sem salvar o banco
RESTAURAR_BACKUP=0 "./1 - iniciar_kubernetes.sh"            # sobe vazio mesmo havendo backup
BACKUP_ARQUIVO=backups/outro.sql "./1 - iniciar_kubernetes.sh"   # restaura um arquivo específico
```

> Use `2 - terminar_kubernetes.sh` somente quando quiser recriar o ambiente do zero. Para apenas
> parar os containers do Docker Compose, use `docker compose stop` ou
> `docker compose down`, conforme a necessidade.

---

## Parar tudo (Docker Compose + Kubernetes + cluster Kind)

Guia rápido pra derrubar todo o ambiente de uma vez — útil ao final do dia ou
antes de liberar recursos da máquina.

### Docker Compose

| Ação | Comando |
|---|---|
| Parar e remover containers/rede do projeto | `docker compose down` |
| Idem, e também remover o volume do Postgres (apaga os dados!) | `docker compose down -v` |
| Só parar (sem remover containers) | `docker compose stop` |
| Matar na força bruta (SIGKILL, sem esperar shutdown gracioso) | `docker compose kill` |

### Kubernetes (dentro do cluster)

| Ação | Comando |
|---|---|
| Remover deployments + HPAs (mata os pods, mantém service/secret/pvc) | `kubectl delete -f k8s/nginx-deployment.yaml -f k8s/nginx-hpa.yaml -f k8s/backend-deployment.yaml -f k8s/backend-hpa.yaml -f k8s/postgres-deployment.yaml` |
| Remover **tudo** da pasta `k8s/` (inclui service, secret e o PVC — cuidado, apaga os dados do Postgres) | `kubectl delete -f k8s/` |
| Apagar todos os deployments do namespace default | `kubectl delete deployment --all -n default` |
| Apagar todos os pods do namespace default | `kubectl delete pod --all -n default` |
| Apagar um pod imediatamente, sem esperar o graceful shutdown | `kubectl delete pod <nome> --grace-period=0 --force` |

> Só rodar `kubectl delete -f k8s/` (ou remover o `postgres-pvc.yaml`) se
> realmente quiser perder os dados do banco — o `PersistentVolumeClaim` some
> junto. Pra só parar os pods e poder religar depois com `kubectl apply -f
> k8s/` sem perder nada, prefira apagar só deployments/HPAs.

### Cluster Kind (o "servidor" Kubernetes local)

O cluster Kind roda dentro de um único container Docker chamado
`<nome-do-cluster>-control-plane` (ex.: `fullstack-control-plane`). Descubra o
nome com `kind get clusters` ou `docker ps --filter "name=control-plane"`.

| Ação | Comando |
|---|---|
| **Pausar** o cluster (reversível — os dados internos ficam intactos) | `docker stop <cluster>-control-plane` |
| Religar o cluster pausado | `docker start <cluster>-control-plane` |
| **Destruir** o cluster de vez (apaga tudo: nodes, volumes, etcd) | `kind delete cluster --name <cluster>` |
| Listar clusters Kind existentes | `kind get clusters` |

### Docker em geral (matar tudo que estiver rodando na máquina)

| Ação | Comando |
|---|---|
| Listar containers em execução | `docker ps` |
| Parar todos os containers em execução (graceful) | `docker stop $(docker ps -q)` |
| Matar todos os containers em execução (SIGKILL imediato) | `docker kill $(docker ps -q)` |
| Remover todos os containers parados | `docker container prune` |
| Limpeza geral (containers parados, imagens/redes não usadas) | `docker system prune` |
| Limpeza geral incluindo volumes não usados (cuidado, apaga dados) | `docker system prune --volumes` |

> `docker stop $(docker ps -q)` afeta **todos** os containers Docker da
> máquina, não só os deste projeto — use com atenção se houver outros
> projetos rodando ao mesmo tempo.

---

## Fluxo resumido

```bash
# inicializar cluster, imagens, Metrics Server e manifests
"./1 - iniciar_kubernetes.sh"

# acompanhar
kubectl get pods -w

# encerrar e destruir o cluster Kind
"./2 - terminar_kubernetes.sh"
```

---

## Teste de carga

O script de `k6` que existia (`loadtest/mural-recados.js`) foi removido junto
com a API de recados que ele exercitava. Um novo script para os endpoints de
chamados pode ser escrito seguindo o mesmo padrão (`k6 run
loadtest/chamados.js`, com `setup()` fazendo login e reaproveitando o token
JWT nas requisições) — ainda não foi feito.

---

## Fluxo de trabalho com Git

| Branch | Papel |
|---|---|
| `main` | Produção. Não recebe commit direto, só merge de PR aprovado |
| `homolog` | Integração/homologação (o papel da `develop` da aula 3) |
| `feature/<descricao>` | Uma funcionalidade por branch, criada a partir da `homolog` |
| `hotfix/<descricao>` | Correção urgente, criada a partir da `main` |

Fluxo: `feature/*` → PR para `homolog` (code review + CI verde) → merge →
PR de `homolog` para `main` → tag de versão.

Commits pequenos, no padrão Conventional Commits (`feat:`, `fix:`, `docs:`,
`chore:`, `refactor:`...).

### Versionamento semântico, tags e releases

As versões seguem `MAJOR.MINOR.PATCH` (mudança incompatível / funcionalidade
nova compatível / correção).

```bash
git tag v1.0.0
git push origin v1.0.0
```

Ao enviar uma tag `v*.*.*`, o workflow `release.yml`:

1. builda as imagens de produção e publica no **GitHub Container Registry**
   (`ghcr.io/<dono>/projeto-backend` e `ghcr.io/<dono>/projeto-nginx`), com a
   versão da tag (ex.: `1.2.0`) e `latest`;
2. cria a **GitHub Release** com as notas geradas a partir dos PRs/commits,
   mais uma tabela com a **tag** e o **digest** de cada imagem — a tag é um nome
   amigável que pode mudar; o digest identifica exatamente a imagem publicada.

É o fluxo da aula 9: GitHub Actions → build → registry → Deployment. Para levar
uma versão publicada ao cluster com rolling update (e voltar, se der errado):

```bash
kubectl set image deployment/backend backend=ghcr.io/<dono>/projeto-backend:1.2.0
kubectl set image deployment/projeto-nginx nginx=ghcr.io/<dono>/projeto-nginx:1.2.0
kubectl rollout status deployment/backend
kubectl rollout undo deployment/backend   # volta para a versão anterior
```

Se o pacote estiver privado no GitHub, deixe-o público em *Packages → Package
settings* ou crie um `imagePullSecret` para o cluster conseguir baixar a imagem.
O script `1 - iniciar_kubernetes.sh` continua buildando as imagens localmente
(`:latest`), sem depender do registry.

## CI/CD (GitHub Actions)

| Workflow | Quando roda | O que faz |
|---|---|---|
| `ci.yml` | push em `main`/`homolog`, pull requests, manual | Verifica o README; backend: `npm ci`, `prisma generate`, `tsc`, testes unitários, e2e com Supertest (Postgres como service do job) e build; frontend: oxlint, eslint, `vue-tsc` e build; e2e: sobe a stack de produção (`docker-compose.prod.yml`) e roda o Playwright (relatório anexado se falhar); depois builda as imagens Docker e valida os manifests de `k8s/` contra o schema do Kubernetes com o `kubeconform` |
| `mensagem-push.yml` | todo push | Escreve quem fez o push, a branch e o commit |
| `release.yml` | push de tag `v*.*.*` | Publica as imagens no GHCR com a versão da tag e cria a GitHub Release com tag e digest das imagens |
