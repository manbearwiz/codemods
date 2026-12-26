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

  const replaceWithFirstValueFrom = (path: ASTPath<CallExpression>) => {
    const replacedFn = path.value.callee as MemberExpression;

    if (
      !j.CallExpression.check(path.value) ||
      !j.Identifier.check(replacedFn.property)
    ) {
      return;
    }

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

    if (replacedFn.property.name === 'toPromise') {
      importsAdded.add(promiseFn);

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
    } else if (
      replacedFn.property.name === 'subscribe' &&
      takeCall &&
      path.value.arguments
    ) {
      importsAdded.add(promiseFn);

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

  root
    .find(j.CallExpression, { callee: { property: { name: 'toPromise' } } })
    .forEach(replaceWithFirstValueFrom);

  root
    .find(j.CallExpression, { callee: { property: { name: 'subscribe' } } })
    .forEach(replaceWithFirstValueFrom);

  importsAdded.forEach((importName) => {
    const rxjsImports = root.find(j.ImportDeclaration, {
      source: { value: 'rxjs' },
    });

    if (
      rxjsImports.find(j.ImportSpecifier, { imported: { name: importName } })
        .length
    ) {
      return;
    }

    const specifier = j.importSpecifier(j.identifier(importName));
    // Functions cannot be added to `import type { … }` or `import * as rxjs`
    const rxjsImport = rxjsImports.filter(
      ({ node }) =>
        node.importKind !== 'type' &&
        !node.specifiers?.some((s) => j.ImportNamespaceSpecifier.check(s)),
    );

    if (rxjsImport.length) {
      rxjsImport.get().value.specifiers.push(specifier);
    } else {
      const newImport = j.importDeclaration([specifier], j.literal('rxjs'));

      const rxjsOperatorsImport = root.find(j.ImportDeclaration, {
        source: { value: 'rxjs/operators' },
      });

      if (rxjsOperatorsImport.length) {
        rxjsOperatorsImport.insertBefore(newImport);
      } else {
        root.get().node.program.body.unshift(newImport);
      }
    }
  });

  ['first', 'take'].forEach((operator) => {
    if (root.find(j.CallExpression, { callee: { name: operator } }).length) {
      return;
    }

    ['rxjs', 'rxjs/operators'].forEach((source) => {
      root
        .find(j.ImportDeclaration, { source: { value: source } })
        .forEach((importPath) => {
          const unused = j(importPath).find(j.ImportSpecifier, {
            imported: { name: operator },
          });

          if (unused.length) {
            unused.remove();

            if (!importPath.value.specifiers?.length) {
              j(importPath).remove();
            }
          }
        });
    });
  });

  return root.toSource();
}

export const parser = 'ts';
