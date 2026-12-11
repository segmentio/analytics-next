# analytics-next

Yarn/Turborepo monorepo for Segment's JavaScript analytics SDKs: `@segment/analytics-next`
(browser, `packages/browser`), `@segment/analytics-node` (`packages/node`),
`@segment/analytics-core` (`packages/core`) and supporting packages and integration tests.

## Commands

Run from the repo root with Node from `.nvmrc` and Yarn 3 (see `DEVELOPMENT.md` and `.github/workflows/ci.yml`):

- Install: `yarn install --immutable`
- Build: `yarn build`
- Lint (includes `yarn constraints`): `yarn lint`
- Test: `yarn test`
- Typecheck: `yarn typecheck`
- Single package: `yarn run -T turbo run test --filter=@segment/analytics-next`

CI also runs `yarn test:check-dts`, Node integration tests and browser e2e tests.

## Changes and releasing

User-facing changes need a changeset (`yarn changeset`). See `RELEASING.md`.
