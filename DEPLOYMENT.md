# Publishing the museum

The public museum lives at [greenere.github.io/mase/](https://greenere.github.io/mase/).
GitHub Pages serves the static museum. **A Ticket for Two** opens a moderated
guestbook on Fly.io. Only submitting its form sends a message. Photographs and tickets
are downloaded locally. The Core and night shift keep their progress in browser
storage on the current origin. Changing host or port starts a separate visit.

## Local development

Run `npm run dev` from the root and open the printed URL. This works without a
database or an install. For tests and the optional PostgreSQL driver, run
`npm ci` followed by `npm test`. The database test needs a disposable database
in `MASE_TEST_DATABASE_URL`. To preview the static museum without the guestbook, run
`npm run build` and `python3 -m http.server 8080 --bind localhost --directory dist`.
Each build regenerates `dist/`.

The [Check the museum workflow](.github/workflows/check.yml) runs on pushes
and pull requests. You can also start it manually. It runs the build and tests
with a temporary PostgreSQL instance and read-only repository permissions.
Publish from the local checkout.

## GitHub Pages

[GitHub project sites](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)
take their path from the publishing repository. The museum source is
[greenere/ancientswe](https://github.com/greenere/ancientswe). The separate
[greenere/mase](https://github.com/greenere/mase) repository holds the public
files on `main`, with Pages configured to serve the branch root. The personal
homepage stays separate.

1. Use Git and the GitHub CLI. Check `gh auth status` or sign in with `gh auth login`.
   The account must be able to push to `greenere/mase`.
2. Commit the release, then run `npm run deploy`. The default source is the
   commit at `HEAD`. Staged, unstaged and untracked files stay local. To check
   the build without publishing, run `npm run deploy -- --dry-run`. Pin an
   earlier commit with `npm run deploy -- --ref=<sha>`. The script records
   the source SHA in the page's `source-revision` meta tag and Pages commit.
   The Fly build uses the same snapshot. Sign in with `fly auth login` first.
3. Check [Pages builds](https://github.com/greenere/mase/actions) after the push.
   GitHub publishes asynchronously. An unchanged build skips the push.

The script builds directly into a temporary clone. It copies the HTML shell,
stylesheet, browser modules, assets and licenses using [the same rules as the
local build](scripts/site.js). It never uploads the server, tests, deployment
scripts, database, environment files or a stale `dist/`. Keep the generated
`.nojekyll` marker in the publishing repository. Make changes in the source
repository. To roll back the frontend alone to a release predating SQLite, use `--static --ref=<sha>`.

## Fly.io guestbook

Run `npm run deploy` with access to both the Fly app and the Pages repository.
This deploys a single Machine, checks both endpoints and their allowed browser origin, then
publishes Pages with the public Fly origin. Use `npm run deploy -- --static` to
remove the form and counting from the site without stopping the service or deleting its data.
A local `npm run dev` or `npm run build` keeps both disabled by default.

[greenere-mase-api](https://fly.io/apps/greenere-mase-api) runs in San Jose
with 256 MB RAM. Fly Proxy wakes it on demand. The [image](Dockerfile) serves
[the guestbook](https://greenere-mase-api.fly.dev/api/guestbook) and a write-only attendance endpoint.
The SQLite database lives at `/data/mase/guestbook.sqlite` on the encrypted
1 GB `mase_guestbook` volume. The server checks that the volume is mounted,
drops privileges and creates the tables at startup. Keep one Machine attached
to that volume. A second volume would hold an independent book.

The volume has [daily snapshots](https://docs.fly.io/volumes/snapshots) with
five days of retention. This single copy has no automatic failover. Check
`fly volumes list` and `fly volumes snapshots list <volume-id>` before maintenance.
See [Fly pricing](https://docs.fly.io/about/pricing) for volume, compute and traffic costs.

For another installation, create the app and a 1 GB volume in the same region
with the names in [fly.toml](fly.toml). Set `MASE_FLY_APP` for a different app
name. Change the Pages repository, URL and allowed origin together. The allowed
origin covers all project sites on `https://greenere.github.io`. Provision
the rate limit secret **once** in the new app with
`openssl rand -hex 32 | sed 's/^/MASE_RATE_SECRET=/' | fly secrets import --stage`.
Keep secrets and database files out of Git.

To exercise the SQLite version locally, use Node 24 or newer and run
`MASE_SQLITE_PATH="$PWD/local.sqlite" MASE_RATE_SECRET="$(openssl rand -hex 32)" npm run dev`.
Use a separate scratch file outside the public site directories. Leave
`MASE_DATABASE_URL` unset when using SQLite.

### Attendance

From a checkout with Fly SSH access, use any of these commands. Reports wake
the existing Machine and read its SQLite volume. With `MASE_SQLITE_PATH` set,
the same command reads that local file with Node 24 or newer.

```sh
npm run stats
npm run stats -- 30
npm run stats -- 2027-01-01
```

The default range is seven UTC days including today. Choose 1–99 days or one date.
Dates before counting began have no data. Each ranking shows totals for the
selected period and distinct browsers on its last day. The same browser may
appear on several days, so the report never adds daily browser counts together.

- A visit starts on entry, including via the guide, a shared location or VR.
  The cover and Fly health checks do not count. A new UTC day or a gap of
  30 minutes between recorded actions starts another visit.
- Entering a different room counts once. The Atrium and Ring appear in
  the rankings separately from the hall total. Opening an artifact counts
  each time, including repeat views. Signs, lifts and seats are excluded.
- Participation defaults to on. Visitors can uncheck **Include my visit in daily counts**
  in **Controls**. Opting out discards unsent counts and remains in effect in
  that browser. Global Privacy Control, Do Not Track and unavailable local
  storage also disable counting. The passport works independently.

The browser keeps the current UTC day, last activity time, last room and a
set of counted keys locally. Every 12 seconds with new activity, or when the
page is hidden, it sends a sorted batch of totals and first-view flags to
`POST /api/attendance`. There is no visitor ID, cookie, message, position or
event timestamp in the payload. The API accepts known catalogue keys only.
SQLite retains counters per UTC day and key. A separate in-memory burst limit
uses a keyed network address digest that changes every minute. Hosting providers
may have their own logs. The PostgreSQL deployment does not enable counting.

These counts are estimates. Devices and browser profiles count separately,
clearing local storage can count a browser again, and blocked or lost requests
can reduce totals. Counts are assigned to the day the API receives them.
Like any public counter, the endpoint can receive fabricated submissions.

### Reviewing Fly messages

Wake the service if idle, then read the pending queue over SSH from the repository root.

```sh
curl -fsS https://greenere-mase-api.fly.dev/api/guestbook
fly ssh console -u node -C "node /app/scripts/moderate.js pending"
```

Replace 42 with the ID you reviewed and run the appropriate command.
Approval makes a message eligible for public display. Withdrawal returns it to
the queue. Deletion removes it from the live database. Older snapshots expire separately.

```sh
fly ssh console -u node -C "node /app/scripts/moderate.js approve 42"
fly ssh console -u node -C "node /app/scripts/moderate.js public"
fly ssh console -u node -C "node /app/scripts/moderate.js withdraw 42"
fly ssh console -u node -C "node /app/scripts/moderate.js delete 42"
```

## Vercel with an optional guestbook

[Vercel Hobby](https://vercel.com/pricing) is intended for personal, non-commercial projects.
Check the chosen database plan separately before opening submissions.

1. Import the repository at its root. Choose **Other** as the framework. [vercel.json](vercel.json)
   sets [the build and output directory](https://vercel.com/docs/project-configuration/vercel-json).
   Vercel runs `npm run build` and serves `dist/`. Its [Node.js runtime](https://vercel.com/docs/functions/runtimes/node-js)
   runs [api/guestbook.js](api/guestbook.js) at `/api/guestbook` alongside those files.
2. Use a dedicated PostgreSQL database, for example through the
   [Neon integration](https://neon.com/docs/guides/vercel-managed-integration).
   Run [db/guestbook.sql](db/guestbook.sql) once with the database owner's SQL editor.
   The first deployment can also run with the guestbook disabled.
3. To enable submissions, configure both variables below for the same environment at
   build time and runtime. Use a separate database for previews, or leave both variables
   unset there. Redeploy after making changes.

| Server setting | Value |
| --- | --- |
| `MASE_DATABASE_URL` | PostgreSQL connection string with the provider's TLS settings. For Neon, use a pooled connection string with a password. |
| `MASE_RATE_SECRET` | A fresh, private random value, for example the output of `openssl rand -hex 32`. |

Vercel adds an enable flag to the HTML. Keep both values out of the repository. For
a separate runtime role, grant schema usage, insert on `mase_notes`, select on its public
read columns (`id`, `approved_at`, `message`), usage on its identity sequence, and select,
insert, update and delete on `mase_limits`. Reserve approval and deletion of messages for
the curator's database account.

### Checking the installation

With the variables set in a local shell, run `npm ci` and `npm start` and open
[the local museum](http://localhost:8080/). Use **Museum guide → All artifacts** to find
**A Ticket for Two**. Submit a test message and verify that the public list stays unchanged
until approval. Reopen the ticket after approval. A new request for the latest twelve
approved messages runs each time you open it.

To exercise the API against a disposable PostgreSQL database, set `MASE_TEST_DATABASE_URL`
for `npm test`. The integration test creates a schema in a transaction and rolls it back.
The [browser checks](docs/development.md#browser-checks) run on the local development server.

### PostgreSQL moderation

The shared book accepts plain text up to 160 characters. It does not send stamps,
companion choices, or the private line from the Core. A submission starts pending. The public
endpoint provides no moderation commands. For PostgreSQL, use the database SQL editor to review the queue.

```sql
SELECT id, submitted_at, message
FROM mase_notes
WHERE approved_at IS NULL
ORDER BY submitted_at;
```

After reading the message, replace the example ID with the one you selected. To publish it, run

```sql
UPDATE mase_notes SET approved_at = now() WHERE id = 42 AND approved_at IS NULL;
```

To withdraw a message from public view and return it to the queue, run

```sql
UPDATE mase_notes SET approved_at = NULL WHERE id = 42;
```

Use the database console to delete rejected entries or honour removal requests. Messages remain
stored until deleted. Before opening submissions, choose who reviews them, how often to clear
the queue and how visitors can ask for removal.

The API accepts up to three submissions per network address in each fixed ten-minute window.
It uses [Vercel's client IP header](https://vercel.com/docs/headers/request-headers) on Vercel,
[Fly's client IP header](https://docs.fly.io/networking/request-headers) on Fly and
the socket address locally. A separate table stores a keyed, rotating counter without raw addresses.
Subsequent writes clear counters older than eleven minutes. Visitors sharing a network share the
allowance. Hosting and database providers may have their own logs. For a larger public opening,
monitor usage and add edge request limits if necessary.
