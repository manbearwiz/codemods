# jscodeshift-ts-satisfies

[![npm](https://img.shields.io/npm/v/jscodeshift-ts-satisfies?style=flat-square)](https://www.npmjs.com/package/jscodeshift-ts-satisfies?activeTab=versions)
[![NPM](https://img.shields.io/npm/l/jscodeshift-ts-satisfies?style=flat-square)](https://github.com/manbearwiz/codemods/blob/main/LICENSE)
[![npm](https://img.shields.io/npm/dt/jscodeshift-ts-satisfies?style=flat-square)](https://www.npmjs.com/package/jscodeshift-ts-satisfies)
[![GitHub issues](https://img.shields.io/github/issues/manbearwiz/codemods?style=flat-square)](https://github.com/manbearwiz/codemods/issues)
[![semantic-release: angular](https://img.shields.io/badge/semantic--release-angular-e10079?logo=semantic-release&style=flat-square)](https://github.com/semantic-release/semantic-release)

**jscodeshift-ts-satisfies** is a codemod for [jscodeshift](https://github.com/facebook/jscodeshift) that transforms type annotations to use the `satisfies` keyword available in TypeScript 4.9 and later.

## Usage

Run the codemod on the files or folders you want to change:

```sh
npx jscodeshift-ts-satisfies stories
```

Add `--dry --print` to preview the changes without saving them. Any other [jscodeshift option](https://github.com/facebook/jscodeshift#usage-cli) works too.

To run it with `jscodeshift` yourself, install the package and pass the path to the transform:

```sh
npm install --save-dev jscodeshift-ts-satisfies
npx jscodeshift -t node_modules/jscodeshift-ts-satisfies/src/ts-satisfies.ts stories
```

### Options

#### `--types`

You have the option to specify the types that should undergo transformation using the `--types` flag. Here's an example:

```sh
npx jscodeshift-ts-satisfies stories --types=Meta --types=StoryObj --types=Story
```
