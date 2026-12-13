output "app_url" {
  description = "URL of the deployed Student Management System"
  value       = "http://localhost:${var.app_port}"
}

output "health_url" {
  description = "Health check endpoint"
  value       = "http://localhost:${var.app_port}/health"
}

output "app_container_name" {
  description = "Name of the application container"
  value       = docker_container.app.name
}

output "db_container_name" {
  description = "Name of the database container"
  value       = docker_container.db.name
}

output "network_name" {
  description = "Docker network connecting the containers"
  value       = docker_network.app_net.name
}

output "db_volume_name" {
  description = "Docker volume holding PostgreSQL data"
  value       = docker_volume.db_data.name
}

output "app_image" {
  description = "Application image name and tag"
  value       = docker_image.app.name
}
