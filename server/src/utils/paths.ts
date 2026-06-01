import path from 'path';

/**
 * Resolves a path that must work in both environments:
 *   - tsx (source):  __dirname is the .ts file's directory
 *   - compiled node: tsconfig rootDir:".." causes compiled files to land one
 *                    extra "server" segment deeper than the source tree
 *
 * Pass the caller's __dirname, the relative offset from source, and the
 * relative offset from the compiled dist output.
 */
export function distAwarePath(dirname: string, devOffset: string, distOffset: string): string {
  const inDist = dirname.split(path.sep).includes('dist');
  return path.resolve(dirname, inDist ? distOffset : devOffset);
}
