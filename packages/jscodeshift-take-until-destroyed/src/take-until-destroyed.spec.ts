import { applyTransform } from 'jscodeshift/src/testUtils';
import { describe, expect, it } from 'vitest';
import * as transform from './take-until-destroyed';

const t = (source: string) => applyTransform(transform, {}, { source }, {});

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

  it('should import takeUntilDestroyed when OnDestroy is the only Angular import', () => {
    expect(
      t(`
import { OnDestroy } from '@angular/core';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class A implements OnDestroy {
  destroy$ = new Subject<void>();

  load() {
    this.x$.pipe(takeUntil(this.destroy$)).subscribe();
  }

  ngOnDestroy() {
    this.destroy$.next();
  }
}
      `),
    ).toMatchInlineSnapshot(`
      "import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
      import { DestroyRef, inject } from "@angular/core";

      export class A {
        private readonly destroyRef = inject(DestroyRef);

        load() {
          this.x$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
        }
      }"
    `);
  });

  it('should remove takeUntil when it is imported from rxjs', () => {
    expect(
      t(`
import { Component, OnDestroy } from '@angular/core';
import { Subject, takeUntil, tap } from 'rxjs';

export class A implements OnDestroy {
  destroy$ = new Subject<void>();
  a$ = this.x$.pipe(takeUntil(this.destroy$));

  ngOnDestroy() {
    this.destroy$.next();
  }
}
      `),
    ).toMatchInlineSnapshot(`
      "import { Component } from '@angular/core';
      import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
      import { tap } from 'rxjs';

      export class A {
        a$ = this.x$.pipe(takeUntilDestroyed());
      }"
    `);
  });

  it('should keep imports that another class still uses', () => {
    expect(
      t(`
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
      `),
    ).toMatchInlineSnapshot(`
      "import { Component, OnDestroy } from '@angular/core';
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

  it('should not touch a same-named property in another class', () => {
    expect(
      t(`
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
      `),
    ).toMatchInlineSnapshot(`
      "export class A {
        a$ = this.x$.pipe(takeUntilDestroyed());
      }

      export class B implements OnDestroy {
        destroy$ = new Subject<void>();
        destroyed$ = this.destroy$.asObservable();

        ngOnDestroy() {
          this.destroy$.next();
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

  it('should pass destroyRef in callbacks inside the constructor', () => {
    expect(
      t(`
import { Component, OnDestroy } from '@angular/core';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class A implements OnDestroy {
  destroy$ = new Subject<void>();

  constructor() {
    this.id$.pipe(takeUntil(this.destroy$)).subscribe(() => {
      this.x$.pipe(takeUntil(this.destroy$)).subscribe();
    });
  }

  ngOnDestroy() {
    this.destroy$.next();
  }
}
      `),
    ).toMatchInlineSnapshot(`
      "import { Component, DestroyRef, inject } from '@angular/core';
      import { takeUntilDestroyed } from "@angular/core/rxjs-interop";

      export class A {
        private readonly destroyRef = inject(DestroyRef);

        constructor() {
          this.id$.pipe(takeUntilDestroyed()).subscribe(() => {
            this.x$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
          });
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

  it('should keep a constructor that has parameters', () => {
    expect(
      t(`
export class A implements OnDestroy {
  destroy$: Subject<void>;
  a$ = this.x$.pipe(takeUntil(this.destroy$));

  constructor(private http: HttpClient) {
    this.destroy$ = new Subject<void>();
  }

  ngOnDestroy() {
    this.destroy$.next();
  }
}
      `),
    ).toMatchInlineSnapshot(`
      "export class A {
        a$ = this.x$.pipe(takeUntilDestroyed());

        constructor(private http: HttpClient) {}
      }"
    `);
  });

  it('should keep the other interfaces when removing OnDestroy', () => {
    expect(
      t(`
export class A implements OnDestroy, ui.Widget {
  destroy$ = new Subject<void>();
  a$ = this.x$.pipe(takeUntil(this.destroy$));

  ngOnDestroy() {
    this.destroy$.next();
  }
}
      `),
    ).toMatchInlineSnapshot(`
      "export class A implements ui.Widget {
        a$ = this.x$.pipe(takeUntilDestroyed());
      }"
    `);
  });

  it('should only replace takeUntil when the property is not an existing stream', () => {
    expect(
      t(`
import { Component, OnDestroy } from '@angular/core';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class A implements OnDestroy {
  closed$ = this.store.select(isClosed);
  logout$ = this.auth.logout$;
  shared$ = shared$ as Observable<void>;
  destroy$ = new Subject<void>();

  load() {
    this.a$.pipe(takeUntil(this.closed$), takeUntil(this.destroy$)).subscribe();
    this.b$.pipe(takeUntil(this.logout$)).subscribe();
    this.c$.pipe(takeUntil(this.shared$)).subscribe();
  }

  ngOnDestroy() {
    this.destroy$.next();
  }
}
      `),
    ).toMatchInlineSnapshot(`
      "import { Component, DestroyRef, inject } from '@angular/core';
      import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
      import { takeUntil } from 'rxjs/operators';

      export class A {
        private readonly destroyRef = inject(DestroyRef);
        closed$ = this.store.select(isClosed);
        logout$ = this.auth.logout$;
        shared$ = shared$ as Observable<void>;

        load() {
          this.a$.pipe(takeUntil(this.closed$), takeUntilDestroyed(this.destroyRef)).subscribe();
          this.b$.pipe(takeUntil(this.logout$)).subscribe();
          this.c$.pipe(takeUntil(this.shared$)).subscribe();
        }
      }"
    `);
  });

  it('should replace a subject that is not created right away', () => {
    expect(
      t(`
import { Component, OnDestroy } from '@angular/core';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

export class A implements OnDestroy {
  destroy1$: Subject<void> | undefined = undefined;
  destroy2$ = new Subject() as Subject<void>;
  destroy3$ = null;
  a$ = this.x$.pipe(takeUntil(this.destroy1$));
  b$ = this.x$.pipe(takeUntil(this.destroy2$));
  c$ = this.x$.pipe(takeUntil(this.destroy3$));

  ngOnDestroy() {
    this.destroy1$.next();
    this.destroy2$.next();
    this.destroy3$.next();
  }
}
      `),
    ).toMatchInlineSnapshot(`
      "import { Component } from '@angular/core';
      import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
      import { Subject } from 'rxjs';

      export class A {
        a$ = this.x$.pipe(takeUntilDestroyed());
        b$ = this.x$.pipe(takeUntilDestroyed());
        c$ = this.x$.pipe(takeUntilDestroyed());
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
});
