#!/usr/bin/env bash
# Creates or destroys the whole environment with one command. Made for Azure Cloud Shell.
#
#   up             create or update the server and the cluster, then deploy the app
#   up --no-app    the same, without the app
#   app            deploy the app in dev, recette and prod
#   monitoring     deploy Prometheus, Grafana, Loki and Alertmanager
#   slack          save the Slack address that receives the alerts (once)
#   grafana        show the address and password of Grafana
#   status         show the cluster
#   github         show the values GitHub Actions needs (once)
#   ssh            open a shell on the VM
#   down           destroy everything except the storage (Terraform state and keys)
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

case "${1:-}" in
  up | app | monitoring | slack | grafana | status | github | ssh | down) ;;
  *) sed -n '4,13s/^# *//p' infra.sh >&2; exit 1 ;;
esac

LOCATION=northcentralus
STATE_RG=rg-myfarm-tfstate
WORK="$PWD/.generated"
umask 077
mkdir -p "$WORK"

ARM_SUBSCRIPTION_ID=$(az account show --query id -o tsv)
export ARM_SUBSCRIPTION_ID
# These names must be unique in Azure, so they end with a hash of the subscription ID.
SUFFIX=$(printf '%s' "$ARM_SUBSCRIPTION_ID" | sha256sum | cut -c1-10)
export AZURE_STORAGE_ACCOUNT="myfarmtf$SUFFIX"
export TF_VAR_location="$LOCATION"
export TF_VAR_dns_label="myfarm-$SUFFIX"
FQDN="$TF_VAR_dns_label.$LOCATION.cloudapp.azure.com"

tf() { terraform -chdir=terraform "$@"; }

# Terraform can't store its state in an account that doesn't exist yet: create it once.
prepare_storage() {
  if ! az storage account show -g "$STATE_RG" -n "$AZURE_STORAGE_ACCOUNT" -o none 2>/dev/null; then
    echo "== First run: creating the storage for the Terraform state"
    for service in Microsoft.Compute Microsoft.Network Microsoft.Storage; do
      az provider register --namespace "$service" --wait
    done
    az group create -n "$STATE_RG" -l "$LOCATION" -o none
    az storage account create -g "$STATE_RG" -n "$AZURE_STORAGE_ACCOUNT" -l "$LOCATION" \
      --sku Standard_LRS --min-tls-version TLS1_2 --allow-blob-public-access false -o none
  fi
  AZURE_STORAGE_KEY=$(az storage account keys list -g "$STATE_RG" -n "$AZURE_STORAGE_ACCOUNT" \
    --query '[0].value' -o tsv --only-show-errors)
  export AZURE_STORAGE_KEY ARM_ACCESS_KEY="$AZURE_STORAGE_KEY"
  for container in tfstate keys; do
    az storage container-rm create --storage-account "$AZURE_STORAGE_ACCOUNT" -g "$STATE_RG" \
      -n "$container" -o none
  done
}

# Two keys outlive the VM, so GitHub keeps working after "down" then "up":
# ssh_host is the server's identity, deploy is the key GitHub Actions connects with.
prepare_keys() {
  local key exists
  for key in ssh_host deploy; do
    rm -f "${WORK:?}/${key:?}" "${WORK:?}/${key:?}.pub"
    exists=$(az storage blob exists -c keys -n "$key" --query exists -o tsv)
    if [ "$exists" = true ]; then
      az storage blob download -c keys -n "$key" -f "$WORK/$key" --no-progress -o none
      chmod 600 "$WORK/$key"
    else
      ssh-keygen -q -t ed25519 -N '' -C "myfarm-$key" -f "$WORK/$key"
      az storage blob upload -c keys -n "$key" -f "$WORK/$key" --no-progress -o none
    fi
    ssh-keygen -y -f "$WORK/$key" | cut -d' ' -f1,2 > "$WORK/$key.pub"
  done
  TF_VAR_ssh_host_private_key=$(cat "$WORK/ssh_host")
  TF_VAR_ssh_host_public_key=$(cat "$WORK/ssh_host.pub")
  export TF_VAR_ssh_host_private_key TF_VAR_ssh_host_public_key
}

prepare() {
  prepare_storage
  prepare_keys
  tf init -input=false -reconfigure -backend-config="storage_account_name=$AZURE_STORAGE_ACCOUNT"
}

prepare_ansible() {
  if [ ! -x "$HOME/.venv-ansible/bin/ansible-playbook" ]; then
    echo "== Installing Ansible"
    python3 -m venv "$HOME/.venv-ansible"
    "$HOME/.venv-ansible/bin/pip" install --quiet 'ansible-core>=2.17,<2.23'
  fi
}

load_connection() {
  IP=$(tf output -raw public_ip)
  VM_USER=$(tf output -raw admin_username)
  tf output -raw ssh_private_key > "$WORK/id_ed25519"
  echo "$IP $(cat "$WORK/ssh_host.pub")" > "$WORK/known_hosts"
  SSH_OPTS=(-i "$WORK/id_ed25519" -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes
    -o "UserKnownHostsFile=$WORK/known_hosts")
}

on_vm() { ssh "${SSH_OPTS[@]}" "$VM_USER@$IP" "$@"; }

configure() {
  prepare_ansible
  ANSIBLE_CONFIG="$PWD/ansible/ansible.cfg" "$HOME/.venv-ansible/bin/ansible-playbook" \
    -i "$IP," --private-key "$WORK/id_ed25519" \
    --ssh-common-args "-o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=$WORK/known_hosts" \
    -e "{\"ansible_user\": \"$VM_USER\", \"deploy_public_key\": \"$(cat "$WORK/deploy.pub")\"}" \
    ansible/site.yml
}

