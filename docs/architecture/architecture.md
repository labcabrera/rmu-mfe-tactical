# Architecture

This document describes how rmu-mfe-tactical is built: its architectural style, components, technology and dependencies. It is intended for developers and architects working on or reviewing the project.

## Overview

rmu-mfe-tactical is the part of the RMU Engine web application where a combat is played. A tactical game belongs to a strategic game and gathers the characters, factions and NPCs that take part in an encounter. The project offers the list, the view and the form of the tactical games, with their roster, their sides and their outcome, and the combat dashboard: the round and its phases, the initiative, the actions each actor declares and the screens that resolve them (attacks, maneuvers, movement, spells, medical actions and the use of items), the round log and the damage dealt.

It is a micro frontend: it has no page of its own. The host application, rmu-mfe-shell, signs the user in, loads this project at runtime and mounts it under the `/tactical` route.

## Architectural style

The project is a Module Federation remote. Webpack builds it as the container `tactical`, with the entry file `tactical-app.js`, which exposes two modules:

| Module | Source | Consumer | Purpose |
| --- | --- | --- | --- |
| `./TacticalApp` | `src/App.tsx` | rmu-mfe-shell | The React application, rendered inside the layout and the router of the shell. |
| `./BoardCombat` | `src/exposed/BoardCombat.tsx` | rmu-mfe-tactical-board | The combat of the dashboard as one component: the action palette, the resolution dialog of any action and the round header with its step buttons. |

`./BoardCombat` lets the visual board play movement and combat with the screens and the rules of the dashboard, without copying them. The board keeps the map and tells the module what to open through its props: the game, the actor that declares, the action to resolve and what it knows about the attack. The module answers with callbacks when an action is declared or changes. It renders its own `MfeRoot` and `CombatProvider`, because each micro frontend bundles its own copy of the shared library and the providers of the host are not the ones this code reads. Module Federation does not check the props at build time: the consumer declares them by hand in its `src/types/remotes.d.ts`, and a change in `BoardCombatProps` has to be made in both projects.

React, React DOM, React Router, MUI, Emotion, the OIDC client, i18next and React Query are shared singletons: the remote uses the copies the shell has loaded, so their versions must stay compatible with those of the shell.

Inside the remote the code is organized by feature, in the folders of `src/modules/`:

| Folder | Content |
| --- | --- |
| `tactical-games/` | List, view and form of the games, the roster, the sides and the outcome. |
| `combat-dashboard/` | The dashboard: list of actors, action palette, declaration dialogs, resolution flows, round log and damage view. |
| `actor-round/` | The sheet of an actor in a round: bars, injuries, effects, alerts, hazards, poisons, medical and psychology dialogs. |
| `combat/` | `CombatProvider` and its contexts: the state of the combat every screen reads. |
| `api/` | The calls of rmu-api-tactical and rmu-api-tactical-board written in this project, with their types. |
| `services/`, `hooks/`, `shared/` | Pure rule helpers, hooks and components several features need. |

Every page is loaded on demand as its own chunk. The combat state is kept by React Query inside `CombatProvider`: the game, the actor rounds and the actions of the round shown, plus the strategic game, the characters, the factions and the NPCs they refer to. It is dropped when the dashboard is left, so entering again loads it anew.

Changes made by other users arrive through a server-sent event stream of rmu-api-tactical. A notice of the stream carries no data: it says what changed and who did it. The provider then reads the affected data again through REST and shows a message with who did what. The round header shows the state of the connection. Inside `./BoardCombat` the provider does not listen: the board listens to the streams itself and passes what it hears. See [Integrations](integrations.md).

UI components, the HTTP client, the clients of the other APIs, the reader of the live stream and the translation helpers come from rmu-react-shared-lib. That library is not published to a registry: `package.json` takes it from the sibling checkout, and it is compiled into the bundle of this remote.

## Context

![C4 context](../diagrams/c4-context.svg)

Source: [c4-context.puml](../diagrams/c4-context.puml). The user opens RMU Engine in the shell, which loads this remote. The tactical board loads the combat module of this remote as well. From the browser, the remote calls the RMU APIs with the access token of the user, listens to the live stream of the game and loads images and translations from rmu-mfe-assets.

## Components

![C4 components](../diagrams/c4-component.svg)

Source: [c4-component.puml](../diagrams/c4-component.puml).

| Component | Responsibility |
| --- | --- |
| Remote entry | Exposes the application to the shell as `tactical/TacticalApp` and the combat module to the tactical board as `tactical/BoardCombat`. |
| Application and routes | Maps each path under `/tactical` to a page and loads it on demand. |
| Game pages | List, view and form of tactical games, with the roster, the sides and the outcome. |
| Combat dashboard | The round of a game: actors, action palette, resolution flows, log and damage. |
| Board combat module | The action palette, the resolution dialog and the round header of the dashboard, for the tactical board. |
| Combat provider | Loads the game, its round and its actions, and reads them again when the live stream says they changed. |
| API clients | Calls of rmu-api-tactical for actions, actor rounds, sides, roster and fear checks, and the check of the board. |
| Shared library | UI components, HTTP client, other API clients, live stream reader and translation helpers, bundled into the remote. |

The routes of the application, under `/tactical`:

| Path | Page |
| --- | --- |
| `/` | Home of the module. |
| `/games` | List of tactical games. |
| `/games/create` | Form of a new game. |
| `/games/view/:gameId` | View of a game: roster, sides, environment and outcome. |
| `/games/edit/:gameId` | Form of an existing game. |
| `/combat/:gameId` | Combat dashboard. |

## Technology stack

| Technology | Version | Purpose |
| --- | --- | --- |
| TypeScript | 6 | Language. |
| React | 19 | UI library. |
| MUI | 9 | Component library and theme. |
| React Router | 7 | Routes inside the remote. |
| React Query | 5 | Reading and caching API data in the browser. |
| i18next | 27 | Translations, English and Spanish. |
| Webpack | 5 | Build and Module Federation. |
| SWC | 1 | TypeScript and JSX compilation. |
| Vitest | 5 | Unit tests. |
| pnpm | 10 | Package manager. |
| Node.js | 24 | Build runtime. |
| nginx | 1.27 | Serves the built files in the container image. |

## External dependencies

| Dependency | Type | Purpose | Reference |
| --- | --- | --- | --- |
| rmu-mfe-shell | Host application | Signs the user in, provides the layout, the theme and the runtime configuration, and mounts the remote. | [Deployment](../deployment/deployment.md) |
| rmu-mfe-tactical-board | Consumer remote | Loads `tactical/BoardCombat` at runtime. The dashboard links to its route `/tactical-board/games/:gameId`. | [Deployment](../deployment/deployment.md) |
| rmu-react-shared-lib | Library | UI components, HTTP client, API clients and the reader of the live stream. | [Testing](../development/testing.md) |
| rmu-mfe-assets | Static files | Images and translations. | [Configuration](configuration.md) |
| rmu-api-tactical, rmu-api-tactical-board, rmu-api-strategic, rmu-api-core, rmu-api-npcs, rmu-api-items, rmu-api-spells, rmu-api-media | REST APIs | Games and combat, the board, campaigns and characters, catalogs and rule tables, NPCs, items, spell lists and images. | [Integrations](integrations.md) |
| Keycloak | Identity provider | Issues the access token, through the shell. | [Security](security.md) |

## Related decisions

How the frontends of RMU Engine are split and served is described in `docs/architecture/frontends.adoc` of rmu-platform. The project has no architectural decision records of its own under `docs/adr/` yet.
