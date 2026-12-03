@AGENTS.md

# Unwired Brain

Read `README.md` first: it is the hand-off document (status, setup, file map, product rules, gotchas, roadmap). After any relevant change, update README.md (Status table and Changelog) in the same session.

The README's **To do** section is the task list: tick items off when done and add new ones there.

Every change Sam asks for comes with tests: unit tests in `tests/unit` (Vitest) for logic, and Playwright checks in `tests/e2e` (iPhone 17 Pro, iPad mini, desktop Safari/Chrome, WCAG 2.2 AA via axe) for anything visible. Run `npm test` and `npm run test:e2e` before deploying; CI runs both on GitHub.
