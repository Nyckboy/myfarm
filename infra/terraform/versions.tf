terraform {
  required_version = ">= 1.9"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "5.16.0"
    }
    tls = {
      source  = "hashicorp/tls"
      version = "4.4.2"
    }
  }

  # Remote state in Azure Storage. Azure locks the file during each run, so two runs
  # can't change the infrastructure at once. infra.sh passes the storage account name.
  backend "azurerm" {
    container_name = "tfstate"
    key            = "myfarm.tfstate"
  }
}

provider "azurerm" {
  features {}

  # infra.sh registers the Azure services we use.
  resource_provider_registrations = "none"
}
