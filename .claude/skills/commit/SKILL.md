---
name: commit
description: Create a git commit in this repo (and in the sibling festanabApi repo when the change spans both) following their message convention. Use when the user asks to commit or stage changes - "commit", "haz commit", "commitea esto", "sube los cambios".
allowed-tools: Bash, Read, Grep, Glob
---

# Commit

## -1. The user reviews before any commit

Do not run `git commit` until the user has seen the change and explicitly asked for the commit.
An approved plan or a prior "commit each phase" instruction is **not** standing approval: stage
nothing, run the checks, summarise the diff, and wait. If the user says "commit" for a specific
change, proceed with the steps below for that change only.

## 0. Two repos, two commits

`festanabApp` (this repo, Angular) and `../festanabApi` (Express) are **separate git
repositories**. A feature that changes an endpoint and the screen that calls it needs one
commit in each — there is no monorepo and no submodule. Always check both:

```bash
git -C . status --short
git -C ../festanabApi status --short
```

If both are dirty, commit the API first (the client depends on it), then this repo, with
subjects that describe each side's own change — not the same sentence twice.

## 1. Gather context

In a single message, run in parallel:

```bash
git status
git diff                 # unstaged
git diff --staged        # already staged
git log --oneline -10    # recent message style
```

Read the actual diff before writing a message. The subject must describe what the change
does, which you cannot infer from filenames alone.

## 2. Guards before staging

- **Stage explicit paths.** Use `git add src/app/... CLAUDE.md`, never `git add -A` or
  `git add .`.
- Never stage `dist/`, `.angular/`, `node_modules/`.
- **Watch `src/environments/`.** Both files are tracked and hold the Supabase key.
  `environment.ts` must keep `festanabApi: 'http://localhost:3000/api'` and
  `environment.prod.ts` the hosted `https://festanab-api.vercel.app/api` — a swapped URL
  committed by accident breaks the other environment silently. If the diff touches these
  files for any reason other than an intentional config change, leave them out and say so.
  Never commit a new secret into them.
- This repo's history is linear on `main`; every commit lands there directly. Stay on
  `main` unless the user asks for a branch.

## 3. Check before committing

There is no test suite, and lint is not runnable (see CLAUDE.md). Two checks exist:

```bash
npm run format    # Prettier is the formatting authority - run it if .ts/.html changed
npm run build     # the only real check: strict TS + strictTemplates
```

Run `npm run format` **before** staging so the formatting lands in the same commit, then
stage, then `npm run build`. If the build fails, fix it before committing; if the user
wants to commit anyway, report the failure.

If the change also touched `../festanabApi/src`, run `npm run build` there too.

## 4. Message format

A **single subject line, no body**. English, lowercase (except proper nouns), no trailing
period, no conventional-commits prefix (no `feat:`, `fix(scope):`), ~72 chars max.

Patterns this repo uses:

| Pattern | Example from history |
| --- | --- |
| `add <thing>` | `add excel export button to inventory screen` |
| `new <thing>` | `new work record component` |
| `fix <thing>` | `fix settle` |
| `update <x>` | `update labels and design for reservation section in customer quotation` |
| `redesign <screen>` | `redesign customer quotation screen with monochrome black style` |
| `handle <x> on <y>` | `handle error on interceptor` |
| `remove <x>` | `remove 15 step` |
| `<a>, <b> and <c>` | `add sidebar logout, dashboard auth guard and server-side event filters` |

Name things the way the app names them — screen or component names (`inventory screen`,
`work record component`, `customer quotation`), route segments, endpoint paths
(`get-events`, `add-hour`), domain terms (`liquidación`, `horas`, `aux`) — not file paths
or class names. Spanish domain words are fine where the app uses them.

**Do not write** `changes`, `new changes`, `update`, `update label`, `wip`, or `fix bug`.
The early history is full of these and they are useless when bisecting.

```
good:  add debug hours calculator and unify hour entry pickers
good:  make hour edit work from the public employee hours page
bad:   update labels
bad:   feat(inventory): add excel export
bad:   fix: update cost size
```

## 5. Attribution trailer

End the message with the `Co-Authored-By:` line that **this session's** attribution
guidance specifies (it arrives in a system reminder and names the current model). Do not
copy the trailer from an older commit — those name whichever model wrote them.

## 6. Commit

Pass the message through a PowerShell single-quoted here-string, with `'@` at column 0:

```powershell
git commit -m @'
add excel export button to inventory screen

Co-Authored-By: <line from this session's attribution guidance>
'@
```

The Bash tool in this environment mangles `<<'EOF'` heredocs — if you use Bash, write the
message to a file in the scratchpad directory and commit with `git commit -F <file>`.

Never pass `--no-verify` or `--no-gpg-sign`. Prefer a new commit over `--amend`.

## 7. Verify and stop

```bash
git log -1 --stat
git status
```

Confirm the commit landed and that nothing from `src/environments/` slipped in unintended.
**Do not push** unless the user asks — both repos deploy from `main` on Vercel
(`vercel.json` here, `.vercel/project.json` there), so a push ships to production.
