# Deployment

This document describes how rmu-mfe-tactical is built, released and deployed. It is intended for developers and for whoever operates the project.

## Deployable unit

A container image, `labcabrera/rmu-mfe-tactical`, published to Docker Hub. It is nginx serving the production bundle: `tactical-app.js`, its chunks and `env-config.js`. It listens on port 80 and publishes no port of its own: the gateway of rmu-platform serves it under `/mfe/tactical/`.

The image is built with `docker build` for the platform of the machine that builds it. No multi-platform build is defined in this project.

The shared library is compiled into the bundle. The image build takes it from a sibling checkout, passed as the named build context `shared-lib`, so the version of the library an image carries is the one of that checkout when it was built.

## Pipeline

| Stage | Trigger | Purpose |
| --- | --- | --- |
| Check | Push to `develop` or `master`, and pull requests | Builds the shared library from its `develop` branch, installs, lints, type-checks, runs the unit tests and builds the bundle. |
| Release | `make create-release`, run by hand from a clean `develop` | Merges into `master`, computes the version from the commits, tags it, updates `CHANGELOG.md`, moves `develop` to the next `-SNAPSHOT` and pushes it. `RELEASE_BUMP=patch\|minor\|major` forces the bump. |
| Publish | `make docker-push IMAGE_TAG=<version>`, run by hand | Builds the image and pushes it to Docker Hub. |

## Environments

| Environment | Purpose | Promotion trigger |
| --- | --- | --- |
| Local | Development, with the stack of rmu-platform. | `make up-local p=rmu-mfe-tactical` in rmu-platform, which builds the image with the tag `local` and starts it in place of the published one. `make docker-build` here builds the same image on its own. |
| Production | The public deployment, with the Compose files of rmu-platform. | The version of the image is set by hand in the environment file of rmu-platform, as `RMU_MFE_TACTICAL_VERSION`. Without it the tag `latest` is used. |

The project has no Compose file of its own.

## Configuration per environment

The image is the same in every environment. Inside the shell the runtime configuration of the shell applies, so this container needs no setting of its own to work. See [Configuration](../architecture/configuration.md).

## Release and rollback

Versions follow Semantic Versioning and are computed by semantic-release from Conventional Commits. Tags have no `v` prefix. A release is deployed by setting its version in rmu-platform and starting the container again.

The entry file `tactical-app.js` is always revalidated by the browser, and the chunks carry the hash of their content in their name and are cached for good, so a new version is picked up on the next load of the page. To roll back, set the previous version in rmu-platform and start the container again.

The remote must stay compatible with the two applications that load it:

- rmu-mfe-shell: the libraries they share as singletons and the route it is mounted under. A change in either is released together with the shell.
- rmu-mfe-tactical-board: the same shared libraries, and the props of `tactical/BoardCombat`, which the board declares by hand. A change in those props is released together with the board. The board loads `tactical-app.js` from this container at runtime, so while this container is down the board has no combat.
