# Recipe·It

> Beautiful recipe books from Markdown — `recipes.morkusporkus.com`

Runs as a standalone Docker service alongside `tabletop.morkusporkus.com`.
Shares the existing `ttrpg_db` Postgres container and `ttrpg_network` Docker network
as **external resources** — tabletop's `docker-compose.yml` is never touched.

---

## How It Connects to Your Existing Stack

```
tabletop/              ← unchanged
  docker-compose.yml   ← still manages db + ttrpg_network
  ...

recipe-it/             ← this repo, lives next to tabletop/
  docker-compose.yml   ← manages only the recipe-it container
  ...
```

Recipe-It's compose declares both the network and the db as `external: true`,
meaning it joins them but does not create or destroy them.

```yaml
networks:
  ttrpg_network:
    external: true     # created by tabletop, joined by recipe-it
```

The `DATABASE_URL` points at `ttrpg_db` (the container name) on that shared network,
using the same credentials as tabletop — same database, separate tables.

---

## First-Time Setup

### 1. Clone into a sibling directory

```
~/projects/
├── tabletop/
└── recipe-it/    ← here
```

```bash
git clone <your-repo-url> recipe-it
cd recipe-it
```

### 2. Create your .env file

```bash
cp .env.local.example .env
```

Edit `.env` — set the same `POSTGRES_PASSWORD` you use in tabletop:

```env
POSTGRES_USER=ttrpg
POSTGRES_PASSWORD=yourpassword
POSTGRES_DB=ttrpg_companion
```

Docker Compose will substitute these into the `DATABASE_URL` automatically.

### 3. Make sure tabletop is running first

Recipe-It joins tabletop's network, so tabletop must be up before recipe-it starts:

```bash
cd ~/projects/tabletop
docker compose up -d

cd ~/projects/recipe-it
docker compose up -d --build
```

On first start, the container runs `prisma migrate deploy` automatically,
which creates the `RecipeBook` and `RecipeBookPage` tables in your existing database.

### 4. Verify it's running

```bash
docker compose logs recipe-it -f
```

You should see:
```
✓ Migrations applied
✓ Ready on http://0.0.0.0:3000
```

Open http://localhost:3001 to confirm.

---

## Cloudflare Tunnel — Add recipes.morkusporkus.com

You're already using a Cloudflare Tunnel for tabletop. Add a second hostname to the same tunnel:

1. Go to [Cloudflare Zero Trust](https://one.dash.cloudflare.com) → Networks → Tunnels
2. Click your existing tunnel → **Edit**
3. **Public Hostnames** → **Add a public hostname**
4. Fill in:
   - Subdomain: `recipes`
   - Domain: `morkusporkus.com`
   - Service Type: `HTTP`
   - URL: `localhost:3001`
5. Save

No DNS records to add — Cloudflare handles it. The subdomain is live within a minute.

---

## Local Development (without Docker)

Make sure tabletop's `db` container is running, then:

```bash
npm install
npx prisma generate
npx prisma migrate deploy   # creates tables if not already there
npm run dev                 # starts on localhost:3001
```

---

## Useful Commands

| Command | What it does |
|---|---|
| `docker compose up -d --build` | Build and start recipe-it |
| `docker compose down` | Stop recipe-it (tabletop and db keep running) |
| `docker compose logs recipe-it -f` | Tail logs |
| `docker compose exec recipe-it sh` | Shell into the container |
| `npm run db:studio` | Open Prisma Studio on port 5556 (dev only) |
| `npm run db:migrate` | Create a new migration during development |

---

## Database

Two new tables in your existing `ttrpg_companion` database:

| Table | Description |
|---|---|
| `RecipeBook` | One row per published book |
| `RecipeBookPage` | One row per recipe, linked to a book |

`RecipeBook` has a nullable `authorId` column — intentionally empty for now.
When shared auth across `*.morkusporkus.com` is built, this column gets populated
with the `User.id` from tabletop's existing `User` table. No migration needed at that point,
just start writing the value.

---

## Shared Auth — When You're Ready

The short version of what that project looks like:

1. Add NextAuth to recipe-it pointing at the same `User`, `Account`, `Session` tables in Postgres
2. Set `cookies.sessionToken.options.domain = '.morkusporkus.com'` in both apps so the session cookie is shared across subdomains
3. Populate `RecipeBook.authorId` on publish
4. Done — one login works on both sites

This is a half-day addition, not a rewrite. The schema is already designed for it.

---

## Project Structure

```
recipe-it/
├── docker-compose.yml          ← joins ttrpg_network + ttrpg_db as externals
├── Dockerfile
├── prisma/
│   └── schema.prisma           ← RecipeBook + RecipeBookPage only
├── src/
│   ├── app/
│   │   ├── page.tsx            ← homepage / book library
│   │   ├── build/page.tsx      ← book builder
│   │   ├── book/[slug]/        ← public viewer
│   │   └── api/books/route.ts  ← POST /api/books (publish)
│   ├── components/
│   │   └── RecipePageRenderer.tsx
│   └── lib/
│       ├── prisma.ts           ← Prisma client singleton
│       ├── db.ts               ← all DB helpers + types
│       ├── parser.ts           ← Markdown → recipe data
│       └── constants.ts        ← templates, page sizes, demo content
└── README.md
```

---

## Markdown Format

```markdown
# Recipe Title
![Photo](https://example.com/photo.jpg)

Optional description.

## Ingredients
- 1 cup flour
- 2 eggs

## Instructions
1. Mix together.
2. Bake at 350°F for 30 minutes.

## Notes
Tips go here.

# Next Recipe
...
```

Each `# H1` = one recipe page. Standard Markdown throughout.
