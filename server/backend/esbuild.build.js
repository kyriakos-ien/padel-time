const esbuild = require('esbuild');
const path = require('path');
const fs = require('fs');

// Recursively find all .ts files in src/
function findTsFiles(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...findTsFiles(fullPath));
    } else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) {
      files.push(fullPath);
    }
  }
  return files;
}

esbuild.buildSync({
  entryPoints: findTsFiles('src'),
  outdir: 'dist',
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  sourcemap: true,
});

console.log('Build complete');
