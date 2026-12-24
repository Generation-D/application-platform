# application-platform

## Admin-Bewertungsprozess

Der Ablauf unter `/admin/evaluation` ersetzt die Schritte 3 bis 5 des früheren
Bewertungsprozess-Repositories: Matching speichern, Bewerter per E-Mail
informieren, Entscheidungen setzen und Ergebnisse veröffentlichen. Beim
Veröffentlichen wird die Phase abgeschlossen; danach erscheinen die
Ergebnis-Texte im Bewerberportal.

Die Bewerter-CSV verwendet `name,email,new,max`. Die E-Mail-Adresse dient
nur zur Zustellung; der Portal-Login darf eine andere Adresse haben. Aktive
Bewerter können alle Bewerbungen einsehen. Beim Rundversand erhalten IT und
CMD Kopien in CC, damit sie einzelne Nachrichten bei Bedarf weiterleiten
können. Das Matching liegt als privates Objekt in Supabase Storage; ein
separates Mailarchiv wird nicht angelegt.

Die [lokale Testanleitung](docs/admin-evaluation-local-test.md) beschreibt
einen sicheren Durchlauf mit Mailpit; die
[E-Mail-Konfiguration](docs/reviewer-email-configuration.md) erklärt Vorlage,
Jahreswerte und SMTP.

## Local Testing

### 1. Prerequisites

- Make sure you have **Docker** running on your machine.
- Select/enable the right Supabase credentials in `frontend/.env` (LocalDB/ TestDB).
- Locally, `SMTP_HOST=host.docker.internal` and `SMTP_PORT=54325` send all
  emails (app and Supabase Auth) to Mailpit. Also set `SMTP_USER=` and
  `SMTP_PASSWORD=` (empty), because `supabase/config.toml` reads all four and
  Mailpit needs no login. On Linux, make that name resolve on the host once:

  ```bash
  echo "127.0.0.1 host.docker.internal" | sudo tee -a /etc/hosts
  ```

  Docker Desktop (Windows, macOS) adds it automatically.

- Supabase Auth verifies the Turnstile captcha. Locally, use Cloudflare's test keys, which always pass:
  `NEXT_PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA` and
  `TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA`.

### 2. Startup & Reset Supabase

To start the local database, auth, and storage services:

```bash
npx supabase start
```

_Note: This automatically provisions your database, applies all schema migrations (under `supabase/migrations/`), and loads seed data from `supabase/seed.sql`._

Once started, you can check the status of your local services and get your API keys at any time by running:

```bash
npx supabase status
```

**💡 Quick Links:**

