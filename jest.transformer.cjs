const esbuild = require('esbuild');

module.exports = {
  process(source, filename) {
    const loader = 'jsx';
    const result = esbuild.transformSync(source, {
      loader,
      format: 'cjs',
      target: 'node18',
      jsx: 'automatic',
      sourcefile: filename,
    });
    return { code: result.code };
  },
};
