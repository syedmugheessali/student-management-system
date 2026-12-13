terraform {
  required_version = ">= 1.5.0"

  required_providers {
    docker = {
      source  = "kreuzwerker/docker"
      version = "~> 3.0"
    }
  }
}

# Local, free infrastructure: the Docker Engine on this machine.
provider "docker" {
  host = var.docker_host
}
