#!/usr/bin/env bash
# Creates or destroys the whole environment with one command. Made for Azure Cloud Shell.
#
#   bash infra/infra.sh up       create or update everything
#   bash infra/infra.sh down     destroy everything except the Terraform state
#   bash infra/infra.sh status   show the cluster
#   bash infra/infra.sh ssh      open a shell on the VM
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

case "${1:-}" in
  up | down | status | ssh) ;;
  *) echo "Usage: bash infra/infra.sh up|down|status|ssh" >&2; exit 1 ;;
esac

LOCATION=northcentralus
STATE_RG=rg-myfarm-tfstate
WORK="$PWD/.generated"
mkdir -p "$WORK" && chmod 700 "$WORK"

ARM_SUBSCRIPTION_ID=$(az account show --query id -o tsv)
export ARM_SUBSCRIPTION_ID
# These names must be unique in Azure, so they end with a hash of the subscription ID.
SUFFIX=$(printf '%s' "$ARM_SUBSCRIPTION_ID" | sha256sum | cut -c1-10)
STATE_ACCOUNT="myfarmtf$SUFFIX"
export TF_VAR_location="$LOCATION"
export TF_VAR_dns_label="myfarm-$SUFFIX"

tf() { terraform -chdir=terraform "$@"; }

# Terraform can't store its state in an account that doesn't exist yet: create it once.
prepare_state() {
  if ! az storage account show -g "$STATE_RG" -n "$STATE_ACCOUNT" -o none 2>/dev/null; then
    echo "== First run: creating the storage for the Terraform state"
    for service in Microsoft.Compute Microsoft.Network Microsoft.Storage; do
      az provider register --namespace "$service" --wait
    done
    az group create -n "$STATE_RG" -l "$LOCATION" -o none
    az storage account create -g "$STATE_RG" -n "$STATE_ACCOUNT" -l "$LOCATION" \
      --sku Standard_LRS --min-tls-version TLS1_2 --allow-blob-public-access false -o none
  fi
  az storage container-rm create --storage-account "$STATE_ACCOUNT" -g "$STATE_RG" -n tfstate -o none
  ARM_ACCESS_KEY=$(az storage account keys list -g "$STATE_RG" -n "$STATE_ACCOUNT" --query '[0].value' -o tsv)
  export ARM_ACCESS_KEY
  tf init -input=false -reconfigure -backend-config="storage_account_name=$STATE_ACCOUNT"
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
  (umask 077 && tf output -raw ssh_private_key > "$WORK/id_ed25519")
  SSH_OPTS=(-i "$WORK/id_ed25519" -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new
    -o "UserKnownHostsFile=$WORK/known_hosts")
}

case "$1" in
  up)
    prepare_state
    tf apply -input=false -auto-approve
    load_connection
    prepare_ansible
    ANSIBLE_CONFIG="$PWD/ansible/ansible.cfg" "$HOME/.venv-ansible/bin/ansible-playbook" \
      -i "$IP," -e "ansible_user=$VM_USER" --private-key "$WORK/id_ed25519" \
      --ssh-common-args "-o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new -o UserKnownHostsFile=$WORK/known_hosts" \
      ansible/site.yml
    echo "== Ready: http://$(tf output -raw fqdn)"
    ;;
  down)
    prepare_state
    tf destroy -input=false -auto-approve
    rm -f "$WORK/id_ed25519" "$WORK/known_hosts"
    echo "== Everything is destroyed. Only the Terraform state is left, in $STATE_RG."
    ;;
  status)
    prepare_state >/dev/null
    load_connection
    ssh "${SSH_OPTS[@]}" "$VM_USER@$IP" 'sudo k3s kubectl get nodes -o wide; sudo k3s kubectl get pods -A; free -h'
    ;;
  ssh)
    prepare_state >/dev/null
    load_connection
    ssh "${SSH_OPTS[@]}" "$VM_USER@$IP"
    ;;
esac
