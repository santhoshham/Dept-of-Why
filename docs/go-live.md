# The next level: moving to Cloudflare

The site starts on Netlify ([netlify.md](netlify.md)). Move here when you want to hide a question in seconds, post an announcement or choose the question of the day.

A guide for the owner of the site. Do it once, top to bottom. Each step says what it does, so you can also learn from it.

## The idea in one minute

| Part | What it does | File |
|---|---|---|
| The pages | Built from `content/` by the Rust program, exactly as before | `dist/` |
| The public Worker | A small program that runs on Cloudflare. It hides what you hid, and sends the pages | `worker/site.mjs`, `wrangler.jsonc` |
| The admin Worker | Your panel, at its own address | `worker/admin.mjs`, `wrangler.admin.jsonc` |
| D1 | A small database: hidden questions, the announcement, the question of the day, a log | `worker/schema.sql` |
| Access | Cloudflare's login page in front of the admin address. It emails you a code | set up in the dashboard |

**Static** means that everybody gets the same ready-made file. **Dynamic** means that a program decides at the moment you ask. This site is mostly static, because that is fast and hard to break, and dynamic only where you need control.

## Try it on your computer first

You need [Rust](https://rustup.rs) and [Node](https://nodejs.org) 24 or newer.

```sh
npm install
cargo run -- build
npm run dev
```

Open the site at http://127.0.0.1:8787 and the admin panel at http://127.0.0.1:8787/admin. Hide a question in the panel, wait 30 seconds, and look for it on the site. Stop it with Ctrl+C before you build again. This uses a practice database, so nothing you do here reaches the internet.

## Step 1: account

Create a free account at https://dash.cloudflare.com and turn on two-factor login (My Profile, then Authentication). Whoever controls this account controls the site.

Then connect your computer to it. A browser window opens and asks you to agree:

```sh
npx wrangler login
```

`wrangler` is Cloudflare's command-line tool.

## Step 2: database

```sh
npx wrangler d1 create dept-of-why
```

It prints a `database_id`. Copy it into **both** `wrangler.jsonc` and `wrangler.admin.jsonc`, in place of the zeros. If it offers to edit the file for you, answer no. The id is not a password: it is useless without your account.

Create the tables:

```sh
npx wrangler d1 execute dept-of-why --remote --file worker/schema.sql
```

`--remote` means the real database. Without it, wrangler uses the practice one.

## Step 3: the public site

```sh
cargo run --release -- build
npx wrangler deploy
```

The first time, it asks you to choose a `workers.dev` name. It then prints the address, such as `https://dept-of-why.YOUR-NAME.workers.dev`. Open it: the site is live.

Put that address in `site.toml` as `url = "https://..."`, without a slash at the end.

## Step 4: the admin panel

```sh
npx wrangler deploy -c wrangler.admin.jsonc
```

Open the address it prints. It must say **Not allowed.** The panel refuses everybody until the login is set up.

In the Cloudflare dashboard:

1. Open the Worker `dept-of-why-admin`, then Settings, then Domains & Routes. Next to the `workers.dev` address, choose **Enable Cloudflare Access**.
2. It shows two values: the **AUD tag** and the address of your team, such as `https://YOUR-TEAM.cloudflareaccess.com`. Keep them for the next part.
3. Open Zero Trust, then Access, and find the application that was just made. Its policy must allow **only your own email address**.
4. To get a code by email, add **One-time PIN** in Zero Trust under Integrations, Identity providers.

The dashboard changes from time to time, so a name may differ a little.

Now give the Worker the three values. Each command asks for the value and stores it encrypted. Never write them in a file of this project.

```sh
npx wrangler secret put TEAM_DOMAIN -c wrangler.admin.jsonc
npx wrangler secret put POLICY_AUD  -c wrangler.admin.jsonc
npx wrangler secret put ADMIN_EMAIL -c wrangler.admin.jsonc
```

`TEAM_DOMAIN` starts with `https://`. `ADMIN_EMAIL` is the address you log in with.

Last, let `/admin` on your site lead to the panel. In `wrangler.jsonc` set `ADMIN_URL` to the panel's address with `/admin/` at the end, and run `npx wrangler deploy` again. You then only need to remember one address. Strangers who try it land on the login page.

**Why are these two programs?** On the free `workers.dev` address, Cloudflare's documentation only describes a login for a whole address, not for one part of it. One program would put the login in front of all your readers. With your own domain on Cloudflare, the panel can move to `yourdomain.com/admin` and the login can cover only that path.

## Step 5: check it

- [ ] Open the admin address in a private window. It asks you to log in.
- [ ] Log in. The page says "Connected".
- [ ] Hide a question. After 30 seconds its page says "not found", also in a private window. Restore it.
- [ ] Open `/admin` on the public site in a private window. It leads to the login page.

## Step 6: publish again

From your computer, with Rust installed:

```sh
git switch main
git pull
npm run go-live
```

This publishes for real; there is no practice mode. It builds the site, tests the two programs, and updates both. If the build or a test fails, the live site stays as it was.

Publishing by itself every few days works on Netlify today ([netlify.md](netlify.md)). When the site moves here, it still has to be set up for Cloudflare. Do not connect the `main` branch under Settings, Builds: that would publish after every merge.

## What happens when something goes wrong

- **The database is down:** the site keeps working. Hidden questions may come back until it recovers.
- **More than 100,000 program requests in a day** (the free limit): question pages show an error until midnight UTC. The home page and files still work.
- **A bad deploy:** `npx wrangler rollback` returns to the version before.
- **Hiding is not deleting.** A hidden question leaves the site's pages, search and lists, but its title is still in the page files that a curious person can read. For something harmful, hide it at once, then press "Delete for good" and merge.
