<p align="center">
  <a href="https://git2026.com">
    <img src="public/og.jpg" alt="git2026: your year on GitHub, as a story you can share" width="100%" />
  </a>
</p>

<p align="center">
  <a href="https://git2026.com"><strong>git2026.com</strong></a>
</p>

<p align="center">
  <a href="https://github.com/camilocbarrera/git2026/stargazers"><img src="https://img.shields.io/github/stars/camilocbarrera/git2026?style=flat&color=b5a6ff&labelColor=121212" alt="GitHub stars" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-b5a6ff?style=flat&labelColor=121212" alt="MIT license" /></a>
  <img src="https://img.shields.io/badge/languages-en%20%C2%B7%20es%20%C2%B7%20pt%20%C2%B7%20zh%20%C2%B7%20ja-b5a6ff?style=flat&labelColor=121212" alt="Five languages" />
</p>

# git2026

Your year on GitHub, told one screen at a time. Sign in, get a story, share any slide as an image.

By default it reads public activity only and asks GitHub for no permissions. You can choose to include private repositories: they add to the counts, and their names and commits never appear in the story.

## What is in a story

| Slide | What it shows |
| --- | --- |
| First commit | The day, the local time and the message that opened your year |
| Year map | Every day you contributed, with your biggest day |
| Longest streak | The longest run of days in a row, with its dates |
| Loudest month | Your busiest month against a normal one |
| Coding clock | The hour you commit most, in your own time zone |
| Top languages | Languages of the files your commits touched, weighted by your commits |
| Top repos | Where your commits went, with lines added and removed |
| Beyond commits | Issues, pull requests and reviews |
| Organizations | Who you built with |
| Open source | The best-known project that merged your code |
| Stars | Stars your repositories gained this year (skipped with none new and fewer than 10 in all) |
| Achievements | Your GitHub badges |
| Archetype | One of six developer types, picked from your own numbers |

Slides that have nothing to say are skipped, so a story has up to 14 screens.

## How it works

```
sign in with GitHub ──▶ read the year with your token ──▶ compute the story ──▶ save it ──▶ git2026.com/?u=you
```

1. **Sign in.** A GitHub OAuth app with no scopes. The token can read public data and nothing else.
2. **Read.** Around a hundred GraphQL requests for an active account, against your own rate limit, so the site has no shared ceiling.
3. **Compute.** `buildWrapped` turns the raw activity into one JSON document. No model, no guessing: every number on screen is counted.
4. **Save.** The document is stored in Postgres. The token is dropped as soon as the story is saved and is never written anywhere.
5. **Show.** Anyone with the link sees the story at `git2026.com/<login>`. Viewing never touches GitHub.
6. **Share.** Every story has its own link preview image, drawn on request from the saved story with `satori` and `resvg`.

### Design choices

