# TTRPG Companion Platform
### tabletop.morkusporkus.com

A rules-agnostic tabletop RPG companion for character sheets, dice rolling, and campaign management.

---

## Tech Stack

| Layer       | Tech                          |
|-------------|-------------------------------|
| Frontend    | Next.js 14 (App Router), TypeScript |
| Styling     | Tailwind CSS, custom CSS vars |
| Auth        | NextAuth.js v5 (credentials)  |
| ORM         | Prisma                        |
| Database    | PostgreSQL 16                 |
| Deployment  | Docker + Docker Compose        |
| Proxy       | Nginx (SSL termination)       |

---

## Phase 1 Features (MVP)

- ✅ User registration & login
- ✅ Campaign creation with invite codes
- ✅ Character sheets with custom attributes & resources
- ✅ Action system (spells, attacks, abilities with roll formulas)
- ✅ Dice engine: `1d20`, `2d6+STR`, `adv(1d20)`, `dis(1d20)`, `explode(1d6)`
- ✅ Roll logging per campaign
- ✅ Roll history view

---

## Local Development Setup

### Prerequisites

- Node.js 20+
- PostgreSQL (or Docker)

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
```

Edit `.env.local`:
```
DATABASE_URL=postgresql://postgres:password@localhost:5432/ttrpg_dev
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=any-random-string-for-dev
```

### 3. Set up database

```bash
npm run db:generate    # generate Prisma client
npm run db:push        # push schema to DB
npm run db:seed        # seed demo data
```

### 4. Start dev server

```bash
npm run dev
```

Open http://localhost:3000

**Demo accounts:**
- GM: `gm@demo.com` / `demo1234`
- Player: `player@demo.com` / `demo1234`

---

## Production Deployment (Windows Server VPS)

### Prerequisites on your VPS

1. **Install Docker Desktop for Windows** (or Docker Engine via WSL2)
   - https://docs.docker.com/desktop/install/windows-install/
   - Enable WSL2 backend (recommended)

2. **Open firewall ports:**
   - Port 80 (HTTP)
   - Port 443 (HTTPS)

3. **Point DNS:** Add an A record for `tabletop.morkusporkus.com` → your VPS IP

### Step 1: Get SSL Certificates

**Option A — Let's Encrypt (recommended, free)**

Install [win-acme](https://www.win-acme.com/) on your Windows Server or use Certbot in WSL2:

```bash
# In WSL2:
sudo apt install certbot
sudo certbot certonly --standalone -d tabletop.morkusporkus.com
```

Certs will be at `/etc/letsencrypt/live/tabletop.morkusporkus.com/`

Copy them to the project:
```bash
mkdir -p nginx/ssl
cp /etc/letsencrypt/live/tabletop.morkusporkus.com/fullchain.pem nginx/ssl/
cp /etc/letsencrypt/live/tabletop.morkusporkus.com/privkey.pem nginx/ssl/
```

**Option B — Self-signed (dev/testing only)**

```bash
mkdir -p nginx/ssl
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout nginx/ssl/privkey.pem \
  -out nginx/ssl/fullchain.pem \
  -subj "/CN=tabletop.morkusporkus.com"
```

### Step 2: Configure environment

```bash
cp .env.example .env
```

Edit `.env` with real values:

```env
POSTGRES_PASSWORD=your_strong_password_here
DATABASE_URL=postgresql://ttrpg:your_strong_password_here@db:5432/ttrpg_companion
NEXTAUTH_URL=https://tabletop.morkusporkus.com
NEXTAUTH_SECRET=<generate below>
```

**Generate a secret:**
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Step 3: Deploy

```bash
# Build and start all containers
docker-compose up -d --build

# Verify everything is running
docker-compose ps

# View logs
docker-compose logs -f app

# Run DB seed (first time only)
docker-compose exec app npx prisma db seed
```

### Step 4: Verify

Visit https://tabletop.morkusporkus.com — you should see the login page.

---

## Useful Commands

```bash
# View app logs
docker-compose logs -f app

# Restart just the app (after code changes)
docker-compose up -d --build app

# Run a DB migration
docker-compose exec app npx prisma migrate deploy

# Open Prisma Studio (database browser)
docker-compose exec app npx prisma studio

# Stop everything
docker-compose down

# Stop and remove volumes (DELETES DATA)
docker-compose down -v
```

---

## Project Structure

```
ttrpg-companion/
├── prisma/
│   ├── schema.prisma       # All DB models
│   └── seed.ts             # Demo data
├── src/
│   ├── app/
│   │   ├── api/            # API routes
│   │   │   ├── auth/       # NextAuth + register
│   │   │   ├── campaigns/  # Campaign CRUD + join
│   │   │   ├── characters/ # Character CRUD
│   │   │   ├── actions/    # Action CRUD
│   │   │   ├── dice/       # Roll endpoint
│   │   │   └── rolls/      # Roll log
│   │   ├── dashboard/      # App pages
│   │   │   ├── campaigns/
│   │   │   ├── characters/
│   │   │   ├── dice/
│   │   │   └── rolls/
│   │   ├── login/
│   │   └── register/
│   ├── components/
│   │   └── ui/Sidebar.tsx
│   ├── lib/
│   │   ├── auth.ts         # NextAuth config
│   │   ├── prisma.ts       # DB client
│   │   └── dice-engine.ts  # Dice formula engine
│   └── types/index.ts
├── nginx/
│   └── nginx.conf
├── docker-compose.yml
├── Dockerfile
└── .env.example
```

---

## Dice Formula Reference

| Formula            | Description                          |
|--------------------|--------------------------------------|
| `1d20`             | Roll a d20                           |
| `2d6+3`            | Roll 2d6, add 3                      |
| `1d20+STR`         | Roll d20, add STR modifier           |
| `adv(1d20+DEX)`    | Roll with advantage                  |
| `dis(1d20)`        | Roll with disadvantage               |
| `explode(1d6)`     | Exploding d6 (re-roll on max)        |
| `8d6`              | Fireball damage                      |
| `1d1000`           | Wild magic table                     |

Stat abbreviations resolved from character attributes:
`STR, DEX, CON, INT, WIS, CHA` — or any custom attribute by its full name in CAPS.

---

## Phase 2 (GM Tools)

- ✅ Monster builder with stat blocks
- ✅ Encounter manager
- ✅ Initiative tracker with turn order
- ✅ GM view of all campaign characters
- ✅ Monster actions with die rolls

## Campaign extras

- ✅ Quests with linked quest items
- ✅ Dossier of notable figures
- ✅ Shared media (maps, handouts)
- ✅ Session recaps (Markdown)
- ✅ Party notes board
- ✅ Inventory, spells, spell slots and item trading

---

## Design document

The full planning document is in [`docs/PLANNING.md`](docs/PLANNING.md).

---

## License

Private project. All rights reserved.
