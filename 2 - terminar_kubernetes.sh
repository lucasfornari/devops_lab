#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
CLUSTER_NAME="${KIND_CLUSTER_NAME:-fullstack}"
KIND_CONTEXT="kind-${CLUSTER_NAME}"

command -v kubectl >/dev/null 2>&1 || {
    echo "Erro: comando 'kubectl' não encontrado." >&2
    exit 1
}

command -v kind >/dev/null 2>&1 || {
    echo "Erro: comando 'kind' não encontrado." >&2
    exit 1
}

cd "$ROOT_DIR"

if kind get clusters | grep -Fxq "$CLUSTER_NAME"; then
    kind export kubeconfig --name "$CLUSTER_NAME" >/dev/null
    kubectl config use-context "$KIND_CONTEXT" >/dev/null

    # O banco vive dentro do cluster: sem o dump, destruir o cluster apaga os dados.
    if [[ "${SEM_BACKUP:-}" != "1" ]] && kubectl get deployment postgres >/dev/null 2>&1; then
        mkdir -p "$ROOT_DIR/backups"
        ARQUIVO="$ROOT_DIR/backups/k8s-$(date +%Y-%m-%d_%H-%M-%S).sql"
        echo "Salvando o banco em ${ARQUIVO#"$ROOT_DIR"/}..."
        if kubectl exec deployment/postgres -- sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB"' > "$ARQUIVO.parcial" \
            && [[ -s "$ARQUIVO.parcial" ]]; then
            mv "$ARQUIVO.parcial" "$ARQUIVO"
        else
            rm -f "$ARQUIVO.parcial"
            echo "Erro: não foi possível salvar o banco; nada foi removido." >&2
            echo "Para encerrar mesmo assim, sem backup: SEM_BACKUP=1 \"./2 - terminar_kubernetes.sh\"" >&2
            exit 1
        fi
    fi

    echo "Removendo deployments, services, HPAs, ingress, configmaps, secrets e PVCs..."
    kubectl delete -f "$ROOT_DIR/k8s/" --ignore-not-found
    kubectl delete -f "$ROOT_DIR/k8s/ingress-nginx/" --ignore-not-found

    echo "Destruindo cluster Kind '$CLUSTER_NAME'..."
    kind delete cluster --name "$CLUSTER_NAME"
else
    echo "Cluster Kind '$CLUSTER_NAME' não existe."
fi
