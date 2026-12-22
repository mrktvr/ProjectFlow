// Node 24 strips types. Resolve the same extensionless local imports as Vite.
require('node:module').registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('.') && !require('node:path').extname(specifier)) {
      return next(specifier + '.ts', context);
    }
    return next(specifier, context);
  }
});
