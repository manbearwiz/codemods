import type {
  API,
  ASTNode,
  ASTPath,
  CallExpression,
  ClassDeclaration,
  FileInfo,
  TSExpressionWithTypeArguments,
} from 'jscodeshift';

export default function transform(file: FileInfo, api: API) {
  const j = api.jscodeshift;
  const root = j(file.source);

  /** Returns `name` when the node is `takeUntil(this.name)`. */
  function getNotifierName(node: ASTNode) {
    if (
      j.CallExpression.check(node) &&
      j.Identifier.check(node.callee) &&
      node.callee.name === 'takeUntil' &&
      node.arguments.length === 1
    ) {
      const [arg] = node.arguments;
      if (
        j.MemberExpression.check(arg) &&
        j.ThisExpression.check(arg.object) &&
        j.Identifier.check(arg.property)
      ) {
        return arg.property.name;
      }
    }
    return null;
  }

  /** Finds each `takeUntil(this.name)` passed directly to a `pipe` call. */
  function findTakeUntils(classPath: ASTPath<ClassDeclaration>) {
    return j(classPath)
      .find(j.CallExpression)
      .filter(
        (path) =>
          getNotifierName(path.node) !== null &&
          j.match(path.parent, {
            // @ts-expect-error: the filter type does not allow partial nodes
            callee: { property: { name: 'pipe' } },
          }),
      );
  }

  /** Finds the `this.name.next()` style statements in `ngOnDestroy`. */
  function findCleanups(classPath: ASTPath<ClassDeclaration>, name: string) {
    return j(classPath)
      .find(j.ClassMethod, { key: { name: 'ngOnDestroy' } })
      .find(j.ExpressionStatement, {
        expression: {
          callee: {
            object: { object: { type: 'ThisExpression' }, property: { name } },
          },
        },
      })
      .filter((path) => j.ClassMethod.check(path.parent.parent.node));
  }

  /** Finds the `this.name = new Subject()` statements in the constructor. */
  function findAssignments(classPath: ASTPath<ClassDeclaration>, name: string) {
    return j(classPath)
      .find(j.ClassMethod, { key: { name: 'constructor' } })
      .find(j.ExpressionStatement, {
        expression: {
          type: 'AssignmentExpression',
          left: { object: { type: 'ThisExpression' }, property: { name } },
          right: { type: 'NewExpression' },
        },
      });
  }

  /**
   * A notifier can only be replaced when it signals destruction and nothing
   * else. Every use has to be one that this transform rewrites or removes.
   */
  function isDestroyNotifier(
    classPath: ASTPath<ClassDeclaration>,
    name: string,
  ) {
    const uses = j(classPath).find(j.MemberExpression, {
      object: { type: 'ThisExpression' },
      property: { name },
    }).length;
    const takeUntils = findTakeUntils(classPath).filter(
      (path) => getNotifierName(path.node) === name,
    ).length;
    const cleanups = findCleanups(classPath, name).length;
    const assignments = findAssignments(classPath, name).length;

    return cleanups > 0 && uses === takeUntils + cleanups + assignments;
  }

  /**
   * `takeUntilDestroyed()` can only find the `DestroyRef` by itself while the
   * class is being constructed, which excludes callbacks that run later.
   */
  function isInInjectionContext(path: ASTPath): boolean {
    const { parent } = path;
    if (j.ClassMethod.check(parent.node)) {
      return j.match(parent, {
        // @ts-expect-error: the filter type does not allow partial nodes
        key: { name: 'constructor' },
      });
    }
    return (
      j.ClassProperty.check(parent.node) ||
      (!j.Function.check(parent.node) && isInInjectionContext(parent))
    );
  }

  function addImport(importPath: string, importSpecifier: string) {
    const importDeclaration = root.find(j.ImportDeclaration, {
      source: { value: importPath },
    });

    if (!importDeclaration.length) {
      const angularImports = root.find(j.ImportDeclaration, {
        source: { value: '@angular/core' },
      });
      const imports = angularImports.length
        ? angularImports
        : root.find(j.ImportDeclaration).at(0);

      imports
        .at(-1)
        .insertAfter(
          j.importDeclaration(
            [j.importSpecifier(j.identifier(importSpecifier))],
            j.literal(importPath),
          ),
        );
    } else {
      importDeclaration.forEach((path) => {
        if (
          !path.node.specifiers?.some(
            (spec) =>
              j.ImportSpecifier.check(spec) &&
              j.Identifier.check(spec.imported) &&
              spec.imported.name === importSpecifier,
          )
        ) {
          path.node.specifiers?.push(
            j.importSpecifier(j.identifier(importSpecifier)),
          );
          // biome-ignore lint/suspicious/noExplicitAny: these are all ImportSpecifier nodes
          path.node.specifiers?.sort((a: any, b: any) =>
            Intl.Collator().compare(a.imported.name, b.imported.name),
          );
        }
      });
    }
  }

  /** Removes an import unless something in the file still refers to it. */
  function removeUnusedImport(importPath: string, importSpecifier: string) {
    root
      .find(j.ImportDeclaration, { source: { value: importPath } })
      .forEach((declaration) => {
        const unused = j(declaration)
          .find(j.ImportSpecifier, { imported: { name: importSpecifier } })
          .filter(
            ({ node }) =>
              !root
                .find(j.Identifier, { name: `${node.local?.name}` })
                .some((path) => !j.ImportSpecifier.check(path.parent.node)),
          );

        if (unused.length) {
          unused.forEach((specifier) => {
            specifier.prune();
          });

          if (!declaration.node.specifiers?.length) {
            declaration.prune();
          }
        }
      });
  }

  root
    .find(j.ClassDeclaration, {
      superClass: null,
      implements: (impls) =>
        !!(impls as TSExpressionWithTypeArguments[] | undefined)?.some(
          ({ expression }) =>
            j.Identifier.check(expression) && expression.name === 'OnDestroy',
        ),
    })
    .forEach((classPath) => {
      const takeUntils = findTakeUntils(classPath);
      const notifiers = new Set(
        takeUntils
          .nodes()
          .map((node) => `${getNotifierName(node)}`)
          .filter((name) => isDestroyNotifier(classPath, name)),
      );

      if (!notifiers.size) {
        return;
      }

      let needsDestroyRef = false;
      takeUntils
        .filter(({ node }) => notifiers.has(`${getNotifierName(node)}`))
        .forEach((path: ASTPath<CallExpression>) => {
          path.node.callee = j.identifier('takeUntilDestroyed');
          if (isInInjectionContext(path)) {
            path.node.arguments = [];
          } else {
            path.node.arguments = [
              j.memberExpression(
                j.thisExpression(),
                j.identifier('destroyRef'),
              ),
            ];
            needsDestroyRef = true;
          }
        });

      notifiers.forEach((name) => {
        findAssignments(classPath, name).remove();
        findCleanups(classPath, name).remove();
        j(classPath).find(j.ClassProperty, { key: { name } }).remove();
      });

      j(classPath)
        .find(j.ClassMethod, { key: { name: 'constructor' } })
        .filter(({ node }) => !node.params.length && !node.body.body.length)
        .remove();

      const emptyOnDestroy = j(classPath)
        .find(j.ClassMethod, { key: { name: 'ngOnDestroy' } })
        .filter(({ node }) => !node.body.body.length);

      if (emptyOnDestroy.length) {
        emptyOnDestroy.remove();
        classPath.node.implements = (
          classPath.node.implements as TSExpressionWithTypeArguments[]
        ).filter(
          ({ expression }) =>
            !(
              j.Identifier.check(expression) && expression.name === 'OnDestroy'
            ),
        );
      }

      if (needsDestroyRef) {
        const hasDestroyRef = j(classPath).find(j.ClassProperty, {
          key: { name: 'destroyRef' },
        }).length;

        if (!hasDestroyRef) {
          const destroyRefProperty = j.classProperty.from({
            access: 'private',
            key: j.identifier('destroyRef'),
            value: j.callExpression(j.identifier('inject'), [
              j.identifier('DestroyRef'),
            ]),
          });
          // biome-ignore lint/suspicious/noExplicitAny: types just seem to be wrong here
          (destroyRefProperty as any).readonly = true;
          classPath.node.body.body.unshift(destroyRefProperty);
          addImport('@angular/core', 'DestroyRef');
          addImport('@angular/core', 'inject');
        }
      }

      // Add imports first, so there is still an import to place them after.
      addImport('@angular/core/rxjs-interop', 'takeUntilDestroyed');
      removeUnusedImport('@angular/core', 'OnDestroy');
      removeUnusedImport('rxjs', 'Subject');
      removeUnusedImport('rxjs', 'takeUntil');
      removeUnusedImport('rxjs/operators', 'takeUntil');
    });

  return root.toSource();
}

export const parser = 'ts';
