import {readFileSync, writeFileSync} from 'node:fs';
import {MeshoptSimplifier} from 'meshoptimizer';

await MeshoptSimplifier.ready;
const path = process.argv[2];
const parts = JSON.parse(readFileSync(path, 'utf8'));
const result = parts.map(({positions, indices, ratios}) => {
 const vertices = new Float32Array(positions);
 const source = new Uint32Array(indices);
 return ratios.map((ratio, level) => {
  const count = Math.max(12, Math.floor(source.length * ratio / 3) * 3);
  const [reduced] = MeshoptSimplifier.simplify(source, vertices, 3, count,
   [.025, .055, .095][level], ['Permissive']);
  return [...reduced];
 });
});
writeFileSync(path, JSON.stringify(result));
