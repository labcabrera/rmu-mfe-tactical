# Observability

This document describes what rmu-mfe-tactical emits to observe it in operation: logs, metrics, traces and health checks. It is intended for developers and for whoever operates the project.

## Logs

The container runs nginx, which writes one access line per request and its errors to standard output and standard error. The lines are in the default nginx format, not JSON.

The application runs in the browser and sends no logs to a server. Errors of API calls are shown to the user in the page. One failure is only written to the browser console, as a warning: the check of whether a game has a board.

For a developer, setting `rmu-debug` to `true` in the local storage of the browser shows a panel with the raw state of the combat below the page.

## Metrics

Not applicable. The container serves static files and exposes no metrics endpoint, and the application reports no usage or performance metrics from the browser.

## Traces

Not applicable. The application adds no trace context to its requests. The requests it sends are traced from the gateway and the APIs onwards.

## Health checks

| Endpoint | Purpose |
| --- | --- |
| `GET /env-config.js` | The container is healthy when this file exists and contains `__RMU_CONFIG__`: nginx is serving, and the runtime configuration was rendered when it started. |

The check is declared in the Compose files of rmu-platform, not in the image. The file is checked by content because it only exists once the configuration has been rendered.

The state of the live stream is not a health check of the project, but it is visible to the user: the round header of the dashboard shows a dot that is green while the view follows the changes of other users, amber while it connects and grey when it does not.

## Dashboards and alerts

Not applicable. No dashboard or alert is defined for this project.
