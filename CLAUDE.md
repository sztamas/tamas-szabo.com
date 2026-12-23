## Git workflow (repos with a next_release branch)

- Branch feature/<name> off next_release. Push without -u.
- Open a PR to next_release, then merge it locally with --no-ff and
  push (not gh pr merge). This deploys to UAT.
- Then open a PR from next_release to main/master and stop. Never merge
  that one: releasing is my job.
- If something is blocked, tell me. Don't work around it.
