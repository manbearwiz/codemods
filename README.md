# codemods

[jscodeshift](https://github.com/facebook/jscodeshift) codemods for TypeScript, RxJS and Angular. Each one is published to npm as its own package.

| Package                                                                           | What it does                                                    |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| [`jscodeshift-ts-satisfies`](packages/jscodeshift-ts-satisfies)                   | Turns type annotations into `satisfies` expressions             |
| [`jscodeshift-rxjs-first-value-from`](packages/jscodeshift-rxjs-first-value-from) | Replaces `toPromise()` with `firstValueFrom` or `lastValueFrom` |
| [`jscodeshift-take-until-destroyed`](packages/jscodeshift-take-until-destroyed)   | Replaces `takeUntil` with Angular's `takeUntilDestroyed`        |

Run one on your code with `npx`:

```sh
npx jscodeshift-ts-satisfies src
```

## Development

Use the Node version in `.nvmrc`, then:

```sh
npm install
npm test
npm run typecheck
npm run lint
```

## Releases

Pushing to `main` runs [semantic-release](https://github.com/semantic-release/semantic-release) once per package. A package is released only when a `feat` or `fix` commit changes files in its folder. Tags look like `jscodeshift-ts-satisfies-v1.2.4`.

The transform paths, such as `src/ts-satisfies.ts`, are what people pass to `jscodeshift -t`. Moving or renaming one is a breaking change.

### Adding a package

1. Create `packages/<name>` with a `package.json` like the existing ones.
2. Add the name to the matrix in `.github/workflows/release.yml`.
3. Add a coverage threshold in `vitest.config.ts`.
4. Publish the first version by hand, then add `manbearwiz/codemods` and `release.yml` as its trusted publisher on npm.
