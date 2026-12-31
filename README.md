# Dept of Why

[![Check content](https://github.com/santhoshham/Dept-of-Why/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/santhoshham/Dept-of-Why/actions/workflows/check.yml)

A free site of technical questions with detailed answers: languages, data structures, operating systems, networks, databases, system design and AI. Read the question, answer it yourself, then open the explanation. For students, people preparing for interviews, and anyone who wants to learn how things work.

Everything is plain files. Each question is one Markdown file in `content/`, and a small Rust program turns them into a static website.

## What the site does

- **Questions by topic**, with the answer hidden until you ask for it.
- **Check my answer**: type or speak a few lines and the site ticks the key points you covered. The check runs in the browser. Speech becomes text through the browser's own speech service, which may process the audio online; browsers without one (such as Firefox) do not show the button.
- **Progress, notes and saved questions**, stored in your own browser. No account.
- **Search**, tags, a question of the day and a streak.

## Run it on your machine

You need [Rust](https://rustup.rs).

```sh
cargo run -- build    # writes the site into dist/
cargo run -- check    # validates every content file without building
cargo test            # the generator's unit tests
```

Then serve the `dist/` folder with any static file server, for example:

```sh
python3 -m http.server 4173 --directory dist
```

## Add a question

See [CONTRIBUTING.md](CONTRIBUTING.md). In short: fill in the form on the site and press Send. It arrives as a GitHub issue. No fork is needed. When a maintainer adds the label `approved`, an automatic check runs and the question becomes a pull request.

## The live part

The site is published on Netlify as plain files: [docs/netlify.md](docs/netlify.md).

An optional live part lets the owner hide a question, post an announcement and choose the question of the day without a rebuild. It is ready but not switched on, and runs on Cloudflare: a small program for the public site, and a separate admin panel behind a login. Everything else is plain files, and new questions still arrive as pull requests.

```sh
npm install       # once
npm run dev       # the site on port 8787, the admin panel at /admin
npm test          # tests of the two programs
```

[docs/go-live.md](docs/go-live.md) explains how it works and how to move to it.

## How it is laid out

| Path | What it holds |
|---|---|
| `content/<topic>/*.md` | The questions. A folder is a topic. |
| `content/<topic>/topic.toml` | Optional name, description and position of a topic. |
| `site.toml` | Site title, description, repository address and the About page details. |
| `src/` | The generator: `content.rs` reads and validates, `render.rs` writes the pages. |
| `templates/` | Page templates. |
| `static/` | Styles and scripts, copied into the site as they are. |
| `netlify.toml` | Build command for Netlify. |
| `static/_headers` | Security headers sent with every page. |
| `worker/` | The two Cloudflare programs, the database tables and their tests. |
| `wrangler.jsonc`, `wrangler.admin.jsonc` | Cloudflare settings for the site and the admin panel. |

## Settings worth knowing

- `repo` in `site.toml` must point at the GitHub repository, or the "Add a question" and "Fix this answer" links go nowhere.
- `url` in `site.toml` is the public address, for example `url = "https://example.com"`. When it is set, the build also writes `sitemap.xml` and `robots.txt`.

Built by [Santhosh A M](https://santhosham.is-a.dev/).