# Puts the version on GitHub's main branch in every environment.
# To use another one: APP_VERSION=<commit SHA> bash infra/infra.sh app
deploy_app() {
  local version environment
  version=${APP_VERSION:-$(git ls-remote origin refs/heads/main | cut -f1)}
  echo "== Deploying version $version"
  for environment in dev recette prod; do
    bash ../k8s/render.sh "$environment" "$version" "$FQDN" "$IP" | on_vm sudo k3s kubectl apply -f -
  done
  for environment in dev recette prod; do
    on_vm sudo k3s kubectl -n "myfarm-$environment" rollout status statefulset/db --timeout=240s
    on_vm sudo k3s kubectl -n "myfarm-$environment" rollout status deployment/backend --timeout=240s
    on_vm sudo k3s kubectl -n "myfarm-$environment" rollout status deployment/frontend --timeout=240s
    echo "== $environment: http://$(bash ../k8s/render.sh --host "$environment" "$FQDN" "$IP")"
  done
}

# Small secrets kept in the private storage, next to the keys, so they survive "down".
read_stored() {
  [ "$(az storage blob exists -c keys -n "$1" --query exists -o tsv)" = true ] || return 1
  az storage blob download -c keys -n "$1" -f "$WORK/$1" --overwrite true --no-progress -o none
}

store() {
  az storage blob upload -c keys -n "$1" -f "$WORK/$1" --overwrite true --no-progress -o none
}

prepare_grafana_password() {
  read_stored grafana_password && return
  openssl rand -hex 16 | tr -d '\n' > "$WORK/grafana_password"
  store grafana_password
}

apply_secret() {
  kubectl create secret generic "$@" -n monitoring --dry-run=client -o yaml | on_vm sudo k3s kubectl apply -f -
}

deploy_monitoring() {
  local config=silent workload
  local slack=()
  echo "== Deploying the monitoring"
  prepare_grafana_password
  if read_stored slack_url; then
    config=slack
    slack=(--from-file="slack_url=$WORK/slack_url")
  else
    echo "== No Slack address saved: alerts will only show in Grafana. To add one: bash infra/infra.sh slack"
  fi
  kubectl kustomize ../k8s/monitoring |
    sed -e "s/PROD_HOST/$FQDN/" \
      -e "s/RECETTE_HOST/$(bash ../k8s/render.sh --host recette "$FQDN" "$IP")/" \
      -e "s/DEV_HOST/$(bash ../k8s/render.sh --host dev "$FQDN" "$IP")/" \
      -e "s/GRAFANA_HOST/grafana.${IP//./-}.sslip.io/" |
    on_vm sudo k3s kubectl apply -f -
  apply_secret grafana --from-file="password=$WORK/grafana_password"
  apply_secret alertmanager --from-file="alertmanager.yml=../k8s/monitoring/alertmanager/$config.yml" "${slack[@]}"
  on_vm sudo k3s kubectl -n monitoring rollout restart deployment/alertmanager
  for workload in prometheus alertmanager blackbox loki alloy grafana; do
    on_vm sudo k3s kubectl -n monitoring rollout status "deployment/$workload" --timeout=300s
  done
  show_grafana
}

show_grafana() {
  echo "== Grafana: http://grafana.${IP//./-}.sslip.io (user: admin, password: bash infra/infra.sh grafana)"
}

case "$1" in
  up)
    prepare
    tf apply -input=false -auto-approve
    load_connection
    configure
    deploy_monitoring
    if [ "${2:-}" = --no-app ]; then
      echo "== The cluster is ready, without the app: http://$FQDN"
    else
      deploy_app
    fi
    ;;
  app)
    prepare > /dev/null
    load_connection
    deploy_app
    ;;
  monitoring)
    prepare > /dev/null
    load_connection
    deploy_monitoring
    ;;
  slack)
    prepare_storage
    read -rsp "Paste the Slack webhook address (it stays hidden), then press Enter: " url
    echo
    if [[ ! "$url" =~ ^https://hooks\.slack\.com/services/[A-Za-z0-9/]+$ ]]; then
      echo "That is not a Slack webhook address. It starts with https://hooks.slack.com/services/" >&2
      exit 1
    fi
    printf '%s' "$url" > "$WORK/slack_url"
    store slack_url
    echo "== Saved. Now run: bash infra/infra.sh monitoring"
    ;;
  grafana)
    prepare > /dev/null
    load_connection
    prepare_grafana_password
    show_grafana
    echo "== Password: $(cat "$WORK/grafana_password")"
    ;;
  status)
    prepare > /dev/null
    load_connection
    on_vm 'sudo k3s kubectl get nodes; sudo k3s kubectl get pods,hpa,ingress -A; free -h'
    ;;
  github)
    prepare_storage
    prepare_keys
    printf '\n--- Variable DEPLOY_HOST\n%s\n' "$FQDN"
    printf '\n--- Variable DEPLOY_KNOWN_HOSTS\n%s %s\n' "$FQDN" "$(cat "$WORK/ssh_host.pub")"
    printf '\n--- Secret DEPLOY_SSH_KEY (private: never share it or screenshot it)\n%s\n' "$(cat "$WORK/deploy")"
    ;;
  ssh)
    prepare > /dev/null
    load_connection
    on_vm
    ;;
  down)
    prepare
    tf destroy -input=false -auto-approve
    rm -f "${WORK:?}/id_ed25519" "${WORK:?}/known_hosts" "${WORK:?}/ssh_host" "${WORK:?}/deploy" \
      "${WORK:?}/slack_url" "${WORK:?}/grafana_password"
    echo "== Destroyed. Only the storage is left, in $STATE_RG."
    ;;
esac
