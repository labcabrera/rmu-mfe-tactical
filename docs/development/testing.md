# Testing

This document describes how rmu-mfe-tactical is verified and how to run its checks. It is intended for developers working on the project.

## Strategy

The rules the screens apply before they call an API are written as pure modules, apart from the components, and those modules have unit tests: which actions the palette offers, how an attack or a movement is declared, how the forms of maneuvers, spells and medical actions are filled, how damage and sides are summed up. Components, hooks and API calls have no tests here. The HTTP client, the reader of the live stream and the components taken from rmu-react-shared-lib are tested in that library.

The rest is static: the linter and the type checker, and that the production bundle builds.

Behaviour is checked by hand in the browser, through the gateway of rmu-platform, with the dev server taking the place of the container. The end-to-end tests of rmu-platform (`e2e/` in that project) include a combat flow that plays through the dashboard.

## Test types

| Type | Scope | Location | Tooling |
| --- | --- | --- | --- |
| Static analysis | Lint rules, including that every visible text is translated | `src/` | ESLint |
| Type check | The whole source, against the types of the shared library | `src/` | TypeScript |
| Unit | Pure rule modules, in the Node environment, with no DOM | `src/**/*.test.ts`, next to the module they test | Vitest |
| End to end | The combat flow on a tactical game of the running stack | `e2e/` of rmu-platform | Playwright |

## Running the tests

| Command | What it runs |
| --- | --- |
| `pnpm run test` | The unit tests, once. |
| `pnpm exec vitest run <file>` | One test file. `-t "<name>"` runs one test. |
| `pnpm run lint` | ESLint over `src`. It must report no errors. |
| `pnpm exec tsc --noEmit` | The type check. |
| `make build` | The production bundle. |
| `make e2e-combat` in rmu-platform | The combat flow against the running stack. It changes the first tactical game it finds. |

The CI workflow runs the lint, the type check, the unit tests and the build.

The project has no `typecheck` script and no `make check` target: the type check is run with `pnpm exec tsc --noEmit`.

## Test data

The unit tests build their data inline, in each test file. There is no `testdata/` directory and no shared fixture. Manual checks and the end-to-end tests use the data of the local stack of rmu-platform.

## Quality criteria

The build fails on any lint error, on a type error, on a failing test and when the bundle does not build. Lint warnings do not fail it. No coverage is measured and no coverage threshold applies.