- **Supabase Studio Dashboard**: [http://127.0.0.1:54323](http://127.0.0.1:54323) (visual table editor, auth logs, etc.)
- **Mailpit Testing Server**: [http://127.0.0.1:54324](http://127.0.0.1:54324) (view local registration/confirmation emails)

If you ever want to reset your local database to a clean seed state:

```bash
npx supabase db reset --local
```

_(If you need to stop services and delete the local docker volumes entirely, run `npx supabase stop --no-backup` followed by `npx supabase start`)_

### 3. Load Phase Configurations and Texts

`db reset` only loads the SQL seed. Phase definitions and localized texts must
be imported separately. First verify that `frontend/.env` points to
`http://127.0.0.1:54321`, then run:

```bash
cd frontend
npm install
npm run process:config -- ../apl_configs/apl_config_gend_all_phases.yml
npm run sync:texts -- ../texts
```

If `/admin/evaluation` displays `Es wurden keine Phasen gefunden`, this import
has not completed successfully. Check the command output and rerun it before
testing the admin workflow.

### 4. Startup Frontend

To launch the Next.js development server:

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the portal.

### 5. Running End-to-End (Cypress) Tests

To run end-to-end integration tests locally:

1. Ensure the frontend server is running in a separate terminal.
2. Run the Cypress tests from the `e2e` folder:

```bash
cd e2e
npm install
# To run tests headlessly
npx cypress run
# To open the Cypress GUI Test Runner
npx cypress open
```

### 6. Linting & Formatting

```bash
# Check for ESLint issues
cd frontend
npm run lint

# Check formatting (Prettier – check only, does not modify files)
npm run format

# Auto-fix all Prettier formatting issues
npx prettier --write --ignore-path .gitignore .
```

## Remote DB Workflow

### 1. Link the Supabase CLI to your project

You will have to authenticate yourself in the browser and select the correct project.

```bash
supabase login
supabase link
```

### 2. Reset the Linked Remote DB

> [!IMPORTANT]
> **Do NOT reset the database after the start of the competition year!**
> This command drops user-created entities and data in the linked remote database
> before replaying the migrations. Never run it against production.

```bash
supabase db reset --linked --no-seed
```

#### Migrations

Every competition year starts from an empty database, so
`supabase/migrations/20261127000000_baseline.sql` describes the complete schema
(tables, constraints, RLS, functions, storage) in its final state. Edit the
baseline directly between competition years. During a running year, add small
additional migrations on top instead, because the database then holds real data.
Access rules are covered by `supabase/tests/database/access_matrix.test.sql`
(`npx supabase test db`); extend it with every policy change.

### 3. Load Configurations and Texts to Remote / Staging

Both the configuration seeding and text synchronization scripts run against whatever database is currently selected/active in **`frontend/.env`** (e.g. Test or Prod).

To load configurations or sync texts to your remote environment, simply follow the exact same steps in [Load Phase Configurations and Texts](#3-load-phase-configurations-and-texts), ensuring you have enabled the correct remote credentials in your `.env` file first.

## Naming Convention

Everything in English (naming, comments, commits, ...)

- we strictly follow [PEP8](https://peps.python.org/pep-0008) naming convention for everything <https://peps.python.org/pep-0008/#prescriptive-naming-conventions>
- names end with the top-level relation, e.g.:
  - short_text_question for the short text questions database table
  - short_text_answer for the short text answers database table
  - application_table for the list of all applications
  - variable names contain the datatype if it is a "complex" data type (e.g., list, dict, ...)
- datetime format in scripts is "%Y-%m-%dT%H:%M:%S"
- date format in scripts is "%Y-%m-%d"

### "portected" keywords

| Keyword    | Explanation                                               |
| :--------- | :-------------------------------------------------------- |
| \_question | everything related to a question (e.g., )                 |
| \_answer   | an answer to a question for a specific application        |
| \_table    | for tables (database)                                     |
| \_list     | for lists in the code (instead of plural, easier to read) |
| \_dict     | for dictionaries                                          |
| choice     | multiple choice selection possibility                     |
| db         | database                                                  |

--> short_text_question_table for the db table containing all short questions

## Python Formatting:

We use the following yapf config style:

```
[style]
based_on_style = pep8
split_before_named_assigns = False
column_limit = 120
dedent_closing_brackets = False
join_multiple_lines = True
indent_width = 4
blank_line_before_nested_class_or_def = False
```

You can apply this style globally if you save this file in ~/.config/yapf/style
For formatting with VS Code, follow this few quick steps: https://victorleungtw.medium.com/visual-studio-code-with-python-auto-formatting-8ba92b44360

## Problem Domain

### Was muss das Tool können?

- Fragentypen
  - Freitext (kurz und lang)
- User management
  - Email verification
    - <https://supabase.com/docs/guides/functions/examples/send-emails>
  - Password reset
  - Admin / Rights Management
- Encryption
  - Frontend <> User
  - Frontend <> Backend
  - Authentication sinnvoll handlen
- Logging

### Was sind nice to haves?

- CI
- Admin Dashboard
- Fragentypen
  - Multiple choice (single und multi)
  - Conditional Fragen
  - Datepicker
  - Numberpicker
  - Textvalidation
    - Telefonnummer
    - Email
    - Zahlen
    - Regex
  - file upload
    - <https://github.com/supabase/supabase/tree/master/examples/edge-functions/supabase/functions/file-upload-storage>
- infobox
- conditional text based on date + …
- doku
- Mehrere typen an infobox (erweiterbar?)
- User management
  - @gmail und @googlemail das gleiche
- Export
- Validation mail mit allen antworten sobald bewerbung abgeschlossen ist
- Statusanzeige

### Welche Constraints haben wir?

- sehr gut wartbar / easy to use ohne IT background
- gut erweiterbar
  - Fragentypen
  - Wettbewerbsstruktur
- Datenschutzerklärung + Impressum
- Open Sourcing

### Methoden

#### Personas

Das Team SchabosWissenWerDerBaboIst möchte sich bei GenD bewerben.

Ich bin GenD IT team member und habe die ehrenvolle Aufgabe bekommen, das Bewerbungstool für dieses Jahr aufzusetzen. Ich habe keine Ahnung von Programmieren und möchte das ganze so schnell und entspannt wie möglich über die Bühne bringen.

#### Userstory

- Anmelden + Bewerbung vollständig ausfüllen
- Bewerbung nur teilweise ausfüllen, zu einem späteren zeitpunkt weiterführen
- Sind sich unsicher ob alles geklappt hat, hätten gerne eine bestätigungsmail mit ihrem content
- ich habe mein passwort vergessen und möchte es zurück setzen
  Bewerbungsprozess easy aufsetzen als GenD IT Team mitglied

#### Tooling

- ein repo, darin unterteilung in Backend und Frontend
- Backend: Supabase <https://supabase.com/>
- Frontend: Nextjs
  - State Management: Redux
  - CSS: Tailwind CSS
- Server: Hetzner

#### Deployment

import.py => config.file -1-> model -2-> DB

1. JSON Syntax Check:
   1.1 Model Check
   1.2 Key Words
   1.3 Values
   1.4 Mandatory Key Words
2. All Good

Routing:

- /
- /login
- /phase-x
- /admin

## Logging

The app logs with Pino to the container output. Read the logs on the server with `docker logs frontend`; every deployment replaces the container, so older logs are gone afterwards.

The code is located under /src/logger/logger.ts

How to use it:

```ts
import Logger from "@/logger/logger";

const log = new Logger("CURRENT_MODULE");
log.debug("MSG", "USER_ID");
```

## Git Hooks

1. Clone Repository
2. navigate to .git/hooks/: `cd .git/hooks/`
3. Create pre-push file: `nano pre-push`
4. Insert commands:

```
#!/bin/sh
# This hook script runs "npm run format:fix", "npm run lint", and "npm run format"
# in the /frontend directory before pushing, aborting the push if any of these commands fail.

REPO_ROOT=$(git rev-parse --show-toplevel)
FRONTEND_DIR="$REPO_ROOT/frontend"

echo "Changing to frontend directory..."
cd "$FRONTEND_DIR" || exit
echo "In frontend directory, running format:fix..."
npm run format:fix
if [ $? -ne 0 ]; then
  echo "format:fix failed, aborting push."
  exit 1
fi

echo "Running lint..."
npm run lint
if [ $? -ne 0 ]; then
  echo "Linting failed, aborting push."
  exit 1
fi

echo "Running format..."
npm run format
if [ $? -ne 0 ]; then
  echo "Formatting failed, aborting push."
  exit 1
fi

echo "All checks passed. Proceeding with push."
cd -  # Return to the original directory
exit 0
```

5. Make Hook Executable: `chmod +x pre-push`
6. Navigate back: `cd ../../`
7. Test your git Hook: `git push`

## Deployment

Deployments run through GitHub Actions. Test and production share one workflow (`.github/workflows/_deploy.yml`), which:

1. builds the frontend image with the environment's `NEXT_PUBLIC_*` values (Next.js inlines them at build time, so an image only works in the environment it was built for) and the Caddy image with `caddy/Caddyfile` baked in,
2. pushes both to GHCR as `<commit-sha>-<environment>-<run>` and `<commit-sha>-caddy`,
3. removes images no container uses from the server, then pulls and starts the new ones over SSH with `docker compose -f compose.yml -f compose.server.yml`,
4. polls `https://<DOMAIN>/api/health` for up to 2.5 minutes and, if starting the containers fails or the app does not become healthy, rolls the frontend back to the image that ran before.

Database migrations, `process:config` and `sync:texts` are **not** part of the deployment; run them separately as described in [Remote DB Workflow](#remote-db-workflow). A rollback only replaces the frontend image, so keep migrations compatible with the previous release.

### Deploying to test

- Every push to `main` deploys to test automatically.
- To deploy anything else, open **Actions → Deploy Testing → Run workflow** and enter a branch, tag or commit SHA.

### Releasing to production

Production deploys when a GitHub release is published. Pre-releases are skipped, so you can publish one to prepare notes without deploying.

```bash
git switch main && git pull
gh release create v1.2.0 --generate-notes
```

Or use **Releases → Draft a new release** on GitHub, create a new tag such as `v1.2.0` on `main` and publish it. Follow the run under **Actions → Deploy Production**.

To roll back, open **Actions → Deploy Production → Run workflow**, choose the earlier release's tag under **Use workflow from → Tags** and run it. Manual runs from a branch are skipped.

### Health check

`GET /api/health` returns `{"status":"ok"}` when Supabase Auth is reachable and the app can read the database with its secret key, and `503` otherwise. Caddy routes it past the down page, so it reflects the real app status.

### Closing the portal

Between competitions the portal can be closed: Caddy then serves `caddy/closed.html` for every path and the frontend container is not running.

1. In **Settings → Environments → production**, set the variable `PORTAL_MODE` to `closed`.
2. Open **Actions → Deploy Production → Run workflow**, choose the current release's tag under **Use workflow from → Tags** and run it.

The deployment stops the frontend, starts Caddy in closed mode and checks that the closed page is served. To reopen, set `PORTAL_MODE` to `open` and run the workflow again, or publish a new release. The mode is read on every deployment, so releases published while the portal is closed keep it closed. The same works for `test`.

To change the closed page, edit `caddy/closed.html` and deploy; the page is part of the Caddy image, so editing it on the server has no effect.

### First-time setup

#### GitHub

Under **Settings → Environments**, create `test` and `production`. Each needs:

- Variable `DOMAIN`: the bare domain without protocol, e.g. `bewerbung-test.generation-d.org`
- Variable `PORTAL_MODE` (optional): `open` (default) or `closed`, see [Closing the portal](#closing-the-portal)
- Secrets:
  - `DEPLOY_HOST`: server address
  - `DEPLOY_KNOWN_HOSTS`: the server's SSH host key, i.e. the output of `ssh-keyscan <DEPLOY_HOST>`. Compare its fingerprint (`ssh-keyscan <DEPLOY_HOST> | ssh-keygen -lf -`) with the one shown on the server by `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`. Update it when the server is reinstalled.
  - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`: that environment's Supabase project

`DEPLOY_USER`, `DEPLOY_SSH_KEY` (private key), `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` can be repository secrets shared by both environments. An environment secret with the same name overrides a repository secret. Do not store the per-environment secrets above as repository secrets: an environment that lacks one would silently use it, so a test deployment could reach production. The workflow stops before building if a setting is missing.

For `production`, restrict **Deployment branches and tags** to tags matching `v*` and optionally add required reviewers, so every release waits for approval.

#### Server

- Docker with the Compose plugin
- A user (`DEPLOY_USER`) that can run Docker and log in over SSH with `DEPLOY_SSH_KEY`
- Ports 80 and 443 free; Caddy terminates TLS and obtains the certificate for `DOMAIN` itself
- DNS A/AAAA records for `DOMAIN` pointing to the server

The server needs no repository checkout, `.env` file or GHCR login: the workflow sends the compose configuration and environment over SSH, and the registry credentials are the workflow's short-lived `GITHUB_TOKEN`. Caddy's certificates live in the `caddy_data` volume and survive deployments.
