# Planejamento — Central de Chamados

Documento de planejamento do projeto final, seguindo as aulas 1 (projeto) e 2
(planejamento: personas, histórias, requisitos, MVP e backlog).

## 1. Problema e contexto

Em empresas pequenas e médias, pedidos de suporte (TI, manutenção, acessos)
chegam por e-mail, mensagem de celular, corredor e telefone. Sem um registro
único:

- pedidos se perdem ou são esquecidos;
- ninguém sabe quem está cuidando de cada problema;
- o solicitante não tem como acompanhar o andamento;
- não há histórico para entender os problemas mais frequentes;
- a equipe de suporte não consegue priorizar o que é urgente.

## 2. Público afetado

- **Colaboradores** que precisam pedir ajuda e acompanhar a resolução.
- **Equipe de suporte** (atendentes) que recebe, prioriza e resolve os pedidos.
- **Gestor/administrador** que organiza categorias, usuários e a fila.

## 3. Solução proposta e diferencial

Uma aplicação web de **abertura e acompanhamento de chamados**: o colaborador
registra o problema com título, descrição e categoria; a equipe vê
uma fila única, define a prioridade, assume o chamado, conversa por comentários e muda o status até
a resolução.

Diferenciais:

- fila paginada com resumo por status e filtros ("sem responsável", "meus
  atendimentos", prioridade, tipo, categoria, ordenar por urgência);
- prioridades, tipos e categorias personalizáveis (cor, ícone, nível);
- dashboard gerencial e trilha de auditoria completa para o administrador;
- permissões por papel (`USUARIO`, `AGENTE`, `ADMIN`) validadas no backend;
- atualização em tempo real: comentários e mudanças de status aparecem na hora,
  sem recarregar a página;
- roda em containers e escala horizontalmente no Kubernetes (HPA), com
  Ingress na frente dos Services.

## 4. Personas

| Persona | Quem é | Objetivo | Dificuldades | Como o sistema ajuda |
|---|---|---|---|---|
| **Joana, colaboradora** | Analista financeira, usa o computador o dia todo | Resolver rápido problemas que travam o trabalho | Não sabe a quem pedir; não sabe se alguém viu o pedido | Abre o chamado em segundos e acompanha status e comentários |
| **Rafael, atendente de suporte** | Técnico de TI | Atender os pedidos por ordem de urgência | Pedidos espalhados em vários canais, sem prioridade | Fila única com prioridade, filtros e "assumir chamado" |
| **Marcos, administrador** | Coordenador de TI | Manter a operação organizada | Não sabe quem está com cada chamado nem quais categorias mais aparecem | Gerencia usuários, papéis e categorias; vê todos os chamados |

## 5. Histórias de usuário

1. Como **colaborador**, quero **abrir um chamado com título e descrição**, para **pedir ajuda sem depender de e-mail ou corredor**.
2. Como **colaborador**, quero **ver a lista dos meus chamados e o status de cada um**, para **saber se meu problema está sendo resolvido**.
3. Como **colaborador**, quero **comentar em um chamado**, para **complementar informações pedidas pelo suporte**.
4. Como **atendente**, quero **ver uma fila com todos os chamados e filtrar os sem responsável**, para **escolher o próximo a atender**.
5. Como **atendente**, quero **assumir um chamado e mudar o status**, para **mostrar à equipe e ao solicitante que ele está em andamento**.
6. Como **administrador**, quero **cadastrar categorias**, para **organizar os chamados por tipo de problema**.
7. Como **administrador**, quero **criar usuários e definir papéis**, para **controlar quem pode atender chamados**.

### Critérios de aceite

**História 1 — abrir chamado**

- O chamado deverá possuir título (até 150 caracteres) e descrição.
- O chamado deverá nascer com a prioridade padrão ("Média"); o colaborador não escolhe a prioridade.
- Só a equipe de suporte poderá alterar a prioridade depois.
- A categoria é opcional.
- O chamado deverá nascer com status "Aberto" e receber um número.
- O chamado deverá aparecer na fila da equipe de suporte.
- O sistema não deverá permitir um chamado sem título ou sem descrição.

> **Dado** que a colaboradora está autenticada,
> **quando** preencher título e descrição e confirmar,
> **então** o sistema deverá criar o chamado com status "Aberto" e prioridade "Média", exibir o número
> gerado e mostrá-lo na fila de atendimento.

**História 5 — assumir e mudar status**

- Só `AGENTE` e `ADMIN` poderão mudar status e responsável.
- Ao assumir, o responsável do chamado passa a ser o atendente logado.
- Um `USUARIO` que tentar mudar o status pela API deverá receber 403.

> **Dado** que o atendente está na tela de um chamado "Aberto" sem responsável,
> **quando** clicar em "Assumir chamado" e mudar o status para "Em andamento",
> **então** o chamado deverá mostrar o atendente como responsável e o novo
> status, para ele e para o solicitante.

## 6. Requisitos funcionais

| Código | Requisito |
|---|---|
| RF01 | Cadastrar conta (papel `USUARIO`) e autenticar com e-mail e senha |
| RF02 | Abrir chamado com título, descrição e categoria (nasce com a prioridade padrão) |
| RF03 | Listar chamados (o `USUARIO` vê só os próprios; `AGENTE`/`ADMIN` veem todos) |
| RF04 | Buscar chamados por texto e filtrar por status e atribuição |
| RF05 | Ver o detalhe de um chamado com seus comentários |
| RF06 | Comentar em um chamado |
| RF07 | Alterar o status de um chamado (`AGENTE`/`ADMIN`) |
| RF08 | Definir ou assumir o responsável e definir a prioridade de um chamado (`AGENTE`/`ADMIN`) |
| RF09 | Editar e excluir chamado (solicitante enquanto "Aberto"; suporte/admin) |
| RF10 | Cadastrar, editar e excluir categorias (`ADMIN`) |
| RF11 | Cadastrar, editar, excluir usuários e definir papéis (`ADMIN`), sem alterar o próprio papel |
| RF12 | Personalizar prioridades (nome, cor, nível, padrão) e tipos de chamado (nome, cor, ícone) (`ADMIN`) |
| RF13 | Filtrar a fila por prioridade, tipo e categoria e ordenar por urgência; lista paginada |
| RF14 | Dashboard com indicadores e gráficos dos chamados (`ADMIN`) |
| RF15 | Registrar em auditoria logins, falhas de login, cadastros, criações, alterações, exclusões e acessos negados, consultável só pelo `ADMIN` |
| RF16 | Atualizar a lista e o detalhe em tempo real e avisar (toast) quando outra pessoa cria, altera, exclui ou comenta um chamado que o usuário pode ver |

## 7. Requisitos não funcionais

| Código | Requisito |
|---|---|
| RNF01 | A interface deverá funcionar em computadores e celulares (layout responsivo) |
| RNF02 | Apenas usuários autenticados (JWT) poderão acessar as áreas internas |
| RNF03 | As senhas deverão ser armazenadas como hash bcrypt (com salt), nunca em texto puro |
| RNF04 | A autorização por papel deverá ser validada no backend, não só na interface |
| RNF05 | A aplicação deverá rodar em containers e escalar horizontalmente (HPA no Kubernetes) |
| RNF06 | As páginas principais deverão carregar em até 3 segundos |
| RNF07 | Toda alteração deverá passar por CI (testes unitários, testes e2e da API e da interface, type-check, lint e build) antes do merge |
| RNF08 | Logs de auditoria nunca deverão conter senhas ou tokens |
| RNF09 | O acesso a chamados de outros usuários deverá responder 404 (proteção contra IDOR) e ficar registrado |
| RNF10 | Listagens deverão ser paginadas no servidor (máx. 100 itens por página) |

## 8. MVP

**Dentro do MVP:**

- cadastro e login com JWT;
- abertura, listagem e detalhe de chamados;
- comentários;
- mudança de status e responsável pela equipe;
- categorias e usuários gerenciados pelo administrador;
- deploy com Docker Compose (dev) e Kubernetes (Ingress + HPA).

**Fora do MVP:**

- anexos (prints, arquivos) nos chamados;
- notificações por e-mail;
- SLA com prazo e alerta de atraso;
- exportação de relatórios (PDF/CSV);
- avaliação do atendimento pelo solicitante;
- refresh token com cookie HttpOnly.

A atualização em tempo real também ficou fora do MVP, mas foi entregue depois
dele (item 15 do backlog).

## 9. Backlog priorizado (MoSCoW)

| # | Item | Prioridade |
|---|---|---|
| 1 | Login e cadastro com JWT | Must Have |
| 2 | Abrir chamado | Must Have |
| 3 | Listar e ver detalhe de chamados | Must Have |
| 4 | Comentários | Must Have |
| 5 | Mudar status e responsável | Must Have |
| 6 | Permissões por papel | Must Have |
| 7 | Gestão de categorias | Should Have |
| 8 | Gestão de usuários e papéis | Should Have |
| 9 | Busca e filtros na fila | Should Have |
| 10 | Editar e excluir chamado | Should Have |
| 11 | Dashboard, auditoria e personalização (prioridades/tipos) | Should Have |
| 12 | Testes e2e da API (Supertest) e da interface (Playwright) no CI | Should Have |
| 13 | Publicação das imagens no registry (GHCR) a cada release | Should Have |
| 14 | Refresh token em cookie HttpOnly | Could Have |
| 15 | Atualização em tempo real (SSE) | Could Have |
| 16 | Notificações por e-mail | Could Have |
| 17 | Anexos nos chamados | Could Have |
| 18 | SLA e exportação de relatórios | Won't Have Now |

Situação: itens 1 a 13 e 15 entregues; 14, 16, 17 e 18 ficam para versões futuras.

## 10. Arquitetura

```
Cliente (navegador)
   │
   ▼
Ingress (ingress-nginx, NodePort 30080 → localhost:8080)
   ├── /api ──► Service backend (ClusterIP) ──► Pods NestJS (HPA 2–8) ──► Service postgres ──► Pod PostgreSQL (PVC)
   └── /    ──► Service projeto-nginx (ClusterIP) ──► Pods NGINX com o dist/ do Vue (HPA 3–10)
```

Configuração fora da imagem: `ConfigMap backend-config` (valores não sensíveis)
e `Secret`s (`backend-secret`, `postgres-secret`).

## 11. Tecnologias

| Camada | Tecnologia |
|---|---|
| Frontend | Vue 3 + TypeScript, Vue Router, Pinia, PrimeVue (tema Aura), Tailwind CSS, Vite |
| Backend | Node.js, NestJS, Prisma, JWT, Swagger, SSE (Server-Sent Events) |
| Banco | PostgreSQL (também usado como canal entre réplicas com `LISTEN/NOTIFY`) |
| Infra | Docker, Docker Compose, Kubernetes (Kind), Ingress NGINX, HPA, Metrics Server |
| CI/CD | GitHub Actions, tags SemVer, GitHub Releases e GitHub Container Registry (GHCR) |
| Testes | Jest (unitários), Supertest (e2e da API), Playwright (e2e da interface), vue-tsc, ESLint e oxlint |

## 12. Resultados esperados

- nenhum pedido de suporte perdido: tudo vira um chamado numerado;
- solicitante acompanha o andamento sem precisar cobrar ninguém;
- equipe prioriza pela fila, por prioridade e por responsável;
- histórico pronto para, numa próxima versão, gerar relatórios de problemas recorrentes.
