# Infrastructure

One command creates the whole environment on Azure, and one command destroys it.
Run them in Azure Cloud Shell (Bash).

```bash
bash infra/infra.sh up       # network, firewall, VM, then K3s
bash infra/infra.sh status   # nodes, pods and memory
bash infra/infra.sh ssh      # shell on the VM
bash infra/infra.sh down     # destroy it, to save credit
```

- **Terraform** (`terraform/`) creates the resource group, network, firewall, public IP and VM,
  using two reusable modules. Its state is in Azure Storage, which locks it during each run.
- **Ansible** (`ansible/`) installs security updates and K3s. It can run again without breaking anything.
- Only ports 22 (SSH, keys only), 80 and 443 are open. The Kubernetes API is not exposed.
