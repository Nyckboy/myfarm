output "public_ip" {
  value = module.network.public_ip
}

output "fqdn" {
  value = module.network.fqdn
}

output "admin_username" {
  value = module.vm.admin_username
}

output "ssh_private_key" {
  value     = tls_private_key.ssh.private_key_openssh
  sensitive = true
}
