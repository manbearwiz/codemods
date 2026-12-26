# jscodeshift-rxjs-first-value-from

[![npm](https://img.shields.io/npm/v/jscodeshift-rxjs-first-value-from?style=flat-square)](https://www.npmjs.com/package/jscodeshift-rxjs-first-value-from?activeTab=versions)
[![NPM](https://img.shields.io/npm/l/jscodeshift-rxjs-first-value-from?style=flat-square)](https://github.com/manbearwiz/codemods/blob/main/LICENSE)
[![npm](https://img.shields.io/npm/dt/jscodeshift-rxjs-first-value-from?style=flat-square)](https://www.npmjs.com/package/jscodeshift-rxjs-first-value-from)
[![GitHub issues](https://img.shields.io/github/issues/manbearwiz/codemods?style=flat-square)](https://github.com/manbearwiz/codemods/issues)
[![semantic-release: angular](https://img.shields.io/badge/semantic--release-angular-e10079?logo=semantic-release&style=flat-square)](https://github.com/semantic-release/semantic-release)

This codemod automates the migration from RxJS’s deprecated `.toPromise()` method to `firstValueFrom` and `lastValueFrom`. Promises piped with `take(1)` or `first()` are replaced with `firstValueFrom`, while other cases default to `lastValueFrom`. Import statements are also updated to include the new functions and remove unused imports.

- [jscodeshift-rxjs-first-value-from](#jscodeshift-rxjs-first-value-from)
  - [Usage](#usage)
    - [Examples](#examples)
      - [`toPromise` to `firstValueFrom`](#topromise-to-firstvaluefrom)
      - [`toPromise` to `lastValueFrom`](#topromise-to-lastvaluefrom)
      - [`toPromise` with type argument](#topromise-with-type-argument)
      - [`subscribe` to `firstValueFrom`](#subscribe-to-firstvaluefrom)
  - [Running Unit Tests](#running-unit-tests)
  - [Contributing](#contributing)
  - [License](#license)

## Usage

Run the codemod on the files or folders you want to change:

```bash
npx jscodeshift-rxjs-first-value-from src
```

Add `--dry --print` to preview the changes without saving them. Any other [jscodeshift option](https://github.com/facebook/jscodeshift#usage-cli) works too.

To run it with `jscodeshift` yourself, install the package and pass the path to the transform:

```bash
npm install --save-dev jscodeshift-rxjs-first-value-from
npx jscodeshift -t node_modules/jscodeshift-rxjs-first-value-from/src/first-value-from.ts src
```

### Examples

#### `toPromise` to `firstValueFrom`

When calling `toPromise` on a pipe containing `take(1)` or `first()` the codemod will replace it with `firstValueFrom`.

Before:

```ts
import { take, map } from 'rxjs/operators';

const name = getUser()
  .pipe(
    map((user) => user.name),
    take(1),
  )
  .toPromise();
```

After running the codemod:

```ts
import { firstValueFrom } from 'rxjs';
import { map } from 'rxjs/operators';

const name = firstValueFrom(getUser().pipe(map((user) => user.name)));
```

#### `toPromise` to `lastValueFrom`

When calling `toPromise` on a pipe without `take(1)` or `first()` the codemod will replace it with `lastValueFrom`.

Before:

```ts
import { map } from 'rxjs/operators';

const name = getUser()
  .pipe(map((user) => user.name))
  .toPromise();
```

After running the codemod:

```ts
import { lastValueFrom } from 'rxjs';
import { map } from 'rxjs/operators';

const name = lastValueFrom(getUser().pipe(map((user) => user.name)));
```

#### `toPromise` with type argument

When calling `toPromise` with a type argument, the codemod will cast the observable to the specified type.

Before:

```ts
import { map } from 'rxjs/operators';

const name = getUser()
  .pipe(map((user) => user.name))
  .toPromise<string>();
```

After running the codemod:

```ts
import { lastValueFrom } from 'rxjs';
import { map } from 'rxjs/operators';

const name = lastValueFrom(
  getUser().pipe(map((user) => user.name)) as Observable<string>,
);
```

#### `subscribe` to `firstValueFrom`

When calling `subscribe` on an observable with a single value, the codemod will replace it with `firstValueFrom`.

Before:

```ts
import { map } from 'rxjs/operators';

getUser()
  .pipe(
    map((user) => user.name),
    take(1),
  )
  .subscribe((name) => console.log(name));
```

After running the codemod:

```ts
import { firstValueFrom } from 'rxjs';
import { map } from 'rxjs/operators';

firstValueFrom(getUser().pipe(map((user) => user.name))).then((name) =>
  console.log(name),
);
```

## Running Unit Tests

This repository includes a suite of unit tests to ensure the codemod behaves as expected across a variety of cases.

To run the tests, install the dependencies and use `vitest` from the root of the repository:

```sh
npm install
npm test
```

## Contributing

Contributions are welcome! If you’d like to contribute, please fork the repository and submit a pull request.

1. Fork the project
2. Create a feature branch (`git checkout -b feature-name`)
3. Commit your changes (`git commit -m 'Add some feature'`)
4. Push to the branch (`git push origin feature-name`)
5. Open a pull request

Please make sure to update tests as appropriate.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
