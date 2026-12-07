// Keep the Poly Haven materials and UVs while reducing repeated tree geometry for this set.
import {readFile, writeFile} from "node:fs/promises";
import {basename, dirname, relative, resolve} from "node:path";
import {MeshoptSimplifier} from "meshoptimizer/simplifier";

const modelDirectory = resolve("public/rjukan-sun-mirrors/models");
const assetDirectory = resolve("public/assets/pbr/models");
const sourceAssets = [
  {name: "pine_tree_01", node: 1, foliageTriangles: 24_000},
  {name: "tree_small_02", node: 0, foliageTriangles: 30_000},
];

await MeshoptSimplifier.ready;
for (const {name, node, foliageTriangles} of sourceAssets) {
  const path = resolve(assetDirectory, name, name + ".gltf");
  const source = JSON.parse(await readFile(path, "utf8"));
  const sourceBuffer = await readFile(resolve(dirname(path), source.buffers[0].uri));
  const tree = source.nodes[node];
  const treeMesh = source.meshes[tree.mesh];
  const bufferViews = [];
  const accessors = [];
  const chunks = [];
  let offset = 0;

  function sourceArray(index) {
    const accessor = source.accessors[index];
    const view = source.bufferViews[accessor.bufferView];
    const start = sourceBuffer.byteOffset + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    const elements = accessor.count * ({SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4}[accessor.type]);
    const ArrayType = {5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array}[accessor.componentType];
    return new ArrayType(sourceBuffer.buffer, start, elements);
  }

  function put(array, previous, count, target, bounds) {
    const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    chunks.push(bytes);
    const pad = (4 - bytes.length % 4) % 4;
    if (pad) chunks.push(Buffer.alloc(pad));
    bufferViews.push({buffer: 0, byteOffset: offset, byteLength: bytes.length, target});
    offset += bytes.length + pad;
    const accessor = {...previous, bufferView: bufferViews.length - 1, count};
    delete accessor.byteOffset;
    delete accessor.min;
    delete accessor.max;
    if (bounds) Object.assign(accessor, bounds);
    return accessors.push(accessor) - 1;
  }

  const primitives = treeMesh.primitives.map(primitive => {
    const positions = sourceArray(primitive.attributes.POSITION);
    const indices = Uint32Array.from(sourceArray(primitive.indices));
    const isFoliage = /twig|leaves/.test(source.materials[primitive.material].name);
    const target = Math.min(indices.length, 3 * (isFoliage ? foliageTriangles : 2500));
    const [simplified] = isFoliage
      ? MeshoptSimplifier.simplifySloppy(indices, positions, 3, null, target, .2)
      : MeshoptSimplifier.simplify(indices, positions, 3, target, .018, ["Permissive"]);
    const [remap, vertexCount] = MeshoptSimplifier.compactMesh(simplified);
    const newIndices = vertexCount < 65536 ? Uint16Array.from(simplified) : simplified;
    const indexAccessor = put(newIndices, {
      componentType: newIndices instanceof Uint16Array ? 5123 : 5125, type: "SCALAR",
    }, simplified.length, 34963);

    const attributes = {};
    for (const [semantic, index] of Object.entries(primitive.attributes)) {
      if (semantic === "COLOR_1") continue;
      const previous = source.accessors[index];
      const original = sourceArray(index);
      const stride = original.length / previous.count;
      const compact = new original.constructor(stride * vertexCount);
      for (let i = 0; i < remap.length; i++) {
        const vertex = remap[i];
        if (vertex === 0xffffffff) continue;
        for (let j = 0; j < stride; j++) compact[vertex * stride + j] = original[i * stride + j];
      }
      const bounds = semantic === "POSITION" ? {min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity]} : null;
      if (bounds) for (let i = 0; i < compact.length; i++) {
        bounds.min[i % 3] = Math.min(bounds.min[i % 3], compact[i]);
        bounds.max[i % 3] = Math.max(bounds.max[i % 3], compact[i]);
      }
      attributes[semantic] = put(compact, previous, vertexCount, 34962, bounds);
    }
    console.log(name, source.materials[primitive.material].name, indices.length / 3, "→", simplified.length / 3);
    return {...primitive, attributes, indices: indexAccessor};
  });

  const output = resolve(modelDirectory, name + "-lod.gltf");
  const bufferName = basename(output, ".gltf") + ".bin";
  const images = source.images.map(image => ({
    ...image, uri: relative(modelDirectory, resolve(dirname(path), image.uri)),
  }));
  const model = {
    ...source, scene: 0, scenes: [{nodes: [0]}], nodes: [{name: tree.name, mesh: 0}],
    images, meshes: [{...treeMesh, primitives}], accessors, bufferViews,
    buffers: [{uri: bufferName, byteLength: offset}],
  };
  await writeFile(resolve(modelDirectory, bufferName), Buffer.concat(chunks));
  await writeFile(output, JSON.stringify(model));
}
