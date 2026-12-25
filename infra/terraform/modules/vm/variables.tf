variable "name" {
  type = string
}

variable "location" {
  type = string
}

variable "resource_group_name" {
  type = string
}

variable "size" {
  type = string
}

variable "subnet_id" {
  type = string
}

variable "public_ip_id" {
  type = string
}

variable "ssh_public_key" {
  type = string
}

variable "custom_data" {
  description = "cloud-init configuration, in base64."
  type        = string
  sensitive   = true
}

variable "admin_username" {
  type    = string
  default = "azureuser"
}

variable "tags" {
  type    = map(string)
  default = {}
}
