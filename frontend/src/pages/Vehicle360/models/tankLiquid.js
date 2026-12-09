import { BufferGeometry, Float32BufferAttribute } from 'three';

/** Fill the inside profile up to a flat liquid surface. All dimensions are in metres. */
export function tankLiquidGeometry([width, height, depth], cornerRadius, fraction) {
  const surface = -height / 2 + height * fraction;
  const rings = 18;
  const segments = 8;
  const ringSize = 4 * (segments + 1);
  const positions = [];
  const indices = [];

  for (let ring = 0; ring <= rings; ring += 1) {
    const y = -height / 2 + (height * fraction * ring) / rings;
    const cornerOffset = Math.max(0, Math.abs(y) - (height / 2 - cornerRadius));
    const radius = Math.sqrt(Math.max(0, cornerRadius ** 2 - cornerOffset ** 2));
    for (let corner = 0; corner < 4; corner += 1) {
      const x = (width / 2 - cornerRadius) * (corner === 0 || corner === 3 ? 1 : -1);
      const z = (depth / 2 - cornerRadius) * (corner < 2 ? 1 : -1);
      for (let segment = 0; segment <= segments; segment += 1) {
        const angle = ((corner + segment / segments) * Math.PI) / 2;
        positions.push(x + radius * Math.cos(angle), y, z + radius * Math.sin(angle));
      }
    }
    if (!ring) continue;
    for (let point = 0; point < ringSize; point += 1) {
      const lower = (ring - 1) * ringSize + point;
      const next = (ring - 1) * ringSize + ((point + 1) % ringSize);
      indices.push(lower, lower + ringSize, next + ringSize, lower, next + ringSize, next);
    }
  }

  // Separate vertices keep the liquid line sharp where the surface meets the sides.
  const surfaceStart = positions.length / 3;
  positions.push(...positions.slice(rings * ringSize * 3));
  const center = positions.length / 3;
  positions.push(0, surface, 0);
  for (let i = 0; i < ringSize; i += 1) {
    indices.push(center, surfaceStart + ((i + 1) % ringSize), surfaceStart + i);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.addGroup(0, indices.length - ringSize * 3, 0);
  geometry.addGroup(indices.length - ringSize * 3, ringSize * 3, 1);
  geometry.computeVertexNormals();
  return geometry;
}
