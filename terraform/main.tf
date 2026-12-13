locals {
  prefix   = "sms-${var.environment}"
  app_root = abspath("${path.module}/..")

  # Hash of the application source so a code change triggers an image rebuild.
  source_hash = sha1(join("", [
    for f in sort(concat(
      tolist(fileset(local.app_root, "src/**")),
      tolist(fileset(local.app_root, "public/**")),
      ["package.json", "package-lock.json", "Dockerfile"],
    )) : filesha1("${local.app_root}/${f}")
  ]))
}

# 1. Private network shared by the app and database containers
resource "docker_network" "app_net" {
  name = "${local.prefix}-network"
}

# 2. Persistent volume for PostgreSQL data
resource "docker_volume" "db_data" {
  name = "${local.prefix}-db-data"
}

# 3. Images
resource "docker_image" "postgres" {
  name         = var.postgres_image
  keep_locally = true
}

resource "docker_image" "app" {
  name = "sms-app-tf:${var.app_version}"

  build {
    context    = local.app_root
    dockerfile = "Dockerfile"
  }

  triggers = {
    source_hash = local.source_hash
  }
}

# 4. Database container
resource "docker_container" "db" {
  name    = "${local.prefix}-db"
  image   = docker_image.postgres.image_id
  restart = "unless-stopped"

  env = [
    "POSTGRES_DB=${var.db_name}",
    "POSTGRES_USER=${var.db_user}",
    "POSTGRES_PASSWORD=${var.db_password}",
  ]

  networks_advanced {
    name    = docker_network.app_net.name
    aliases = ["db"]
  }

  volumes {
    volume_name    = docker_volume.db_data.name
    container_path = "/var/lib/postgresql/data"
  }

  healthcheck {
    test     = ["CMD-SHELL", "pg_isready -U ${var.db_user} -d ${var.db_name}"]
    interval = "5s"
    timeout  = "3s"
    retries  = 10
  }

  # Wait until PostgreSQL reports healthy before Terraform continues
  wait         = true
  wait_timeout = 90
}

# 5. Application container
resource "docker_container" "app" {
  name    = "${local.prefix}-app"
  image   = docker_image.app.image_id
  restart = "unless-stopped"

  env = [
    "PORT=3000",
    "NODE_ENV=production",
    "APP_VERSION=${var.app_version}",
    "DATABASE_URL=postgres://${var.db_user}:${var.db_password}@db:5432/${var.db_name}",
  ]

  ports {
    internal = 3000
    external = var.app_port
  }

  networks_advanced {
    name = docker_network.app_net.name
  }

  wait         = true
  wait_timeout = 90

  depends_on = [docker_container.db]
}