- **One layout, one painter.** A slide is data. `layoutSlide` turns it into drawing operations in a 1080 × 1920 space, and the same `paintOps` draws the live screen and the exported image. What you share is what you saw.
- **A shader for the backdrop.** The ring bands are one custom WGSL component on top of [`shaders`](https://shaders.com), running on WebGPU, with a 2D canvas fallback where WebGPU is missing.
- **Local time, recovered.** GitHub's API returns commit dates in UTC. The author's offset only survives in the raw patch, so the reader samples about 40 patches across the year and applies the nearest offset to each commit.
- **Private work as counts only.** If your profile shows private contributions, they are included in totals, streaks and the year map as anonymous daily counts. With the default sign-in, nothing else about private work is read.
- **Private repositories, if you ask.** "Include my private repos" requests the `repo` scope (GitHub has no read-only scope for private code). The reader then lists every repository you can push to that saw a push this year, up to 300, and counts your commits, lines, hours, languages, pull requests and reviews in them. A private repository is saved as `null` and shown as "a private repo": its name, commit messages and SHAs are never stored. An organisation reached only through private repositories is shown only if your membership in it is public.
- **Languages from files, not repository size.** Five commits per repository are sampled and their file extensions mapped to the languages GitHub found in that repository; a repository with no usable sample falls back to its byte share. Markup, styling and templates (HTML, CSS, SCSS, Markdown, Blade and the like) and build or infrastructure config (Dockerfile, HCL, Makefile, CMake) are not ranked as languages; Vue, Svelte and Astro are. Merge commits are left out of every per-commit number.
- **Lines of code, not lockfiles.** GitHub's line totals count every file, so one `package-lock.json` update adds thousands of lines. The 250 biggest commits over 500 lines are re-read file by file, and only files in a language GitHub found in that repository count, outside `dist/`, `vendor/`, minified files, snapshots and generated code. Smaller commits keep GitHub's totals.
- **Copy as functions.** Each language is a dictionary of functions, so every language owns its plurals and word order. Chinese and Japanese wrap on word boundaries with `Intl.Segmenter`.

## Project layout

```
api/            HTTP endpoints: sign-in, callback, story, stars, link preview
server/         cookies, OAuth exchange, story storage
scripts/        fetch.ts, the same generator as a command
src/wrapped/    reading GitHub and computing the story
src/story/      slides, per-language copy, formatting
src/render/     layout, painting, visuals, theme
src/scene/      the WGSL backdrop
src/share/      image export
src/sound/      soundtrack player
src/ui/         React screens
```

## Run it locally

Requires Node 24.

```bash
git clone https://github.com/camilocbarrera/git2026.git
cd git2026
npm install
npm run dev
```

Open `http://localhost:5225/?u=camilocbarrera` to see the story that ships with the repository.

### Generate your own without signing in

With the [GitHub CLI](https://cli.github.com) signed in, or a `GITHUB_TOKEN` in your environment:

```bash
npm run fetch -- your-login 2026
```

Add `--private` to include your private repositories (the token needs the `repo` scope, and the login must be your own). This writes `public/data/your-login.json`. Open `http://localhost:5225/?u=your-login`.

### Run the full sign-in flow

1. Create a [GitHub OAuth app](https://github.com/settings/applications/new) with the callback `https://your-domain/api/auth/callback`.
2. Create a Postgres database and one table:

   ```sql
   create table stories (
     login text not null,
     year integer not null,
     data jsonb not null,
     created_at timestamptz not null default now(),
     updated_at timestamptz not null default now(),
     primary key (login, year)
   );
   ```

3. Copy `.env.example` to `.env.local` and fill in the three values.
4. Deploy to Vercel, or run `vercel dev`.

## Languages

English, Spanish, Portuguese, Simplified Chinese and Japanese. The browser language picks one, and `?lang=es` overrides it.

To add a language, copy `src/story/copy/en.ts`, translate it, and register it in `src/story/locale.ts` and `src/story/copy/index.ts`. Corrections from native speakers are very welcome, especially for Chinese and Japanese.

## Privacy

- Public data only by default: the default sign-in requests no scopes.
- Private repositories only when you choose "Include my private repos", which requests the `repo` scope. GitHub keeps that grant for the app until you revoke it in [Settings → Applications](https://github.com/settings/applications); signing in again with the default button still reads public data only.
- You can only generate your own story. The login comes from GitHub, not from a form.
- The access token lives in an `HttpOnly` cookie for at most ten minutes and is cleared when the story is saved.
- What is stored: the computed story, keyed by login and year. Stories are public by link, so a private repository is stored as a count with no name.

## Music

The story has an optional soundtrack, off by default. Each visit plays one of three tracks by [HoliznaCC0](https://freemusicarchive.org/music/holiznacc0/), released into the public domain under [CC0](https://creativecommons.org/publicdomain/zero/1.0/):

- Wave Maker
- City In The Rearview
- Bubbles

The files in `public/audio` are trimmed and lowered in volume. Add `?track=bubbles` to a link to pick one.

## Contributing

Issues and pull requests are welcome. Good first areas: translations, new slides, and making the story lighter to load.

If git2026 made you smile, [leave a star](https://github.com/camilocbarrera/git2026). It helps other people find it.

## License

[MIT](LICENSE)
