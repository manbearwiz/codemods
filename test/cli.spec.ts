import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';

const packages = [
  {
    name: 'jscodeshift-ts-satisfies',
    args: ['--types=Meta', '--types=Story'],
    input: 'const a: Meta = {};\nconst b: Other = {};\n',
    output: 'const a = {} satisfies Meta;\nconst b: Other = {};\n',
  },
  {
    name: 'jscodeshift-rxjs-first-value-from',
    args: [],
    input: 'const a = a$.toPromise();\n',
    output:
      'import { lastValueFrom } from "rxjs";\nconst a = lastValueFrom(a$);\n',
  },
  {
    name: 'jscodeshift-take-until-destroyed',
    args: [],
    input:
      'class A implements OnDestroy {\n  a$ = b$.pipe(takeUntil(this.c$));\n}\n',
    output:
      'class A implements OnDestroy {\n  a$ = b$.pipe(takeUntilDestroyed());\n}\n',
  },
];

describe('command line', () => {
  it.concurrent.each(packages)(
    '$name transforms the files it is given',
    async ({ name, args, input, output }) => {
      const root = resolve('packages', name);
      const { bin } = JSON.parse(
        await readFile(join(root, 'package.json'), 'utf8'),
      );
      const cwd = await mkdtemp(join(tmpdir(), 'codemods-'));

      try {
        await writeFile(join(cwd, 'a.ts'), input);
        await promisify(execFile)(
          process.execPath,
          [join(root, bin), 'a.ts', ...args],
          { cwd },
        );

        const result = await readFile(join(cwd, 'a.ts'), 'utf8');
        expect(result.replaceAll('\r\n', '\n')).toBe(output);
      } finally {
        await rm(cwd, { recursive: true });
      }
    },
    30_000,
  );
});
