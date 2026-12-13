variable "docker_host" {
  description = "Docker Engine endpoint. Linux/macOS/WSL: unix:///var/run/docker.sock, Windows Docker Desktop: npipe:////./pipe/docker_engine"
  type        = string
  default     = "unix:///var/run/docker.sock"
}

variable "environment" {
  description = "Environment name, used as a prefix for every resource"
  type        = string
  default     = "dev"

  validation {
    condition     = contains(["dev", "staging", "prod"], var.environment)
    error_message = "environment must be one of: dev, staging, prod."
  }
}

variable "app_port" {
  description = "Host port that the application is published on"
  type        = number
  default     = 8081

  validation {
    condition     = var.app_port > 1024 && var.app_port < 65536
    error_message = "app_port must be between 1025 and 65535."
  }
}

variable "app_version" {
  description = "Tag given to the application image built from the repository"
  type        = string
  default     = "1.0.0"
}

variable "postgres_image" {
  description = "PostgreSQL image used for the database container"
  type        = string
  default     = "postgres:17-alpine"
}

variable "db_name" {
  description = "Database name"
  type        = string
  default     = "students"
}

variable "db_user" {
  description = "Database user"
  type        = string
  default     = "sms"
}

variable "db_password" {
  description = "Database password"
  type        = string
  default     = "sms_tf_password"
  sensitive   = true
}
