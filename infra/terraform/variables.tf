variable "location" {
  description = "Azure region. The student account only allows a few."
  type        = string
  default     = "northcentralus"
}

variable "vm_size" {
  description = "VM size. B2as_v2 has 2 vCPUs and 8 GB of RAM."
  type        = string
  default     = "Standard_B2as_v2"
}

variable "dns_label" {
  description = "First part of the public DNS name. Must be unique in the region."
  type        = string
}
