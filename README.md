# Skillster-bokning

Enkel bokningssida för simulatorrummet (Skillster, 2 datorer). Eleverna loggar in med sina initialer
(t.ex. `anha` för Andreas Hallgren) och en 4-siffrig PIN-kod, och bokar hela timmar i en veckovy.

**Teknik:** Next.js (App Router, server actions) · React 19 · Tailwind CSS v4 · SQLite via Nodes inbyggda `node:sqlite`
(ingen databasserver och inga native-beroenden – hela databasen är filen `data/skillster.db`).

## Kom igång

Kräver Node.js 22.13 eller senare.

```bash
npm install
npm run dev        # utveckling på http://localhost:3000
```

Första gången appen startar skapas databasen och ett adminkonto. Användarnamnet är `admin` och PIN-koden
skrivs ut i terminalen. Byt den under **Mitt konto**. Vill du välja PIN själv: starta med `ADMIN_PIN=123456`.

Tappat admin-PIN? Kör `npm run reset-admin`.

## Drift (t.ex. en dator/server på skolan)

```bash
npm install
npm run build
npm start          # port 3000, ändra med PORT=8080 npm start
```

| Miljövariabel            | Standard            | Beskrivning                                                        |
| ------------------------ | ------------------- | ------------------------------------------------------------------ |
| `DATABASE_PATH`          | `data/skillster.db` | Var databasfilen ligger                                            |
| `ADMIN_USERNAME`         | `admin`             | Användarnamn för adminkontot som skapas vid första start           |
| `ADMIN_PIN`              | slumpad             | PIN (exakt 8 siffror) för adminkontot som skapas vid första start  |
| `SESSION_DAYS`           | `7`                 | Hur länge man är inloggad med "Kom ihåg mig"                       |
| `SESSION_HOURS`          | `12`                | Max inloggad utan "Kom ihåg mig" (annars tills webbläsaren stängs) |
| `COOKIE_SECURE`          | `false`             | Sätt `true` när sidan körs över https (slår även på HSTS)          |
| `IP_FAILS_PER_HOUR`      | `50`                | Felaktiga inloggningar per nätverk och timme innan nya enheter får vänta |
| `GLOBAL_FAILS_PER_10MIN` | `200`               | Felaktiga inloggningar på hela sidan innan nya enheter pausas      |

**Backup:** kopiera filen `data/skillster.db` (helst när appen är stoppad, eller med `sqlite3 data/skillster.db ".backup backup.db"`).

## Funktioner

- **Elever:** veckovy med alla bokningar, boka ledig tid med ett klick, avboka egna pass, lista över kommande pass, byta PIN-kod.
- **Regler (ställs in av admin):** öppettider, vilka veckodagar, max pass per vecka/dag, hur många veckor framåt man får boka.
  En elev kan inte boka båda datorerna samma timme.
- **Admin:**
  - Lägg till hela klassen på en gång (ett namn per rad) – användarnamn och PIN skapas automatiskt och kan skrivas ut som lappar.
  - Ny PIN-kod, inaktivera, ändra namn/användarnamn, gör till admin, ta bort.
  - Boka åt en elev eller spärra tider (t.ex. lektion eller service).
  - Ta bort vilken bokning som helst.
- **Säkerhet:**
  - PIN-koder lagras hashade (scrypt). Sessioner i httpOnly-cookie. Admin-PIN är 8 siffror.
  - **Kontospärr som växer:** var 5:e felaktiga försök i rad spärrar kontot, först 15 min, sedan 30 min, 1 h … upp till 24 h.
    Admin kan låsa upp under Användare.
  - **Betrodda enheter:** en enhet där man har loggat in med "Kom ihåg mig" påverkas inte av spärrarna.
    Ingen kan alltså låsa ute en klasskompis genom att gissa fel med flit.
  - **Nätverksgräns:** fler än 50 fel i timmen från samma IP gör att *nya* enheter därifrån får vänta. Skolans nätverk
    påverkas bara om många elever gissar fel samtidigt, och betrodda enheter loggar in som vanligt.
  - **Logg** (Admin → Visa logg): inloggningar, spärrar, bokningar, avbokningar och alla adminändringar, med IP. Sparas ett år.
  - Säkerhetshuvuden: sidan kan inte bäddas in på andra sidor, HSTS när `COOKIE_SECURE=true`.

## Köra med Docker (hemserver)

Avbildningen byggs automatiskt av GitHub Actions (`.github/workflows/docker.yml`) vid varje push till `main`
och läggs på `ghcr.io/<ditt-github-namn>/<repo>:latest`.

**Med Dockhand (Git-stack):**
1. Settings → Git → lägg till repot (privat repo: lägg till en credential med en GitHub-token).
2. Skapa en stack från Git med `docker-compose.yml`.
3. Sätt variablerna `SKILLSTER_IMAGE`, `ADMIN_USERNAME`, `ADMIN_PIN` (8 siffror) och `DATA_DIR` i Dockhand.
4. Privat repo: lägg även till `ghcr.io` under Settings → Registries med samma GitHub-token (behörighet `read:packages`).

**Utan Dockhand:** `cp .env.example .env`, fyll i, och kör `docker compose up -d`.
Vill du bygga lokalt i stället: `docker compose -f docker-compose.build.yml up -d --build`.

`ADMIN_USERNAME` och `ADMIN_PIN` används bara när databasen är tom (första starten). Byta senare:
`docker compose exec -u node skillster node scripts/reset-admin.mjs` (läser samma variabler).

Peka Nginx Proxy Manager mot `http://<serverns-ip>:3123`.

**Viktigt bakom Cloudflare:** appen läser besökarens IP från `CF-Connecting-IP`. Se till att servern *bara* går att nå
via Cloudflare (Cloudflare Tunnel, eller brandvägg som bara släpper in Cloudflares IP-adresser), annars kan någon
förfalska sin IP. Sätt SSL till *Full (strict)* och gärna en WAF-regel som blockerar trafik utanför Sverige.

## Struktur

```
app/            sidor och server actions (/, /login, /konto, /admin)
components/     veckovyn, mina bokningar, sidhuvud
lib/db.ts       databas, schema och migreringar
lib/auth.ts     inloggning och sessioner
lib/bookings.ts bokningsregler
lib/users.ts    användarnamn, PIN-koder, elevlistor
```
