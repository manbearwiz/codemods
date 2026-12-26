import { applyTransform } from 'jscodeshift/src/testUtils';
import { describe, expect, it } from 'vitest';
import * as transform from './first-value-from';

const t = (source: string) => applyTransform(transform, {}, { source }, {});

describe('first-value-from transformation', () => {
  it('transforms simple toPromise() with take(1)', () => {
    expect(
      t(`
import { take } from "rxjs/operators";

const user = getUser().pipe(take(1)).toPromise();
      `),
    ).toMatchInlineSnapshot(`
      "import { firstValueFrom } from "rxjs";

      const user = firstValueFrom(getUser());"
    `);
  });

  it('transforms simple toPromise() with first()', () => {
    expect(
      t(`
import { first } from "rxjs/operators";

const user = getUser().pipe(first()).toPromise();
      `),
    ).toMatchInlineSnapshot(`
      "import { firstValueFrom } from "rxjs";

      const user = firstValueFrom(getUser());"
    `);
  });

  it('transforms toPromise() without take(1) or first() to lastValueFrom()', () => {
    expect(
      t(`
const user = getUser().toPromise();
const org = org$.toPromise();
      `),
    ).toMatchInlineSnapshot(`
      "import { lastValueFrom } from "rxjs";
      const user = lastValueFrom(getUser());
      const org = lastValueFrom(org$);"
    `);
  });

  it('retains other pipe arguments when transforming', () => {
    expect(
      t(`
import { take, map } from "rxjs/operators";

const name = getUser().pipe(map(user => user.name), take(1)).toPromise();
      `),
    ).toMatchInlineSnapshot(`
      "import { firstValueFrom } from "rxjs";
      import { map } from "rxjs/operators";

      const name = firstValueFrom(getUser().pipe(map(user => user.name)));"
    `);
  });

  it('does not remove imports if used elsewhere', () => {
    expect(
      t(`
import { take, tap, map } from "rxjs/operators";

const name = getUser().pipe(map(user => user.name), take(1)).toPromise();
const user$ = getUser().pipe(tap(console.log), take(1));
      `),
    ).toMatchInlineSnapshot(`
      "import { firstValueFrom } from "rxjs";
      import { take, tap, map } from "rxjs/operators";

      const name = firstValueFrom(getUser().pipe(map(user => user.name)));
      const user$ = getUser().pipe(tap(console.log), take(1));"
    `);
  });

  it('transforms toPromise() with take(!=1) to lastValueFrom()', () => {
    expect(
      t(`
import { take } from "rxjs/operators";

const user = getUser().pipe(take(2)).toPromise();
      `),
    ).toMatchInlineSnapshot(`
      "import { lastValueFrom } from "rxjs";
      import { take } from "rxjs/operators";

      const user = lastValueFrom(getUser().pipe(take(2)));"
    `);
  });

  it('handles multiple promises in Promise.all', () => {
    expect(
      t(`
import { take } from "rxjs/operators";

async function initialize() {
  const [user, org] = await Promise.all([
    getUser().pipe(take(1)).toPromise(),
    getOrg().pipe(filterNull(), take(1)).toPromise(),
  ]);
  return user;
}
      `),
    ).toMatchInlineSnapshot(`
      "import { firstValueFrom } from "rxjs";

      async function initialize() {
        const [user, org] = await Promise.all([
          firstValueFrom(getUser()),
          firstValueFrom(getOrg().pipe(filterNull())),
        ]);
        return user;
      }"
    `);
  });

  it('transforms toPromise() with take(1) in an async function', () => {
    expect(
      t(`
import { take } from "rxjs/operators";

transform = async (path: string): Promise<string> =>
  this.service
    .transform(path)
    .pipe(take(1))
    .toPromise();
      `),
    ).toMatchInlineSnapshot(`
      "import { firstValueFrom } from "rxjs";

      transform = async (path: string): Promise<string> =>
        firstValueFrom(this.service
          .transform(path));"
    `);
  });

  it('does not transform if toPromise() is not called', () => {
    expect(
      t(`
import { of } from 'rxjs';

const source = of(10, 20, 30);
source.subscribe(console.log);
`),
    ).toMatchInlineSnapshot(`
      "import { of } from 'rxjs';

      const source = of(10, 20, 30);
      source.subscribe(console.log);"
    `);
  });

  it('uses lastValueFrom if take(1) is not in the pipe', () => {
    expect(
      t(`
import { map } from "rxjs/operators";

const name = getUser().pipe(map(user => user.name)).toPromise();
      `),
    ).toMatchInlineSnapshot(`
      "import { lastValueFrom } from "rxjs";
      import { map } from "rxjs/operators";

      const name = lastValueFrom(getUser().pipe(map(user => user.name)));"
    `);
  });

  it('adds firstValueFrom to existing rxjs imports', () => {
    expect(
      t(`
import { Observable } from "rxjs";
import { take } from "rxjs/operators";

const user = getUser().pipe(take(1)).toPromise();
      `),
    ).toMatchInlineSnapshot(`
      "import { Observable, firstValueFrom } from "rxjs";

      const user = firstValueFrom(getUser());"
    `);
  });

  it('does not add functions to a type-only import', () => {
    expect(
      t(`
import type { Observable } from "rxjs";

const load = (o: Observable<number>) => o.toPromise();
const user = user$.toPromise<User>();
      `),
    ).toMatchInlineSnapshot(`
      "import { lastValueFrom } from "rxjs";
      import type { Observable } from "rxjs";

      const load = (o: Observable<number>) => lastValueFrom(o);
      const user = lastValueFrom(user$ as Observable<User>);"
    `);
  });

  it('does not add functions to a namespace import', () => {
    expect(
      t(`
import * as rxjs from "rxjs";

const x = rxjs.of(1).toPromise();
      `),
    ).toMatchInlineSnapshot(`
      "import { lastValueFrom } from "rxjs";
      import * as rxjs from "rxjs";

      const x = lastValueFrom(rxjs.of(1));"
    `);
  });

  it('keeps a namespace import of the operators', () => {
    expect(
      t(`
import * as ops from "rxjs/operators";

const x = user$.pipe(ops.map(f)).toPromise();
      `),
    ).toMatchInlineSnapshot(`
      "import { lastValueFrom } from "rxjs";
      import * as ops from "rxjs/operators";

      const x = lastValueFrom(user$.pipe(ops.map(f)));"
    `);
  });

  it('removes an unused operator imported from rxjs', () => {
    expect(
      t(`
import { map, take } from "rxjs";

const x = user$.pipe(map(f), take(1)).toPromise();
      `),
    ).toMatchInlineSnapshot(`
      "import { map, firstValueFrom } from "rxjs";

      const x = firstValueFrom(user$.pipe(map(f)));"
    `);
  });

  it('adds imports in the correct order', () => {
    expect(
      t(`
import { foo } from "bar";
import { take, map } from "rxjs/operators";

const name = getUser().pipe(take(1), map(user => user.name)).toPromise();
      `),
    ).toMatchInlineSnapshot(`
      "import { foo } from "bar";
      import { firstValueFrom } from "rxjs";
      import { map } from "rxjs/operators";

      const name = firstValueFrom(getUser().pipe(map(user => user.name)));"
    `);
  });

  it('handles chained methods without arguments', () => {
    expect(
      t(`
const results = await this.service.open().after().toPromise<Foo | null>();
      `),
    ).toMatchInlineSnapshot(`
      "import { Observable, lastValueFrom } from "rxjs";
      const results = await lastValueFrom(this.service.open().after() as Observable<Foo | null>);"
    `);
  });

  it('handles chained methods with arguments', () => {
    expect(
      t(`
import { getArgs } from "./args";

const results = await this.service.open(getArgs()).after(take(1), first()).toPromise<Foo | null>();
      `),
    ).toMatchInlineSnapshot(`
      "import { Observable, lastValueFrom } from "rxjs";
      import { getArgs } from "./args";

      const results = await lastValueFrom(
        this.service.open(getArgs()).after(take(1), first()) as Observable<Foo | null>
      );"
    `);
  });

  it('handles type arguments passed to toPromise()', () => {
    expect(
      t(`
import { take } from "rxjs/operators";

const user = getUser().pipe(take(1)).toPromise<User>();
      `),
    ).toMatchInlineSnapshot(`
      "import { Observable, firstValueFrom } from "rxjs";

      const user = firstValueFrom(getUser() as Observable<User>);"
    `);
  });

  it('handles type arguments with multiple pipe operators and string literal types', () => {
    expect(
      t(`
import { map, first } from "rxjs/operators";

const name = getUser().pipe(map(user => user.name), first()).toPromise<"foo" | "bar">();
      `),
    ).toMatchInlineSnapshot(`
      "import { Observable, firstValueFrom } from "rxjs";
      import { map } from "rxjs/operators";

      const name = firstValueFrom(getUser().pipe(map(user => user.name)) as Observable<"foo" | "bar">);"
    `);
  });

  it('handles subscriptions with first() and map() operators', () => {
    expect(
      t(`
import { map, first } from "rxjs/operators";

getUser().pipe(map(user => user.name), first()).subscribe(name => console.log(name));
      `),
    ).toMatchInlineSnapshot(`
      "import { firstValueFrom } from "rxjs";
      import { map } from "rxjs/operators";

      firstValueFrom(getUser().pipe(map(user => user.name))).then(name => console.log(name));"
    `);
  });

  it('handles subscriptions with take(1) and map() operators', () => {
    expect(
      t(`
import { map, take } from "rxjs/operators";

getUser().pipe(map(user => user.name), take(1)).subscribe((name) => { console.log(name); });
      `),
    ).toMatchInlineSnapshot(`
      "import { firstValueFrom } from "rxjs";
      import { map } from "rxjs/operators";

      firstValueFrom(getUser().pipe(map(user => user.name))).then((name) => { console.log(name); });"
    `);
  });

  it('does no remove subscriptions if they do not have take(1) or first()', () => {
    expect(
      t(`
import { map, take } from "rxjs/operators";

getUser().pipe(map(user => user.name)).subscribe((name) => { console.log(name); });
      `),
    ).toMatchInlineSnapshot(`
      "import { map } from "rxjs/operators";

      getUser().pipe(map(user => user.name)).subscribe((name) => { console.log(name); });"
    `);
  });

  it('handles subscriptions with take(1) and an arrow function', () => {
    expect(
      t(`
import { take } from "rxjs/operators";

store.name$.pipe(take(1)).subscribe((x) => {
  expect(x).toEqual("myname");
});
      `),
    ).toMatchInlineSnapshot(`
      "import { firstValueFrom } from "rxjs";

      firstValueFrom(store.name$).then((x) => {
        expect(x).toEqual("myname");
      });"
    `);
  });

  it('handles subscriptions with take(1) and an arrow function', () => {
    expect(
      t(`
import { take } from "rxjs/operators";

store.name$.pipe(take(1)).subscribe(function (x) {
  expect(x).toEqual("foo");
});
      `),
    ).toMatchInlineSnapshot(`
      "import { firstValueFrom } from "rxjs";

      firstValueFrom(store.name$).then(function (x) {
        expect(x).toEqual("foo");
      });"
    `);
  });
});
