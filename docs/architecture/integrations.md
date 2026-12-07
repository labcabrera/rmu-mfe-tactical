# Integrations

This document describes the external APIs rmu-mfe-tactical consumes. It is intended for developers of the project and of the APIs it calls.

## Overview

The remote calls the RMU APIs from the browser, with synchronous REST requests through the gateway. Every request carries the access token of the signed-in user and the `X-RMU-Client` header, which identifies the browser tab. A `401` triggers one silent renewal of the session and one retry. An error response is turned into an error with the `code` and the message of the API, which the pages show translated.

Every request goes through the HTTP client of rmu-react-shared-lib. The calls of the combat are written in this project, in `src/modules/api/`: actions, actor rounds, sides, roster, fear checks and the check of the board. The calls of the tactical game itself and of the other APIs are functions of the shared library (`src/api/` in that project).

Besides REST, the combat dashboard keeps one server-sent event stream open with rmu-api-tactical, described below.

## Consumed APIs

| API | Purpose | Owner | Contract |
| --- | --- | --- | --- |
| rmu-api-tactical | Reads, creates, changes, finishes and deletes tactical games, with their roster, sides and environment. Starts rounds and phases and rolls initiatives. Declares, prepares, resolves and deletes the actions of a round. Changes the state of an actor in a round: hit points, effects, injuries, alerts, poisons, resistance rolls and fear. Live stream of the changes of a game. | RMU Engine | `docs/apis/provided/rmu-api-tactical-v1.yaml` of rmu-api-tactical. |
| rmu-api-tactical-board | Reads the board of a game, only to know whether it exists, to offer "open board" or "create board" in the dashboard. | RMU Engine | `docs/apis/provided/rmu-api-tactical-board-v1.yaml` of rmu-api-tactical-board. |
| rmu-api-strategic | Reads the strategic games the user takes part in, and the factions, characters, character spells and items of the game a tactical game belongs to. | RMU Engine | `docs/apis/provided/rmu-api-strategic-v1.yaml` of rmu-api-strategic. |
| rmu-api-core | Reads skills, skill categories and enumerations, the difficulty guide of a skill, the healing and psychology tables the dialogs use for their hints, and the generic realms. | RMU Engine | `docs/apis/provided/rmu-api-core-v1.yaml` of rmu-api-core. |
| rmu-api-npcs | Reads the NPCs and creatures that can join the roster, and those already in it. | RMU Engine | `docs/apis/provided/rmu-api-npcs-v1.yaml` of rmu-api-npcs. |
| rmu-api-items | Reads the poisons and herbs of the item catalog. | RMU Engine | `docs/apis/provided/rmu-api-items-v1.yaml` of rmu-api-items. |
| rmu-api-spells | Reads the spell lists, when a skill specialized by spell list is picked as an aid of a maneuver. | RMU Engine | `docs/apis/provided/rmu-api-spells-v1.yaml` of rmu-api-spells. |
| rmu-api-media | Lists and uploads the images chosen for a tactical game. | RMU Engine | `docs/apis/provided/rmu-api-media-v1.yaml` of rmu-api-media. |

None of these contracts is copied to `docs/apis/consumed/`. The types of the requests and responses are written by hand, in `src/modules/api/*.dto.ts` and in rmu-react-shared-lib, not generated from the contracts.

The healing and psychology tables of rmu-api-core are only served to users with access to the rule book they come from. When the request fails the dialogs work without their hints. The check of the board fails silently as well: the button is not shown and a warning is written to the browser console.

## Live updates

While the combat dashboard is open and its tab is visible, the remote listens to `GET <RMU_API_TACTICAL_URI>/tactical-games/:gameId/events`, a server-sent event stream.

| Aspect | Behaviour |
| --- | --- |
| Transport | The stream is read with `fetch`, not with `EventSource`, so the access token travels in the `Authorization` header. The request also carries `X-RMU-Client`. |
| Messages | Each message is a notice: the event name, the game, who did it, the tab that did it, and the kind and id of what changed. It carries no data. `ready` and `ping` messages are ignored. |
| Own changes | A notice whose tab id is the one of this tab is dropped: the tab already has the result of its own request. |
| Reaction | Notices that arrive within 300 ms are handled together. The provider reads again the round, or the whole combat when the game itself changed, and marks the actions that changed. A message tells who did what, except for changes of the same user in another tab. |
| Hidden tab | The stream is closed while the tab is hidden. Back in sight it connects again and reloads the whole combat instead of replaying what it missed. |
| Reconnection | A cut stream is retried after 1, 2, 5, 10 and then every 30 seconds. Once open again, the whole combat is reloaded. The server ends the stream when the token expires, and the next try carries the renewed one. |
| Refusal | A `403` or `404` stops the retries. The indicator of the round header turns grey and the user refreshes by hand. |

The code of the stream is in rmu-react-shared-lib (`src/live/`). This project uses it in `src/modules/combat/CombatProvider.tsx`.

When the combat runs inside rmu-mfe-tactical-board, through `tactical/BoardCombat`, this project opens no stream. The board listens to the streams of rmu-api-tactical and rmu-api-tactical-board and passes the state of its connection and the notices it heard as props.
