# Infrastructure

One command creates the whole environment on Azure, and one command destroys it.
Run them in Azure Cloud Shell (Bash).

```bash
bash infra/infra.sh up       # network, firewall, VM, K3s, then the app in dev, recette and prod
bash infra/infra.sh status   # nodes, pods, autoscaling and memory
bash infra/infra.sh app      # deploy the app again
bash infra/infra.sh github   # values to save in GitHub, needed once
bash infra/infra.sh ssh      # shell on the VM
bash infra/infra.sh down     # destroy it, to save credit
```

- **Terraform** (`terraform/`) creates the resource group, network, firewall, public IP and VM,
  using two reusable modules. Its state is in Azure Storage, which locks it during each run.
- **Ansible** (`ansible/`) installs security updates and K3s, then creates the namespaces, permissions and
  database passwords. It can run again without breaking anything.
- Only ports 22 (SSH, keys only), 80 and 443 are open. The Kubernetes API is not exposed.

## Deployment

- `k8s/base` describes the app, and `k8s/overlays` holds what changes in dev, recette and prod.
- After each merge, GitHub Actions deploys to dev, then recette, then prod once someone approves it.
- **Rollback:** Actions → Deploy → Run workflow, choose the environment and paste an older commit SHA.
- GitHub connects as `deploy`, which is not root, can't read secrets and only has access to the app's namespaces.
