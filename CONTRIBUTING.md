# Contributing to quantwave-charts

Thanks for contributing to `quantwave-charts`!

## Setup

```bash
pnpm install
pnpm build
pnpm typecheck
pnpm test
pnpm dev   # launches apps/demo at localhost:5173
```

## Guidelines

- Keep `packages/charts` (`@quantwave/charts`) **zero-runtime-dependency**.
- Keep `@quantwave/wasm` in `peerDependencies` (`peerDependenciesMeta.optional = true`).
- Add unit tests in `packages/charts/tests/adapters.test.ts` for every new adapter or helper.
- Keep examples in `examples/` type-clean under `strict: true` + `noUncheckedIndexedAccess: true`.
- Never commit `.wasm` artifacts or secrets.

## Releases

Releases are published automatically by [`.github/workflows/release.yml`](.github/workflows/release.yml) when a `v*` tag matching `packages/charts/package.json` is pushed (OIDC Trusted Publishing with Sigstore provenance).
