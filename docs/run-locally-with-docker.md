# Run Q.core on your local machine with Docker

This guide starts the full Q.core stack on your computer with Docker Compose.
It builds the images from the code in this repository.

## Prerequisites

- A Docker engine with Compose v2 and the **buildx** plugin. The development
  overlay needs Docker Compose 2.20.2 or later and Docker Engine 25.0 or later.
  Check with `docker compose version` and `docker buildx version`.
- At least 8–10 GB of memory for Docker, and about 30 GB of free disk space.
  OpenSearch and the model servers use the most memory.

### macOS with Colima and the Homebrew Docker CLI

Docker Desktop includes buildx. The Homebrew `docker` CLI does not. Install it
and give Colima enough resources:

```sh
brew install docker-buildx
mkdir -p ~/.docker/cli-plugins
ln -sfn /opt/homebrew/opt/docker-buildx/bin/docker-buildx ~/.docker/cli-plugins/docker-buildx
docker buildx version

colima stop
colima start --cpu 6 --memory 10 --disk 100
colima list
```

Colima starts with 2 CPUs and 2 GB by default, which is too little.
With Docker Desktop, set the same values in **Settings → Resources**.
- Git, and a clone of this repository.

## Compose files

Use two files from `deployment/docker_compose/`:

| File | Purpose |
|---|---|
| `docker-compose.yml` | The full stack: API server, background workers, web server, model servers, Postgres, OpenSearch, Redis, file storage and nginx. |
| `docker-compose.dev.yml` | The development overlay. It opens the service ports (for example the API on 8080) and builds the backend `dev` image. |

Do not use the other compose files for local work. The `prod*` files are for
servers with TLS. `onyx-lite` is a reduced stack with no search indexing. The
`mcp-*`, `airgap-*` and `*-test` files are for CI.

> **Important:** build the app images before you start the stack. The app
> services (`api_server`, `background`, `web_server`, `mcp_server` and the two
> model servers) use the image names of public Onyx (`onyxdotapp/onyx-*`). If
> no local image with that name exists, Compose pulls the public image, and you
> run upstream Onyx, not the Q.core code. The third-party images (Postgres,
> Redis, OpenSearch, nginx, the file store) are always pulled from Docker Hub.

## 1. Create the environment file

Do this one time:

```sh
cd deployment/docker_compose
cp env.template .env
```

The defaults work for a local run. Change these values only if you need to:

| Variable | Default | When to change it |
|---|---|---|
| `POSTGRES_PASSWORD` | `password` | Set your own value if other people can reach your machine. |
| `HOST_PORT` | `3000` | Another program already uses port 3000. |
| `HOST_PORT_80` | `80` | Another program already uses port 80. |
| `WEB_DOMAIN` | not set | You open the app on an address other than `http://localhost:3000`. |

Do not commit `.env`. It can hold secrets.

## 2. Build the images from the local code

From `deployment/docker_compose`:

```sh
docker compose -f docker-compose.yml -f docker-compose.dev.yml build
```

This builds only the services that have a `build` section: the Q.core code.
The first build takes a long time, because the backend and model server images
are large.

## 3. Start the stack

```sh
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --wait
```

Compose uses the images from step 2 and pulls only the third-party images that
are missing. `--wait` returns when every service is healthy.

To check that the app images are local builds:

```sh
docker image inspect onyxdotapp/onyx-backend:latest onyxdotapp/onyx-web-server:latest \
  --format '{{index .RepoTags 0}}  {{.Created}}'
```

A local build shows the time of your build. An older date (the date of an
Onyx release) means that the image was pulled from Docker Hub. Remove it
(`docker rmi <image>`) and build again. Do not use `RepoDigests` to tell them
apart: some Docker setups give local builds a digest too.

To type less, set the compose files one time per shell:

```sh
export COMPOSE_FILE=docker-compose.yml:docker-compose.dev.yml
docker compose build && docker compose up -d --wait
```

The examples below assume that you set `COMPOSE_FILE`.

## 4. Open the app

1. Open <http://localhost:3000>. Nginx also serves the app on port 80.
2. Create an account. The first account becomes the admin.
3. Go to **Admin Panel → AI Providers** and add an LLM provider and its API
   key. Chat does not work until you add a provider.
4. Optional: go to **Admin Panel → Connectors** and add a data source.

The API is also available directly on <http://localhost:8080>. Use the
address on port 3000 for normal work.

## Common tasks

| Task | Command |
|---|---|
| See the status of the services | `docker compose ps` |
| Follow the logs | `docker compose logs -f api_server background web_server` |
| Rebuild after a code change | `docker compose build && docker compose up -d --wait` |
| Restart one service | `docker compose restart api_server` |
| Stop the stack and keep the data | `docker compose down` |
| Stop the stack and delete all data | `docker compose down -v` |

`down -v` deletes the database, the search index and the uploaded files.
You cannot undo it.

Restart the `background` service after a change to Celery tasks or to the
beat schedule. The agent workflow tasks run there.

## Optional profiles

Some services start only when their profile is on. `COMPOSE_PROFILES` in
`.env` sets the profiles.

| Profile | What it adds | Default |
|---|---|---|
| `s3-filestore` | The S3-compatible file store (SeaweedFS and MinIO). | On (`COMPOSE_PROFILES=s3-filestore`, `FILE_STORE_BACKEND=s3`). |
| `webhook` | The webhook server. | Off. |

To keep files in Postgres and save memory, set `FILE_STORE_BACKEND=postgres`
and remove `s3-filestore` from `COMPOSE_PROFILES` in `.env`.

To turn on another profile for one run:

```sh
docker compose --profile webhook up -d --wait
```

## Database migrations

The API server runs the Alembic migrations when it starts. A database from an
earlier Q.core version upgrades in place.

## Troubleshooting

| Problem | What to do |
|---|---|
| A service is unhealthy or restarts again and again | Read its logs: `docker compose logs <service>`. Most often Docker has too little memory. Give Docker more memory and start the stack again. |
| Port 3000 or 80 is in use | Set `HOST_PORT` or `HOST_PORT_80` in `.env`, then run `docker compose up -d --wait`. |
| The app shows Onyx branding, not Q.core | Compose pulled the public images. Remove them (`docker rmi onyxdotapp/onyx-backend:latest onyxdotapp/onyx-web-server:latest onyxdotapp/onyx-model-server:latest`), then run `docker compose build` and `docker compose up -d --wait`. |
| `docker compose build` fails with "buildx" or "requires buildx" | Install the buildx plugin. See Prerequisites. |
| `docker compose build` fails with `image "docker.io/onyxdotapp/onyx-backend:latest": already exists` | `api_server`, `background` and `mcp_server` build the same image name at the same time, and one tag step loses the race. The image is built. Run `docker compose build background` (it uses the cache and takes seconds), then start the stack. |
| Chat does not answer | Add an LLM provider in **Admin Panel → AI Providers**. |
| `start_interval` error at startup | Your Docker or Compose version is too old. Update Docker. |
