---
paths:
  - "package.json"
  - "src/version.js"
  - "CHANGELOG.md"
  - "BRANCH.md"
---

# Branches, versions, releases — the detail

## The branches

| Branch | What it is |
|---|---|
| `v1.3-dev` | The line released now, the repository's default branch: 1.3 — its history explorer part stable, its mini-graph-card part in beta —, split into several `src/card-*.js` files. It goes on from `v1.2-dev` (1.2, last release 1.2.105); the user's reason for the new number: the code is stable, its phase of constant evolution is over. |
| `v1.1-legacy` | The other line maintained: 1.1.x, the former `main`, renamed. Its docs still link to `blob/main/`: GitHub redirects those web links (never a raw file's link), as long as no branch is named `main` again. |
| `claude/v1.3-dev-port`, `claude/v1.1-legacy-port` | The work branches, from each line — always these two, never a new one, whatever name a session is given; each reset to its line after a merge. |

## THE WORK BRANCH IS THE WORKING FOLDER

(Said again and again by the user.) It is where Claude works, the user's test bench: never a
release, nothing there is published.

- Every change compiled is **committed and pushed there at once — before its tests**, without
  asking, without waiting for anything: compiled → committed → pushed → tested. The user tests
  from it on their devices.
- Never ask "shall I commit / push" for it, never hold a build back "until the tests pass"; no
  history rewritten there for that.
- The tests, the full suite and every check guard **the merge into the line** — never a commit or
  a push to the work branch.
- **Never without being asked:** a PR, a merge — and a commit or a push anywhere but the work
  branches.

## The version number

- **It is in the source and shown on the card** (`History explorer v1.2.53`), so as to be sure
  which version is running despite the browser's cache: a wrong number there is a wrong version
  for the user. It is written in `package.json`, `src/version.js`, the built
  `history-explorer-card.js` and the CHANGELOG (`## [v1.2.53] - 2026-10-30`, released or not — never
  `[Unreleased]`: whether a version is released is on GitHub, not in the files).
- **It is the last release's + 1**, past any dead version (`1.2.52` released → `1.2.53`). Several
  merges can carry it, until the user releases it; a released number is never carried again.
- **It is the software's and its docs'.** A merge that touches neither the source nor the docs —
  only Claude's own files (`CLAUDE.md`, `BRANCH.md`, `.claude/`) — keeps the version as it is,
  released or not.
- **On the work branch, a build number** (`1.2.94b1`, `b2`… — one more at each build pushed),
  Claude's to manage without asking: in `package.json`, `src/version.js`, the built file and the
  commit's title. Only there, in Claude's working copy and in discussions with the user — never in
  the line: not in those files, the CHANGELOG, the docs, a code comment, nor a PR title (the squash
  merge's title).
- **A dead version.** The user says when a version is dead (GitHub sometimes fails a release): it
  is meant never to have existed. The version goes to the next number everywhere it's written —
  the CHANGELOG's section too, and the docs if they name it —, and a new merge is made. On GitHub
  it shows as a discrepancy: the last tag exists, its release doesn't. Seen without the user having
  said so: ask them whether that version is dead, before merging.

## A merge, a release

- **A release publishes the merged files as they are**: the user releases the line's branch, under
  the version it carries. So every merge must be publishable as is — its version number, CHANGELOG
  and docs final, nothing left to fix at the release.
- **Before a merge**: the last release and the dead versions checked on GitHub (its releases, its
  tags); the documentation's review (`documents.md`); the build number removed (`1.2.94b4` → `1.2.94`),
  rebuilt, committed on the work branch, then merged.
- **After a merge not released yet**, the work branch goes on with the same version and the next
  build number, as if nothing had been merged (`1.2.94` merged from `1.2.94b4`: the next build is
  `1.2.94b5`); a new merge carries `1.2.94` again.
- **Once the user releases it**, the next build is the next version's first: `1.2.95b1`.
