variable "name" {
  type = string
}

variable "location" {
  type = string
}

variable "resource_group_name" {
  type = string
}

variable "dns_label" {
  type = string
}

variable "tags" {
  type    = map(string)
  default = {}
}
