# Student Management System: End-to-End DevOps Pipeline

**Course:** DevOps (SEN-429), Assignment 2, Fall 2026
**Student:** Syed Mughees Ali (02-131232-017)

A small web application for managing students (add, view, update, delete), delivered through an automated DevOps workflow:

| Stage | Tool | Where |
|---|---|---|
| Source code management | Git + GitHub (`main`, `development`, `feature/*`) | this repository |
| Build & continuous integration | GitHub Actions | [.github/workflows/ci.yml](.github/workflows/ci.yml) |
| Automated testing & code quality | Jest, Supertest, ESLint | [tests/](tests/), [eslint.config.js](eslint.config.js) |
| Containerization | Docker, Docker Compose | [Dockerfile](Dockerfile), [docker-compose.yml](docker-compose.yml) |
| Infrastructure as Code | Terraform (Docker provider, no cloud) | [terraform/](terraform/) |
| Configuration management | Ansible | [ansible/](ansible/) |
| Deployment | Docker Compose | [docker-compose.yml](docker-compose.yml), [scripts/smoke-test.js](scripts/smoke-test.js) |
| Monitoring & logging | Prometheus, Grafana, JSON logs | [monitoring/](monitoring/), [src/observability.js](src/observability.js) |
| Security scanning | npm audit, Trivy | [.github/workflows/ci.yml](.github/workflows/ci.yml) |

## Architecture

```
 Developer ──git push──▶ GitHub ──▶ GitHub Actions
                                     ├─ build-test : checkout → npm ci → ESLint → Jest (+coverage)
                                     ├─ docker     : docker build → docker compose up → smoke test
                                     ├─ terraform  : init → validate → plan → apply → output → destroy
                                     └─ ansible    : syntax-check → run → re-run (changed=0)

 Browser ──▶ :8080 ──▶ [ app container: Node.js 24 / Express ] ──▶ [ db container: PostgreSQL 17 ]
                                                               (private network, named volume)
```

* **Backend:** Node.js + Express REST API ([src/](src/)).
* **Frontend:** plain HTML/CSS/JS served by the same app ([public/](public/)).
* **Storage:** PostgreSQL when `DATABASE_URL` is set; otherwise an in-memory store (used for tests and quick local runs).

### REST API

| Function | Method & path | Success |
|---|---|---|
| Add a student | `POST /api/students` | `201` |
| View all students | `GET /api/students` | `200` |
| Search students (v1.1.0) | `GET /api/students?q=text` | `200` |
| View one student | `GET /api/students/:id` | `200` |
| Update a student | `PUT /api/students/:id` | `200` |
| Delete a student | `DELETE /api/students/:id` | `204` |
| Health check | `GET /health` | `200` |

Student body: `{ "name", "email", "enrollmentNo", "program", "semester" (1-8) }`. Invalid input returns `400`, a duplicate email/enrollment no. returns `409`, an unknown id returns `404`.

## Prerequisites (Windows)

| Tool | Install |
|---|---|
| Git | https://git-scm.com/download/win |
| Node.js 24 LTS | https://nodejs.org |
| Docker Desktop (uses WSL 2) | https://www.docker.com/products/docker-desktop |
| Terraform | `winget install Hashicorp.Terraform` |
| Ansible | Inside WSL Ubuntu: `sudo apt update && sudo apt install -y ansible` (Ansible does not run natively on Windows) |

For Ansible, install Ubuntu with `wsl --install -d Ubuntu`, then turn on *Docker Desktop → Settings → Resources → WSL integration → Ubuntu* so `docker` works inside WSL.

## 1. Run locally (no Docker)

```powershell
npm install
npm start                       # http://localhost:3000 (in-memory storage)
```

## 2. Tests and code quality (Task 3)

```powershell
npm run lint                    # ESLint
npm test                        # 34 Jest/Supertest test cases
npm run test:coverage           # with coverage report in coverage/
```

## 3. Docker (Task 4)

```powershell
docker build -t sms-app:1.0.0 .                       # build the image
docker run -d --name sms -p 3000:3000 sms-app:1.0.0   # run one container, host port 3000 -> container 3000
docker ps
docker rm -f sms

docker compose up -d --build                          # app + PostgreSQL
docker compose ps
```

Open http://localhost:8080.

## 4. Terraform (Task 5)

```powershell
cd terraform
copy terraform.tfvars.example terraform.tfvars   # sets docker_host for Windows
terraform init
terraform validate
terraform plan
terraform apply          # type "yes"
terraform output         # app_url = http://localhost:8081
terraform destroy        # type "yes"
```

Resources created: a Docker network, a Docker volume, the PostgreSQL and application images, and the database and application containers. Inputs are in [variables.tf](terraform/variables.tf), outputs in [outputs.tf](terraform/outputs.tf).

## 5. Ansible (Task 6), run from WSL Ubuntu

```bash
cd /mnt/f/devops/student-management-system/ansible
ansible-playbook -i inventory.ini playbook.yml -K     # 1st run: changed > 0
ansible-playbook -i inventory.ini playbook.yml -K     # 2nd run: changed=0  (idempotent)
```

The playbook installs system packages, checks Docker, creates the deployment directory, writes the `.env` and Compose files from templates, starts the stack, and waits for the health check. The app is then on http://localhost:8090.

## 6. Deployment and updates (Task 7)

```powershell
docker compose up -d --build                       # deploy
node scripts/smoke-test.js http://localhost:8080   # verifies add / view / update / delete
```

To deploy an updated version:

```powershell
git pull                                           # get the new code
docker compose up -d --build                       # rebuilds the image and replaces the app container
docker compose ps                                  # new container is up; database data is kept
```

The version shown in the page header (and at `/health`) changes after the update.

## 7. Monitoring, logging and security (v1.2.0)

**Monitoring.** The app exposes Prometheus metrics at `/metrics`: request count and latency by route and status, `students_total`, `app_database_up` and Node.js process metrics. Prometheus scrapes it every 5 s and evaluates the alert rules in [monitoring/prometheus/alerts.yml](monitoring/prometheus/alerts.yml): app down, database down, 5xx error ratio above 5 %, and p95 latency above 500 ms. Grafana loads the dashboard in [monitoring/grafana/dashboards/](monitoring/grafana/dashboards/) automatically.

```powershell
docker compose --profile monitoring up -d --build
# App http://localhost:8080 · Prometheus http://localhost:9090 · Grafana http://localhost:3001
```

**Logging.** Every request writes one JSON log line (time, level, method, path, route, status, duration). Docker keeps these logs with rotation (json-file driver, 3 x 10 MB per service): `docker compose logs app`.

**Security.** The **Security Scans** CI job runs `npm audit` on production dependencies and a Trivy scan of the Docker image. The job fails on any fixable HIGH or CRITICAL vulnerability. It also runs a Trivy configuration scan of the Dockerfile, Compose and Terraform files.

## Branching strategy

* `main`: production-ready code; tagged releases (`v1.0.0`, `v1.1.0`).
* `development`: integration branch; features merge here first.
* `feature/*`: one branch per feature, merged into `development`.

The CI pipeline runs on every push to these branches and on pull requests to `main` and `development`.
