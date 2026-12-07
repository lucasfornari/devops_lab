#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
CLUSTER_NAME="${KIND_CLUSTER_NAME:-fullstack}"
KIND_CONTEXT="kind-${CLUSTER_NAME}"
KIND_NODE_IMAGE="kindest/node:v1.36.1@sha256:3489c7674813ba5d8b1a9977baea8a6e553784dab7b84759d1014dbd78f7ebd5"

require_command() {
    command -v "$1" >/dev/null 2>&1 || {
        echo "Erro: comando '$1' não encontrado." >&2
        exit 1
    }
}

require_command docker
require_command kind
require_command kubectl
require_command curl

cd "$ROOT_DIR"

if ! kind get clusters | grep -Fxq "$CLUSTER_NAME"; then
    echo "Criando cluster Kind '$CLUSTER_NAME'..."
    kind create cluster --name "$CLUSTER_NAME" --image "$KIND_NODE_IMAGE" --config - <<EOF
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
  - role: control-plane
    extraPortMappings:
      - containerPort: 30080
        hostPort: 8080
        listenAddress: "127.0.0.1"
EOF
else
    echo "Cluster Kind '$CLUSTER_NAME' já existe."
fi

# Recreate the kubeconfig entry when a cluster was created from another shell
# or the local kubeconfig was removed.
kind export kubeconfig --name "$CLUSTER_NAME" >/dev/null
kubectl config use-context "$KIND_CONTEXT" >/dev/null

echo "Construindo imagens..."
docker build -f devops/nginx/Dockerfile.prod -t projeto-nginx:latest .
docker build -t projeto-backend:latest --target prod ./backend

echo "Carregando imagens no Kind..."
kind load docker-image projeto-nginx:latest --name "$CLUSTER_NAME"
kind load docker-image projeto-backend:latest --name "$CLUSTER_NAME"

echo "Instalando/atualizando Metrics Server..."
# Kind usa certificado self-signed no kubelet; sem --kubelet-insecure-tls o
# metrics-server rejeita a conexão (probe de prontidão falha com 500). Em vez
# de aplicar o manifest oficial e corrigir depois com "kubectl patch" — o que
# sempre criava um pod quebrado na transição até o patch ser aplicado — a
# flag é injetada no manifest (baixado cru via curl, sem passar por "kubectl
# apply --dry-run=client": isso faz o kubectl mesclar com o estado ao vivo do
# objeto e, para o APIService do metrics-server, grava resourceVersion/uid na
# annotation de last-applied-configuration, quebrando o apply seguinte com
# "resourceVersion: Invalid value: 0: must be specified for an update").
curl -sL https://github.com/kubernetes-sigs/metrics-server/releases/download/v0.9.1/components.yaml \
    | sed -E 's/^([[:space:]]*)- args:[[:space:]]*$/\1- args:\n\1  - --kubelet-insecure-tls/' \
    | kubectl apply -f -

METRICS_ARGS="$(
    kubectl -n kube-system get deployment metrics-server \
        -o jsonpath='{.spec.template.spec.containers[0].args[*]}'
)"
if [[ "$METRICS_ARGS" != *"--kubelet-insecure-tls"* ]]; then
    echo "Erro: não foi possível injetar --kubelet-insecure-tls no manifest do Metrics Server (o formato do YAML upstream pode ter mudado)." >&2
    exit 1
fi

echo "Aguardando Metrics Server..."
kubectl -n kube-system rollout status deployment/metrics-server --timeout=120s

JA_EXISTIA=false
if kubectl get deployment backend >/dev/null 2>&1; then
    JA_EXISTIA=true
fi

# O Postgres sobe antes do backend: se o banco estiver vazio, o último backup
# do "2 - terminar_kubernetes.sh" é restaurado antes das migrations e do seed.
echo "Subindo o Postgres..."
for manifest in postgres-secret postgres-pvc postgres-deployment postgres-service; do
    kubectl apply -f "$ROOT_DIR/k8s/$manifest.yaml"
done
kubectl rollout status deployment/postgres --timeout=180s

psql_no_cluster() {
    kubectl exec -i deployment/postgres -- sh -c 'psql -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" "$@"' psql "$@"
}

BACKUP="${BACKUP_ARQUIVO:-$(ls -1t "$ROOT_DIR"/backups/k8s-*.sql 2>/dev/null | head -n 1 || true)}"
BANCO_VAZIO="$(psql_no_cluster -tA -c "SELECT to_regclass('public._prisma_migrations') IS NULL")"
if [[ "${RESTAURAR_BACKUP:-1}" == "1" && "$BANCO_VAZIO" == "t" && -n "$BACKUP" ]]; then
    echo "Banco vazio: restaurando ${BACKUP#"$ROOT_DIR"/}..."
    psql_no_cluster < "$BACKUP"
elif [[ "$BANCO_VAZIO" == "t" ]]; then
    echo "Banco vazio e sem backup para restaurar: o seed cria os dados iniciais."
else
    echo "Banco já tem dados: nenhum backup restaurado."
fi

echo "Aplicando manifests Kubernetes..."
kubectl apply -f "$ROOT_DIR/k8s/"

# kubectl apply não recria Pods quando só a imagem :latest mudou.
if [[ "$JA_EXISTIA" == true ]]; then
    kubectl rollout restart deployment/backend deployment/projeto-nginx
fi

# Depois do k8s/: em clusters antigos a NodePort 30080 ainda era do projeto-nginx.
echo "Instalando/atualizando Ingress Controller..."
kubectl apply -f "$ROOT_DIR/k8s/ingress-nginx/"
kubectl -n ingress-nginx rollout status deployment/nginx-ingress-controller --timeout=180s

echo "Aguardando os deployments..."
kubectl rollout status deployment/postgres --timeout=180s
kubectl rollout status deployment/backend --timeout=180s
kubectl rollout status deployment/projeto-nginx --timeout=180s

echo
kubectl get pods

echo
kubectl get services

echo
kubectl get ingress

echo
if docker port "${CLUSTER_NAME}-control-plane" 30080/tcp >/dev/null 2>&1; then
    echo "Aplicação disponível em http://localhost:8080"
else
    echo "Este cluster foi criado sem o mapeamento da porta 8080. Recrie-o ou use:"
    echo "  kubectl -n ingress-nginx port-forward service/nginx-ingress-controller 8080:80"
fi
