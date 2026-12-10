# Contributing

Thank you for helping. A few things to know before you open a pull request.

## The CLA

Before your first pull request can be merged, sign the [Contributor License Agreement](CLA.md). The cla-assistant check on the pull request asks you to; it takes one click with your GitHub account.

You keep the copyright in your work. The agreement lets the maintainer change the project's license later, including offering a commercial license, without asking every contributor again. The versions already published with your work stay under their license.

## License

The project is under the GNU Affero General Public License, version 3 or later, with the attribution terms in [NOTICE](NOTICE). Every source file starts with the license header. Add it where it is missing with `node scripts/license-headers.mjs`. A new dependency needs a license that is compatible with the AGPL.

## Before you open a pull request

- `npm run lint`, `npm run typecheck` and `npm test` pass.
- `npm run e2e` passes, if you changed a screen. It needs `../parking-api` next to this folder; see `e2e/README.md`.
- Code, comments and commit messages are in English. Text that people see is in Hebrew, in `src/strings/he.ts`, gender-neutral where possible.
- The API types are generated (`npm run gen:api`), never written by hand.
- No personal details anywhere: not in code, tests, issues or logs. Use made-up names, emails and phone numbers.
- `CLAUDE.md` has the commands and the conventions.

## Security issues

Please don't open a public issue. Use "Report a vulnerability" in the repo's Security tab, which reaches the maintainer privately.
