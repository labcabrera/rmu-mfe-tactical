# Security

This document describes how rmu-mfe-tactical authenticates users, limits what they can do and treats sensitive data. It is intended for developers and security reviewers.

## Overview

The project is a browser application served as static files. It exposes no API and stores nothing on a server. Every protected operation is decided by the API that receives it: what this project hides or disables in the screen is a convenience for the user, not a control.

## Inbound authentication

The container serves public static files and authenticates nobody: the bundle holds no secret and no data.

The user is signed in by the shell, with OpenID Connect against Keycloak, using the Authorization Code flow with PKCE and a public client. The remote does not sign in on its own. It reads the session of the shell through the shared OIDC context. The same holds for the combat module loaded by rmu-mfe-tactical-board.

## Authorization

The APIs decide. The screen follows them in one way:

| Check | Source | Effect |
| --- | --- | --- |
| Management of a game | The `access` field rmu-api-tactical answers for the signed-in user. `manage` is given to the game masters of the strategic game and to administrators. | Shows or hides what only who runs the game does: edit, delete and finish the game, change its roster, sides and environment, start phases and rounds, declare in a past phase, the bulk actions and the creation of the board. A game answered without the field is treated as manageable, and the API still decides. |

The other members of the game read it and act with the actors of their factions. This project does not check which actors those are: rmu-api-tactical rejects the action. An operation the user is not allowed to do is rejected by the API with a `403`, which the page shows.

The project reads no group or role from the token.

## Outbound credentials

Requests to the RMU APIs carry the access token of the user as a bearer token. When an API answers `401`, the session is renewed silently once and the request is retried. The live stream of a game carries the token in the `Authorization` header as well, never in the address, so it stays out of the access logs. The token is kept by the OIDC client of the shell. This project does not store it.

## Secrets management

Not applicable. The project has no secrets: its runtime configuration is public and is sent to the browser.

## Sensitive data

| Data | Where it is kept | Notes |
| --- | --- | --- |
| Games, actors, actions and the characters and NPCs behind them | Memory | Cached by React Query. The data of a combat is dropped when the dashboard is left. |
| Purpose of a declared maneuver, by action id (`rmu-tactical-maneuver-purpose:<actionId>`) | Session storage | A choice of the screen with no personal data. Removed when the tab is closed. |
| Light chosen for the maneuvers of a game (`rmu-tactical-maneuver-light:<gameId>`) | Session storage | A choice of the screen with no personal data. |
| Whether the log strip of the dashboard is open (`rmu.combat.log-strip`) | Local storage | A preference of the browser. |
| The flag `rmu-debug` | Local storage | Only read. Set by hand to `true`, it shows a panel with the raw state of the combat. |

The id of the user is read from the token to tell the changes of the same user in another tab from those of other users. The messages of the live updates show the name of the member of the strategic game who made a change, read from rmu-api-strategic or from the notice itself.

## API security profile

Frontend-to-backend: a browser application that calls the APIs with the token of the signed-in user, obtained with Authorization Code and PKCE. No exceptions are recorded.
