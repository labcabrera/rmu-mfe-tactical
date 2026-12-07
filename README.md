# rmu-mfe-tactical

[![License](https://img.shields.io/badge/license-GPL3.0-green.svg)](https://www.gnu.org/licenses/gpl-3.0.html)
[![Rolemaster](https://img.shields.io/badge/rolemaster-rmu-green.svg)](http://ironcrown.co.uk/unified-rolemaster/)
[![React 19](https://img.shields.io/badge/react-19-green.svg)](https://www.npmjs.com/package/react)
[![Material UI 9.5.0](https://img.shields.io/badge/@mui-9.5.0-green.svg)](https://www.npmjs.com/package/@mui/material/v/9.5.0)

Micro frontend of RMU Engine for the tactical games and the combat dashboard.

> [!WARNING]
> **This application is an independent project developed by fans of Rolemaster Unified. It is not affiliated with, endorsed by, or licensed by Iron Crown Enterprises (ICE), the owners of the Rolemaster intellectual property.**
> **All Rolemaster trademarks, game systems, and materials are the property of Iron Crown Enterprises. This software is provided for personal, non-commercial use only. If you enjoy Rolemaster, please support the official publications and content from ICE.**

## Overview

rmu-mfe-tactical is where a combat is played. It holds the tactical games of a campaign, with their roster and sides, and the combat dashboard: the rounds and their phases, the initiative, the actions each actor declares and the screens that resolve them, the round log and the damage dealt. What other users do in the same game shows up without reloading, through a live stream of the API.

It is a Webpack Module Federation remote with no page of its own. [rmu-mfe-shell](https://github.com/labcabrera/rmu-mfe-shell) signs the user in, loads it at runtime and mounts it under `/tactical`. It also exposes the combat of the dashboard as a module, `tactical/BoardCombat`, which [rmu-mfe-tactical-board](https://github.com/labcabrera/rmu-mfe-tactical-board) loads to play on the visual board. Its data comes from the RMU APIs, mainly [rmu-api-tactical](https://github.com/labcabrera/rmu-api-tactical).

![System context](docs/diagrams/c4-context.svg)

Source of the diagram: [docs/diagrams/c4-context.puml](docs/diagrams/c4-context.puml). The project is part of [RMU Engine](https://github.com/labcabrera/rmu-platform).

## Getting started

Prerequisites:

- Node.js 24 (`nvm use`) and pnpm 10 through corepack (`corepack enable`).
- A checkout of [rmu-react-shared-lib](https://github.com/labcabrera/rmu-react-shared-lib) next to this one. The library is not published to a registry: `package.json` takes it from `../rmu-react-shared-lib`.
- Docker, to run the rest of RMU Engine from [rmu-platform](https://github.com/labcabrera/rmu-platform).

```bash
make link-shared-lib   # builds the library and installs the dependencies
make build             # production bundle in dist/
```

After a change in the library, build it again (`pnpm run build` in its checkout): this project picks it up through the link.

## Local development

`make help` lists every target. The Makefile only wraps pnpm, Docker and git.

The remote is always seen inside the shell, through the gateway of rmu-platform at http://localhost. Start the stack there (`make up`), then choose how this remote is served:

| How | Commands |
| --- | --- |
| Dev server with hot reload | `cp .env.example .env`, `make start` here and `make mfe-dev s=tactical` in rmu-platform, which stops the container so the gateway routes `/mfe/tactical/` to port 8083. `make mfe-container s=tactical` goes back to the container. |
| Container built from this checkout | `make up-local p=rmu-mfe-tactical` in rmu-platform, which builds the image and starts it in place of the published one. |

Open http://localhost/tactical, not the port of the dev server: the remote has no page of its own.

`make docker-build` builds the image `labcabrera/rmu-mfe-tactical:local` on its own.

Visible text goes through `t()`: the linter rejects literal strings. The translations are in [rmu-mfe-assets](https://github.com/labcabrera/rmu-mfe-assets), in `locales/tactical_{en,es}.json`.

A change in the props of `src/exposed/BoardCombat.tsx` has to be copied to `src/types/remotes.d.ts` of rmu-mfe-tactical-board: Module Federation does not check them at build time.

## Configuration

No address is compiled into the bundle: the application reads its settings at runtime from `env-config.js`. Inside the shell, the configuration of the shell applies. The variables are described in [docs/architecture/configuration.md](docs/architecture/configuration.md), and `.env.example` has the local values.

## Testing

The pure rule modules have unit tests, next to the code they test. The rest of the checks are static.

```bash
pnpm run test            # unit tests (Vitest)
pnpm run lint            # ESLint, including untranslated text
pnpm exec tsc --noEmit   # type check
make build               # the bundle builds
```

See [docs/development/testing.md](docs/development/testing.md).

## Documentation

Architecture, configuration, security, testing and deployment: [docs/](docs/index.md). Releases and images are described in [docs/deployment/deployment.md](docs/deployment/deployment.md).
