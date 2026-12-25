import type {
  API,
  ASTPath,
  CallExpression,
  FileInfo,
  MemberExpression,
  Options,
  TSHasOptionalTypeParameterInstantiation,
} from 'jscodeshift';

export default function transform(
  file: FileInfo,
  api: API,
  _options: Options,
): string | undefined {
  const j = api.jscodeshift;
  const root = j(file.source);
  const importsAdded = new Set<string>();

  /**
   * `then` takes up to two functions and returns a promise, so it cannot stand
   * in for an observer object, a `complete` callback or a used subscription.
   */
  const canUseThen = (path: ASTPath<CallExpression>) =>
    j.ExpressionStatement.check(path.parent.node) &&
    path.value.arguments.length <= 2 &&
    path.value.arguments.every(
      (arg) =>
        j.ArrowFunctionExpression.check(arg) || j.FunctionExpression.check(arg),
    );

  const replaceWithFirstValueFrom = (
    path: ASTPath<CallExpression>,
    method: 'toPromise' | 'subscribe',
  ) => {
    const replacedFn = path.value.callee as MemberExpression;
    const typeParams = (path.value as TSHasOptionalTypeParameterInstantiation)
      .typeParameters;
    const caller = replacedFn.object;
    const takeCall =
      j.CallExpression.check(caller) &&
      j.MemberExpression.check(caller.callee) &&
      j.Identifier.check(caller.callee.property) &&
      caller.callee.property.name === 'pipe' &&
      caller.arguments.find(
        (arg) =>
          j.CallExpression.check(arg) &&
          j.Identifier.check(arg.callee) &&
          ((arg.callee.name === 'take' &&
            j.NumericLiteral.check(arg.arguments[0]) &&
            arg.arguments[0].value === 1) ||
            arg.callee.name === 'first'),
      );

    if (method === 'subscribe' && !(takeCall && canUseThen(path))) {
      return;
    }

    let promiseFn = 'lastValueFrom';
    if (takeCall) {
      caller.arguments = caller.arguments.filter((arg) => arg !== takeCall);
      promiseFn = 'firstValueFrom';
    }

    const observableExpression =
      j.CallExpression.check(caller) &&
      j.MemberExpression.check(caller.callee) &&
      takeCall &&
      !caller.arguments.length
        ? caller.callee.object
        : caller;

    if (typeParams) {
      importsAdded.add('Observable');
    }
    importsAdded.add(promiseFn);

    if (method === 'toPromise') {
      j(path).replaceWith(
        j.callExpression(j.identifier(promiseFn), [
          typeParams
            ? j.tsAsExpression(
                observableExpression,
                j.tsTypeReference(j.identifier('Observable'), typeParams),
              )
            : observableExpression,
        ]),
      );
    } else {
      j(path).replaceWith(
        j.callExpression(
          j.memberExpression(
            j.callExpression(j.identifier(promiseFn), [observableExpression]),
            j.identifier('then'),
          ),
          path.value.arguments,
        ),
      );
    }
  };

  /** Removes an import unless something in the file still refers to it. */
  const removeUnusedImport = (source: string, name: string) => {
    root
      .find(j.ImportDeclaration, { source: { value: source } })
      .forEach((declaration) => {
        const unused = j(declaration)
          .find(j.ImportSpecifier, { imported: { name } })
          .filter(
            ({ node }) =>
              !root
                .find(j.Identifier, { name: `${node.local?.name}` })
                .some((path) => !j.ImportSpecifier.check(path.parent.node)),
          );

        if (unused.length) {
          unused.remove();

          if (!declaration.node.specifiers?.length) {
            j(declaration).remove();
          }
        }
      });
  };

  root
    .find(j.CallExpression, { callee: { property: { name: 'toPromise' } } })
    .forEach((path) => {
      replaceWithFirstValueFrom(path, 'toPromise');
    });

  root
    .find(j.CallExpression, { callee: { property: { name: 'subscribe' } } })
    .forEach((path) => {
      replaceWithFirstValueFrom(path, 'subscribe');
    });

  importsAdded.forEach((importName) => {
    const rxjsImports = root.find(j.ImportDeclaration, {
      source: { value: 'rxjs' },
    });
    const isImported = rxjsImports.find(j.ImportSpecifier, {
      imported: { name: importName },
    }).length;

    if (isImported) {
      return;
    }

    const specifier = j.importSpecifier(j.identifier(importName));
    // Values cannot be added to `import type { … }` or `import * as rxjs`.
    const [rxjsImport] = rxjsImports
      .filter(
        ({ node }) =>
          node.importKind !== 'type' &&
          !node.specifiers?.some((s) => j.ImportNamespaceSpecifier.check(s)),
      )
      .nodes();

    if (rxjsImport) {
      rxjsImport.specifiers?.push(specifier);
      return;
    }

    const newImport = j.importDeclaration([specifier], j.literal('rxjs'));
    const rxjsOperatorsImport = root.find(j.ImportDeclaration, {
      source: { value: 'rxjs/operators' },
    });

    if (rxjsOperatorsImport.length) {
      rxjsOperatorsImport.at(0).insertBefore(newImport);
    } else {
      root.get().node.program.body.unshift(newImport);
    }
  });

  for (const source of ['rxjs', 'rxjs/operators']) {
    removeUnusedImport(source, 'first');
    removeUnusedImport(source, 'take');
  }

  return root.toSource();
}

export const parser = 'ts';
