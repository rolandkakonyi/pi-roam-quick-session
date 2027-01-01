# Contributing

Small fixes and documentation improvements can go straight to a pull request.
For larger features, API changes or a new approach to the sidebar, discuss the
problem in a [GitHub issue](https://github.com/rolandkakonyi/pi-roam-quick-session/issues) first.

## Run locally

From the repository root, use the Node.js version in `.nvmrc` and its bundled
npm. Install Chrome or Chromium for `npm test`. If Pi Roam can't find the
browser, set `CHROMIUM_BIN` to its executable path. No account, model provider
or running Pi is needed for the automated checks.

```sh
npm ci --ignore-scripts
npm run check
npm test
npm pack --dry-run
```

Use `npm run check` for a quick TypeScript and plugin manifest check. CI runs
all four commands. The component tests run the Coding sidebar and command
palette in a browser against a local Pi Roam test server. They use real
projects, sessions and permission changes but replace the composer.
Pi Roam loads the source directly; there is no separate build or lint step.

For layout changes, install the checkout's absolute path in **Plugins > Add
plugin** on a test Pi, then use **Apply** after edits. Check hover, Tab focus
and the adjacent menu on desktop, and tap the button in the phone drawer.
Use a sample project and don't send a message unless you want a real session.

## Make a focused change

Follow the surrounding style, keep changes small, justify dependencies and
limit permissions to what the feature needs. Add a regression test for bug
fixes where practical and update documentation for behavior changes. Never
commit secrets, personal paths or real session data.

AI assistance is welcome. Follow any applicable repository instructions and
review, understand and test everything you submit. Avoid speculative changes
and unreviewed output.

## Submit a pull request

Use imperative commit messages and one logical change per PR. Explain the
problem and result, list checks and any gaps, and include sanitized screenshots
for visual changes. Address relevant feedback and make sure CI passes.

Never report vulnerabilities in a public issue or PR. Contributions are under
the [MIT license](LICENSE). Preserve third-party notices and attribution.
