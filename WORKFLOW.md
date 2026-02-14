# PadelTime - Development Workflow

How to work on bug fixes, features, and deploy to production.

---

## 1. Start a Branch

Always work on a branch, never directly on `main`.

```bash
git checkout main
git pull
git checkout -b fix/login-bug        # bug fix
git checkout -b feature/dark-mode    # new feature
git checkout -b chore/update-deps    # maintenance
```

---

## 2. Test Locally

```bash
# Terminal 1: Backend
cd server/backend
npm run dev          # http://localhost:3000

# Terminal 2: Admin dashboard
cd server/admin
npm run dev          # http://localhost:5173

# Terminal 3: Mobile app
cd mobile
npx expo start
```

Admin dashboard talks to the backend on :3000 automatically via the Vite proxy.

---

## 3. Commit Your Changes

Stage specific files (avoid `git add .`):

```bash
git add server/backend/src/auth/auth.service.ts
git add server/admin/src/pages/LoginPage.tsx
git commit -m "Fix login error for invited users"
```

Commit often in small, focused chunks rather than one big commit at the end.

---

## 4. Merge to Main

```bash
git checkout main
git pull
git merge fix/login-bug
```

---

## 5. Deploy to Fly.io

```bash
cd server
fly deploy
```

Verify the deployment:

```bash
curl https://padeltime.fly.dev/health
```

---

## 6. Clean Up

```bash
git branch -d fix/login-bug          # delete local branch
git push origin --delete fix/login-bug  # delete remote branch (if pushed)
```

---

## Rollback (if something breaks)

```bash
# See recent deployments
fly releases -a padeltime

# Rollback to a previous release
fly releases rollback -a padeltime
```

Or fix forward: create a new branch, fix the issue, merge, and redeploy.

---

## Quick Reference

| Step | Command |
|------|---------|
| New branch | `git checkout -b fix/description` |
| Run backend | `cd server/backend && npm run dev` |
| Run admin | `cd server/admin && npm run dev` |
| Run mobile | `cd mobile && npx expo start` |
| Build admin | `cd server/admin && npm run build` |
| Run tests | `cd server/admin && npm test` |
| Commit | `git add <files> && git commit -m "message"` |
| Merge | `git checkout main && git merge fix/description` |
| Deploy | `cd server && fly deploy` |
| Rollback | `fly releases rollback -a padeltime` |

---

## Rules

- **`main` = production.** Only deploy from `main`.
- **Test locally before merging.** Run `npm run dev` and verify your changes work.
- **One branch per task.** Keep branches focused on a single fix or feature.
- **Never push untested code to `main`.**
