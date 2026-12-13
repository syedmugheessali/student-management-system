# Submission guide: steps and screenshot checklist

Work through this list in order. Each **📸** marks a screenshot to put in the report.

> **If Docker cannot run on your PC** (for example, CPU virtualization is turned off in the BIOS), every Docker, Terraform and Ansible step still runs for real in GitHub Actions on each push to `main`:
> * The **Docker**, **Terraform** and **Ansible** job logs are your execution output for Tasks 4–6.
> * The **Deploy v1.0.0, Update to Latest** job deploys release v1.0.0 with Docker Compose, then drives the app in Chromium (add, view, update, delete). It then deploys the latest version and checks that the data survived and that search works. Its screenshots and `docker compose ps` output are attached to the run as the `deployment-evidence` artifact (Task 7).

## Step 0: Install the tools

1. Docker Desktop: install it, start it, and check that `docker version` works in PowerShell.
2. Terraform: `winget install Hashicorp.Terraform`, then open a new PowerShell window and run `terraform version`.
3. WSL + Ansible (for Task 6):
   ```powershell
   wsl --install -d Ubuntu          # reboot if asked, then create a Linux user
   ```
   In Docker Desktop, go to *Settings → Resources → WSL integration* and enable **Ubuntu**. Then, inside Ubuntu:
   ```bash
   sudo apt update && sudo apt install -y ansible
   ansible --version
   ```

## Task 1: Source code management (Git + GitHub)

The local repository already has the history this task needs: `main`, `development`, `feature/student-search`, several commits, and a merge of the feature branch into `development`.

1. Create an **empty** repository on GitHub named `student-management-system`. Do not add a README or a .gitignore.
2. Push everything:
   ```powershell
   cd F:\devops\student-management-system
   git remote add origin https://github.com/<your-username>/student-management-system.git
   git push -u origin main
   git push origin development feature/student-search
   git push origin --tags
   ```
3. On GitHub, set **development** as a protected branch (optional; it looks good).

📸 Screenshots:
- [ ] Repository home page with the file list
- [ ] Branches page (`/branches`) showing `main`, `development`, `feature/student-search`
- [ ] Commits page (`/commits/main`)
- [ ] `git log --oneline --graph --all` in the terminal (shows the feature branch merged into development)
- [ ] Network graph: *Insights → Network*

## Task 2: CI with GitHub Actions

Pushing in Task 1 already started the pipeline.

📸 Screenshots:
- [ ] *Actions* tab listing the successful **CI/CD Pipeline** runs
- [ ] One run opened, with all 4 jobs green (Build/Lint/Test → Docker, Terraform, Ansible)
- [ ] The **Build, Lint & Test** job expanded, showing *Checkout source code*, *Install dependencies (build)* and *Run automated tests*

Submit: `.github/workflows/ci.yml`

## Task 3: Automated testing

```powershell
npm install
npm run lint
npm test -- --verbose
npm run test:coverage
```

📸 Screenshots:
- [ ] Terminal output of `npm test -- --verbose` (29 passing tests)
- [ ] Coverage table from `npm run test:coverage`
- [ ] Test step output in GitHub Actions

Submit: the `tests/` folder.

## Task 4: Docker

```powershell
docker build -t sms-app:1.0.0 .
docker images sms-app
docker run -d --name sms -p 3000:3000 sms-app:1.0.0
docker ps
# open http://localhost:3000 in the browser
docker rm -f sms

docker compose up -d --build
docker compose ps
```

📸 Screenshots:
- [ ] `docker build` output and `docker images`
- [ ] `docker run` + `docker ps` showing the port mapping `0.0.0.0:3000->3000/tcp`
- [ ] `docker compose ps` showing `app` and `db` both **healthy**
- [ ] Docker Desktop *Containers* view

Submit: `Dockerfile`, `docker-compose.yml`, `.dockerignore`

## Task 5: Terraform

Stop the Compose stack first if you are short on memory (`docker compose down`). Terraform uses port 8081, so the two can also run side by side.

```powershell
cd terraform
copy terraform.tfvars.example terraform.tfvars
terraform init
terraform validate
terraform plan
terraform apply        # type yes
terraform output
docker ps              # shows sms-dev-app and sms-dev-db
# open http://localhost:8081
terraform destroy      # type yes
cd ..
```

📸 Take one screenshot after each command: init, validate, plan, apply, output, `docker ps`, the browser on :8081, and destroy.

Submit: `terraform/versions.tf`, `variables.tf`, `main.tf`, `outputs.tf`, `terraform.tfvars.example`, `.terraform.lock.hcl`

## Task 6: Ansible (in WSL Ubuntu)

```bash
cd /mnt/f/devops/student-management-system/ansible
ansible-inventory -i inventory.ini --list
ansible-playbook -i inventory.ini playbook.yml --syntax-check
ansible-playbook -i inventory.ini playbook.yml -K      # FIRST run  -> changed=N
ansible-playbook -i inventory.ini playbook.yml -K      # SECOND run -> changed=0
curl http://localhost:8090/health
```

📸 Screenshots:
- [ ] `ansible-inventory --list` output
- [ ] First run, including the PLAY RECAP with `changed` > 0
- [ ] Second run, with the PLAY RECAP showing **changed=0**. This is the idempotency proof.
- [ ] Browser on http://localhost:8090

If WSL is not available, the **Ansible Configuration & Idempotency** job in GitHub Actions runs the same playbook twice and fails if the second run changes anything. A screenshot of that log also works as execution output.

Submit: `ansible/inventory.ini`, `ansible/playbook.yml`, `ansible/templates/`, `ansible/ansible.cfg`

Clean up when done: `docker compose -p sms-ansible -f ~/sms-deploy/docker-compose.yml down -v`

## Task 7: Deployment, all four functions, and an update

1. Deploy **v1.0.0**:
   ```powershell
   git checkout v1.0.0
   docker compose up -d --build
   ```
   Open http://localhost:8080. The header shows **v1.0.0 · postgres**.

   📸 Screenshots:
   - [ ] **Add**: fill in the form, click *Add student*, and capture the green "Added …" message and the row in the table
   - [ ] **View**: the table with 2 or 3 students
   - [ ] **Update**: click *Edit*, change the semester, then *Save changes*
   - [ ] **Delete**: click *Delete*, confirm, and show that the row is gone

2. Deploy the **updated version v1.1.0** (adds student search):
   ```powershell
   git checkout main
   docker compose up -d --build
   docker compose ps
   ```
   📸 Screenshots:
   - [ ] Terminal showing the rebuild and the `app` container being recreated
   - [ ] Browser header now shows **v1.1.0**, with the new search box filtering students. The students added earlier are still there, because PostgreSQL data lives on the `db-data` volume.

3. Optional: `node scripts/smoke-test.js http://localhost:8080` checks all four functions automatically. 📸

Submit: `docker-compose.yml`, `.env.example`, `scripts/smoke-test.js`

## What to hand in

- [ ] GitHub repository URL
- [ ] A ZIP of the repository with all editable source files (or the GitHub URL, if your instructor accepts that)
- [ ] A report (Word/PDF) with the screenshots above, grouped by task
