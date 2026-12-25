locals {
  name = "myfarm"
  tags = {
    project    = "myfarm"
    managed_by = "terraform"
  }
}

resource "azurerm_resource_group" "main" {
  name     = "rg-${local.name}"
  location = var.location
  tags     = local.tags
}

# A new SSH key for each environment. It is stored in the state, which is private.
resource "tls_private_key" "ssh" {
  algorithm = "ED25519"
}

module "network" {
  source = "./modules/network"

  name                = local.name
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name
  dns_label           = var.dns_label
  tags                = local.tags
}

module "vm" {
  source = "./modules/vm"

  name                = local.name
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name
  size                = var.vm_size
  subnet_id           = module.network.subnet_id
  public_ip_id        = module.network.public_ip_id
  ssh_public_key      = tls_private_key.ssh.public_key_openssh
  custom_data = base64encode(join("\n", ["#cloud-config", yamlencode({
    ssh_keys = {
      ed25519_private = "${var.ssh_host_private_key}\n" # SSH refuses a key without a final line break
      ed25519_public  = var.ssh_host_public_key
    }
  })]))
  tags = local.tags
}
