#!/usr/bin/env bash
# Prints the Kubernetes files of one environment, ready for "kubectl apply -f -".
#
#   render.sh ENVIRONMENT VERSION FQDN IP          the files
#   render.sh --host ENVIRONMENT FQDN IP           only the public host name
set -euo pipefail

host_for() {
  case "$1" in
    prod) echo "$2" ;;
    # Azure gives one DNS name per server. sslip.io gives the others for free:
    # recette.1-2-3-4.sslip.io always points to 1.2.3.4.
    dev | recette) echo "$1.${3//./-}.sslip.io" ;;
    *) echo "Unknown environment: $1" >&2; return 1 ;;
  esac
}

if [ "$1" = --host ]; then
  host_for "$2" "$3" "$4"
  exit
fi

host=$(host_for "$1" "$3" "$4")
if [[ ! "$2" =~ ^[0-9a-f]{40}$ ]]; then
  echo "The version must be a full 40-character commit SHA, not '$2'" >&2
  exit 1
fi
kubectl kustomize "$(dirname "${BASH_SOURCE[0]}")/overlays/$1" |
  sed -e "s/:APP_VERSION/:$2/" -e "s/APP_HOST/$host/"
