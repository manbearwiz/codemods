import { applyTransform } from 'jscodeshift/src/testUtils';
import { describe, expect, it, vi } from 'vitest';
import * as transform from './take-until-destroyed';

const t = (source: string) => applyTransform(transform, {}, { source }, {});

const expectTransform = vi.defineHelper((input: string, expected: string) => {
  // recast prints the line endings of the current OS
  expect(t(input).replaceAll('\r\n', '\n')).toBe(expected.trim());
});
const expectUnchanged = vi.defineHelper((input: string) => {
  expectTransform(input, input);
});

describe('take-until-destroyed transformation', () => {
  it('should transform takeUntil(this.destroy$) to takeUntilDestroyed(this.destroyRef)', () => {
    expect(
      t(`
import { Component, OnDestroy, OnInit } from '@angular/core';
import { takeUntil, tap } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class MyComponent implements OnInit, OnDestroy {
  destroy$ = new Subject<void>();

  ngOnInit(): void {
   this.obs$.pipe(takeUntil(this.destroy$)).subscribe((x) => console.log(x));
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
      `),
    ).toMatchInlineSnapshot(`
      "import { Component, DestroyRef, inject, OnInit } from '@angular/core';
      import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
      import { tap } from 'rxjs/operators';

      export class MyComponent implements OnInit {
        private readonly destroyRef = inject(DestroyRef);

        ngOnInit(): void {
         this.obs$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((x) => console.log(x));
        }
      }"
    `);
  });

  it('should handle multiple destroy properties with different names', () => {
    expect(
      t(`
import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { takeUntil, tap } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class MyComponent implements OnInit, OnDestroy {
  destroy1$ = new Subject<void>();
  public someOtherDestroy$ = new Subject<boolean>();
  private val$ = inject(ValService).obs$.pipe(takeUntil(this.destroy1$));

  ngOnInit(): void {
   this.obs2$.pipe(takeUntil(this.someOtherDestroy$)).subscribe((x) => console.log(x));
  }

  ngOnDestroy(): void {
    this.destroy1$.next();
    this.destroy1$.complete();
    this.someOtherDestroy$.next();
    this.someOtherDestroy$.complete();
  }
}
      `),
    ).toMatchInlineSnapshot(`
      "import { Component, DestroyRef, inject, OnInit } from '@angular/core';
      import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
      import { tap } from 'rxjs/operators';

      export class MyComponent implements OnInit {
        private readonly destroyRef = inject(DestroyRef);
        private val$ = inject(ValService).obs$.pipe(takeUntilDestroyed());

        ngOnInit(): void {
         this.obs2$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((x) => console.log(x));
        }
      }"
    `);
  });

  it('should not add a destroyRef property if takeUntilDestroyed is only used in the constructor and property initializer', () => {
    expect(
      t(`
import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { takeUntil, tap } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class MyComponent implements OnDestroy {
  private _X$ = new Subject<boolean>();
  private val$ = inject(ValService).obs$.pipe(takeUntil(this._X$));

  constructor() {
    obs$.pipe(takeUntil(this._X$)).subscribe((x) => console.log(x));
  }

  ngOnDestroy(): void {
    this._X$.next();
    this._X$.complete();
  }
}
      `),
    ).toMatchInlineSnapshot(`
      "import { Component, inject, OnInit } from '@angular/core';
      import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
      import { tap } from 'rxjs/operators';

      export class MyComponent {
        private val$ = inject(ValService).obs$.pipe(takeUntilDestroyed());

        constructor() {
          obs$.pipe(takeUntilDestroyed()).subscribe((x) => console.log(x));
        }
      }"
    `);
  });

  it('should handle multiple classes in the same file', () => {
    expect(
      t(`
import { Component, OnDestroy, OnInit } from '@angular/core';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class MyComponent implements OnInit, OnDestroy {
  destroy$ = new Subject<void>();

  ngOnInit(): void {
   this.obs$.pipe(takeUntil(this.destroy$)).subscribe((x) => console.log(x));
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}

export class MyOtherComponent implements OnInit, OnDestroy {
  destroy$ = new Subject<void>();

  ngOnInit(): void {
   this.obs$.pipe(takeUntil(this.destroy$)).subscribe((x) => console.log(x));
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
      `),
    ).toMatchInlineSnapshot(`
      "import { Component, DestroyRef, inject, OnInit } from '@angular/core';
      import { takeUntilDestroyed } from "@angular/core/rxjs-interop";

      export class MyComponent implements OnInit {
        private readonly destroyRef = inject(DestroyRef);

        ngOnInit(): void {
         this.obs$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((x) => console.log(x));
        }
      }

      export class MyOtherComponent implements OnInit {
        private readonly destroyRef = inject(DestroyRef);

        ngOnInit(): void {
         this.obs$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((x) => console.log(x));
        }
      }"
    `);
  });

  it('should handle multiple takeUntil calls in the multiple methods', () => {
    expect(
      t(`
import { Component, OnDestroy, OnInit } from '@angular/core';
import { takeUntil, tap } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class MyComponent implements OnDestroy {
  destroy$ = new Subject<void>();

  method1(): void {
   this.obs$.pipe(takeUntil(this.destroy$)).subscribe((x) => console.log(x));
  }

  method2(): void {
   this.obs$.pipe(takeUntil(this.destroy$)).subscribe((x) => console.log(x));
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
      }`),
    ).toMatchInlineSnapshot(`
      "import { Component, DestroyRef, inject, OnInit } from '@angular/core';
      import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
      import { tap } from 'rxjs/operators';

      export class MyComponent {
       private readonly destroyRef = inject(DestroyRef);

       method1(): void {
        this.obs$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((x) => console.log(x));
       }

       method2(): void {
        this.obs$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((x) => console.log(x));
       }
      }"
    `);
  });

  it('should not remove ngOnDestroy method if it is not empty', () => {
    expect(
      t(`
import { Component, OnDestroy, OnInit } from '@angular/core';
import { takeUntil, tap } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class MyComponent implements OnInit, OnDestroy {
  destroy$ = new Subject<void>();

  ngOnInit(): void {
   this.obs$.pipe(takeUntil(this.destroy$)).subscribe((x) => console.log(x));
  }

  ngOnDestroy(): void {
    console.log('destroying');
    this.destroy$.next();
    this.destroy$.complete();
  }
}
      `),
    ).toMatchInlineSnapshot(`
      "import { Component, DestroyRef, inject, OnDestroy, OnInit } from '@angular/core';
      import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
      import { tap } from 'rxjs/operators';

      export class MyComponent implements OnInit, OnDestroy {
        private readonly destroyRef = inject(DestroyRef);

        ngOnInit(): void {
         this.obs$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((x) => console.log(x));
        }

        ngOnDestroy(): void {
          console.log('destroying');
        }
      }"
    `);
  });

  it('should handle a mix of takeUntil and takeUntilDestroyed calls', () => {
    expect(
      t(`
import { Component, OnDestroy, OnInit } from '@angular/core';
import { takeUntil, tap } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class MyComponent implements OnInit, OnDestroy {
  destroy$ = new Subject<void>();
  someUnrelated$ = new Subject<void>();
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    this.someUnrelated$.subscribe(() => console.log('unrelated'));
    this.obs1$.pipe(takeUntil(this.destroy$)).subscribe((x) => console.log(x));
    this.obs2$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((x) => console.log(x));
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
      `),
    ).toMatchInlineSnapshot(`
      "import { Component, OnInit } from '@angular/core';
      import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
      import { tap } from 'rxjs/operators';
      import { Subject } from 'rxjs';

      export class MyComponent implements OnInit {
        someUnrelated$ = new Subject<void>();
        private readonly destroyRef = inject(DestroyRef);

        ngOnInit(): void {
          this.someUnrelated$.subscribe(() => console.log('unrelated'));
          this.obs1$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((x) => console.log(x));
          this.obs2$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((x) => console.log(x));
        }
      }"
    `);
  });

  it('should handle destroy property initialized in the constructor', () => {
    expect(
      t(`
import { Component, Input, OnDestroy, OnInit, forwardRef } from '@angular/core';
import { takeUntil } from 'rxjs/operators';
import { Subject, tap } from 'rxjs';

@Component()
export class MyComponent implements OnInit, OnDestroy {
  private readonly unsubscribe$: Subject<void>;

  constructor() {
    this.unsubscribe$ = new Subject<void>();
  }

  ngOnInit() {
    this.trigger$?.pipe(tap(x => console.log(x)), takeUntil(this.unsubscribe$)).subscribe(() => doSomething());
  }

  ngOnDestroy() {
    this.unsubscribe$.next();
    this.unsubscribe$.complete();
  }
}
`),
    ).toMatchInlineSnapshot(`
      "import { Component, DestroyRef, forwardRef, inject, Input, OnInit } from '@angular/core';
      import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
      import { tap } from 'rxjs';

      @Component()
      export class MyComponent implements OnInit {
        private readonly destroyRef = inject(DestroyRef);

        ngOnInit() {
          this.trigger$?.pipe(tap(x => console.log(x)), takeUntilDestroyed(this.destroyRef)).subscribe(() => doSomething());
        }
      }"
    `);
  });

  it('should not modify the class if it does not implement OnDestroy', () => {
    expect(
      t(`
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class MyService {
  private readonly cancelRequest$ = new Subject<void>();

  makeRequest() {
    this.http.get('/api').pipe(takeUntil(this.cancelRequest$)).subscribe(() => doSomething());
  }

  cancelRequest() {
    this.cancelRequest$.next();
  }
}
`),
    ).toMatchInlineSnapshot(`
      "import { takeUntil } from 'rxjs/operators';
      import { Subject } from 'rxjs';

      export class MyService {
        private readonly cancelRequest$ = new Subject<void>();

        makeRequest() {
          this.http.get('/api').pipe(takeUntil(this.cancelRequest$)).subscribe(() => doSomething());
        }

        cancelRequest() {
          this.cancelRequest$.next();
        }
      }"
    `);
  });

  it('should not modify classes that extend other classes', () => {
    expect(
      t(`
import { Component, OnDestroy, OnInit } from '@angular/core';
import { takeUntil, tap } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class MyComponent extends BaseComponent implements OnInit, OnDestroy {
  destroy$ = new Subject<void>();

  ngOnInit(): void {
   this.obs$.pipe(takeUntil(this.destroy$)).subscribe((x) => console.log(x));
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
      `),
    ).toMatchInlineSnapshot(`
      "import { Component, OnDestroy, OnInit } from '@angular/core';
import { takeUntil, tap } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class MyComponent extends BaseComponent implements OnInit, OnDestroy {
  destroy$ = new Subject<void>();

  ngOnInit(): void {
   this.obs$.pipe(takeUntil(this.destroy$)).subscribe((x) => console.log(x));
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}"
    `);
  });

  it('should not touch a same-named property in another class', () => {
    expectTransform(
      `
import { Component, OnDestroy } from '@angular/core';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class A implements OnDestroy {
  destroy$ = new Subject<void>();
  a$ = this.x$.pipe(takeUntil(this.destroy$));

  ngOnDestroy() {
    this.destroy$.next();
  }
}

export class B implements OnDestroy {
  destroy$ = new Subject<void>();
  destroyed$ = this.destroy$.asObservable();

  ngOnDestroy() {
    this.destroy$.next();
  }
}
`,
      `
import { Component, OnDestroy } from '@angular/core';
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { Subject } from 'rxjs';

export class A {
  a$ = this.x$.pipe(takeUntilDestroyed());
}

export class B implements OnDestroy {
  destroy$ = new Subject<void>();
  destroyed$ = this.destroy$.asObservable();

  ngOnDestroy() {
    this.destroy$.next();
  }
}
`,
    );
  });

  it('should keep imports that another class still uses', () => {
    expectTransform(
      `
import { Component, OnDestroy } from '@angular/core';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class A implements OnDestroy {
  destroy$ = new Subject<void>();
  a$ = this.x$.pipe(takeUntil(this.destroy$));

  ngOnDestroy() {
    this.destroy$.next();
  }
}

export class B extends Base implements OnDestroy {
  stop$ = new Subject<void>();
  b$ = this.x$.pipe(takeUntil(this.stop$));

  ngOnDestroy() {
    this.stop$.next();
  }
}
`,
      `
import { Component, OnDestroy } from '@angular/core';
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class A {
  a$ = this.x$.pipe(takeUntilDestroyed());
}

export class B extends Base implements OnDestroy {
  stop$ = new Subject<void>();
  b$ = this.x$.pipe(takeUntil(this.stop$));

  ngOnDestroy() {
    this.stop$.next();
  }
}
`,
    );
  });

  it('should import takeUntilDestroyed when OnDestroy was the only Angular import', () => {
    expectTransform(
      `
import { OnDestroy } from '@angular/core';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class A implements OnDestroy {
  destroy$ = new Subject<void>();
  a$ = this.x$.pipe(takeUntil(this.destroy$));

  ngOnDestroy() {
    this.destroy$.next();
  }
}
`,
      `
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";

export class A {
  a$ = this.x$.pipe(takeUntilDestroyed());
}
`,
    );
  });

  it('should import takeUntilDestroyed when nothing is imported from @angular/core', () => {
    expectTransform(
      `
import { OnDestroy } from './angular';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class A implements OnDestroy {
  destroy$ = new Subject<void>();
  a$ = this.x$.pipe(takeUntil(this.destroy$));

  ngOnDestroy() {
    this.destroy$.next();
  }
}
`,
      `
import { OnDestroy } from './angular';
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";

export class A {
  a$ = this.x$.pipe(takeUntilDestroyed());
}
`,
    );
  });

  it('should remove takeUntil when it is imported from rxjs', () => {
    expectTransform(
      `
import { Component, OnDestroy } from '@angular/core';
import { Subject, takeUntil, tap } from 'rxjs';

export class A implements OnDestroy {
  destroy$ = new Subject<void>();
  a$ = this.x$.pipe(takeUntil(this.destroy$));

  ngOnDestroy() {
    this.destroy$.next();
  }
}
`,
      `
import { Component } from '@angular/core';
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { tap } from 'rxjs';

export class A {
  a$ = this.x$.pipe(takeUntilDestroyed());
}
`,
    );
  });

  it('should not modify a notifier that is also triggered outside ngOnDestroy', () => {
    expectUnchanged(`
import { Component, OnDestroy } from '@angular/core';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class A implements OnDestroy {
  stop$ = new Subject<void>();

  load() {
    this.x$.pipe(takeUntil(this.stop$)).subscribe();
  }

  reset() {
    this.stop$.next();
  }

  ngOnDestroy() {
    this.stop$.next();
  }
}
`);
  });

  it('should not modify a notifier that is not triggered in ngOnDestroy', () => {
    expectUnchanged(`
import { Component, OnDestroy } from '@angular/core';
import { takeUntil } from 'rxjs/operators';

export class A implements OnDestroy {
  closed$ = this.store.select(isClosed);
  a$ = this.x$.pipe(takeUntil(this.closed$));

  ngOnDestroy() {
    this.store.reset();
  }
}
`);
  });

  it('should keep a constructor that has parameters', () => {
    expectTransform(
      `
import { Component, OnDestroy } from '@angular/core';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class A implements OnDestroy {
  destroy$: Subject<void>;

  constructor(private http: HttpClient) {
    this.destroy$ = new Subject<void>();
  }

  load() {
    this.http.get('/').pipe(takeUntil(this.destroy$)).subscribe();
  }

  ngOnDestroy() {
    this.destroy$.next();
  }
}
`,
      `
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";

export class A {
  private readonly destroyRef = inject(DestroyRef);

  constructor(private http: HttpClient) {}

  load() {
    this.http.get('/').pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }
}
`,
    );
  });

  it('should pass destroyRef in callbacks inside the constructor', () => {
    expectTransform(
      `
import { Component, OnDestroy } from '@angular/core';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class A implements OnDestroy {
  destroy$ = new Subject<void>();

  constructor() {
    this.id$.subscribe(() => {
      this.x$.pipe(takeUntil(this.destroy$)).subscribe();
    });
  }

  ngOnDestroy() {
    this.destroy$.next();
  }
}
`,
      `
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";

export class A {
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    this.id$.subscribe(() => {
      this.x$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    });
  }
}
`,
    );
  });

  it('should keep other interfaces when removing OnDestroy', () => {
    expectTransform(
      `
import { Component, OnDestroy } from '@angular/core';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class A implements OnDestroy, ui.Widget {
  destroy$ = new Subject<void>();
  a$ = this.x$.pipe(takeUntil(this.destroy$));

  ngOnDestroy() {
    this.destroy$.next();
  }
}
`,
      `
import { Component } from '@angular/core';
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";

export class A implements ui.Widget {
  a$ = this.x$.pipe(takeUntilDestroyed());
}
`,
    );
  });

  it('should not modify takeUntil when it is not passed a class property', () => {
    expectUnchanged(`
import { OnDestroy } from '@angular/core';
import { takeUntil } from 'rxjs/operators';

export class A implements OnDestroy {
  a$ = this.x$.pipe(takeUntil(stop$));

  ngOnDestroy() {
    stop$.next();
  }
}
`);
  });

  it('should not modify classes that only implement a qualified interface', () => {
    expectUnchanged(`
import { takeUntil } from 'rxjs/operators';

export class A implements ui.OnDestroy {
  a$ = this.x$.pipe(takeUntil(this.stop$));
}
`);
  });
});
