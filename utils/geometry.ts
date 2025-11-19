import * as THREE from 'three';

interface VoxelOutput {
  positions: Float32Array;
  colors: Float32Array;
}

// Helper to extract pixel data from a texture image
const textureDataCache = new WeakMap<THREE.Texture, { data: Uint8ClampedArray, width: number, height: number }>();

const getTexturePixel = (texture: THREE.Texture, u: number, v: number, targetColor: THREE.Color) => {
  if (!texture.image) return;
  
  let imgData = textureDataCache.get(texture);
  
  if (!imgData) {
    // Create canvas to read pixels
    const img = texture.image;
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0);
      try {
        const data = ctx.getImageData(0, 0, img.width, img.height);
        imgData = { data: data.data, width: img.width, height: img.height };
        textureDataCache.set(texture, imgData);
      } catch (e) {
        console.warn("Could not read texture data (CORS likely)", e);
        return;
      }
    }
  }

  if (imgData) {
    // Wrap UVs
    u = u % 1;
    v = v % 1;
    if (u < 0) u += 1;
    if (v < 0) v += 1;

    const x = Math.floor(u * imgData.width);
    const y = Math.floor((1 - v) * imgData.height); // Flip Y usually for textures

    const index = (y * imgData.width + x) * 4;
    const r = imgData.data[index] / 255;
    const g = imgData.data[index + 1] / 255;
    const b = imgData.data[index + 2] / 255;
    
    targetColor.setRGB(r, g, b);
  }
};

/**
 * Voxelizes a mesh (or group of meshes) including color sampling from textures/materials.
 */
export const voxelizeMesh = (object: THREE.Object3D, resolution: number): VoxelOutput => {
  // 1. Collect all meshes and calculate bounding box
  const meshes: THREE.Mesh[] = [];
  object.updateMatrixWorld(true);
  
  const box = new THREE.Box3();
  
  object.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      if (mesh.geometry) {
        meshes.push(mesh);
        // Ensure bounding box is computed
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        
        // Transform local box to world to get total size
        const meshBox = mesh.geometry.boundingBox!.clone();
        meshBox.applyMatrix4(mesh.matrixWorld);
        box.union(meshBox);
      }
    }
  });

  const size = new THREE.Vector3();
  box.getSize(size);
  const maxDim = Math.max(size.x, size.y, size.z);
  const cellSize = maxDim / resolution;

  if (meshes.length === 0) {
    return { positions: new Float32Array(0), colors: new Float32Array(0) };
  }

  // 2. Prepare for sampling
  // We need to sample points based on surface area
  const meshAreas: number[] = [];
  let totalArea = 0;

  // Pre-calculate areas and store geometry helpers
  const geometryHelpers = meshes.map(mesh => {
    const geometry = mesh.geometry.toNonIndexed(); // Easier to work with
    const positions = geometry.attributes.position;
    const uvs = geometry.attributes.uv;
    const indices = positions.count;
    
    let area = 0;
    const pA = new THREE.Vector3();
    const pB = new THREE.Vector3();
    const pC = new THREE.Vector3();
    const _triAB = new THREE.Vector3();
    const _triAC = new THREE.Vector3();

    // Calculate area of this mesh
    for (let i = 0; i < indices; i += 3) {
      pA.fromBufferAttribute(positions, i);
      pB.fromBufferAttribute(positions, i + 1);
      pC.fromBufferAttribute(positions, i + 2);
      
      // Apply scale to get correct world area
      pA.applyMatrix4(mesh.matrixWorld);
      pB.applyMatrix4(mesh.matrixWorld);
      pC.applyMatrix4(mesh.matrixWorld);

      _triAB.subVectors(pB, pA);
      _triAC.subVectors(pC, pA);
      area += _triAB.cross(_triAC).length() * 0.5;
    }
    
    meshAreas.push(area);
    totalArea += area;
    
    return { geometry, positions, uvs, count: indices / 3, material: mesh.material };
  });

  // 3. Sample
  const occupiedVoxels = new Set<string>();
  const voxelPositions: number[] = [];
  const voxelColors: number[] = [];
  
  // Heuristic sample count
  const sampleCount = Math.pow(resolution, 2) * 12; 
  
  const _position = new THREE.Vector3();
  const _normal = new THREE.Vector3(); // Unused but part of barycentric flow
  const _uv = new THREE.Vector2();
  const _color = new THREE.Color();
  const _voxelCenter = new THREE.Vector3();
  
  // Reuse vectors
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const pC = new THREE.Vector3();
  const uvA = new THREE.Vector2();
  const uvB = new THREE.Vector2();
  const uvC = new THREE.Vector2();

  for (let i = 0; i < sampleCount; i++) {
    // Pick a mesh weighted by area
    let r = Math.random() * totalArea;
    let meshIndex = 0;
    for (let j = 0; j < meshAreas.length; j++) {
      r -= meshAreas[j];
      if (r <= 0) {
        meshIndex = j;
        break;
      }
    }
    
    const helper = geometryHelpers[meshIndex];
    const mesh = meshes[meshIndex];
    
    // Pick a random triangle
    const faceIndex = Math.floor(Math.random() * helper.count);
    const vertIndex = faceIndex * 3;
    
    // Get vertices
    pA.fromBufferAttribute(helper.positions, vertIndex);
    pB.fromBufferAttribute(helper.positions, vertIndex + 1);
    pC.fromBufferAttribute(helper.positions, vertIndex + 2);
    
    // Get UVs if available
    if (helper.uvs) {
      uvA.fromBufferAttribute(helper.uvs, vertIndex);
      uvB.fromBufferAttribute(helper.uvs, vertIndex + 1);
      uvC.fromBufferAttribute(helper.uvs, vertIndex + 2);
    } else {
      uvA.set(0, 0); uvB.set(0, 0); uvC.set(0, 0);
    }

    // Random Point on Triangle (Barycentric)
    let r1 = Math.random();
    let r2 = Math.random();
    if (r1 + r2 > 1) {
      r1 = 1 - r1;
      r2 = 1 - r2;
    }
    const a = 1 - r1 - r2;
    const b = r1;
    const c = r2;
    
    // Interpolate Position
    _position.set(0, 0, 0)
      .addScaledVector(pA, a)
      .addScaledVector(pB, b)
      .addScaledVector(pC, c)
      .applyMatrix4(mesh.matrixWorld); // Transform to world

    // Interpolate UV
    _uv.set(0, 0)
      .addScaledVector(uvA, a)
      .addScaledVector(uvB, b)
      .addScaledVector(uvC, c);

    // Sample Color
    _color.setHex(0xffffff); // Default white
    
    const material = helper.material;
    if (material) {
      // Handle material array or single
      const mat = Array.isArray(material) ? material[0] : material;
      
      if ((mat as any).map && helper.uvs) {
         // Sample Texture
         getTexturePixel((mat as any).map, _uv.x, _uv.y, _color);
         // Multiply by diffuse color if present
         if ((mat as any).color) _color.multiply((mat as any).color);
      } else if ((mat as any).color) {
         _color.copy((mat as any).color);
      }
    }

    // Voxelize Position
    _voxelCenter.x = Math.floor(_position.x / cellSize) * cellSize + cellSize / 2;
    _voxelCenter.y = Math.floor(_position.y / cellSize) * cellSize + cellSize / 2;
    _voxelCenter.z = Math.floor(_position.z / cellSize) * cellSize + cellSize / 2;

    // Quantize key
    const key = `${_voxelCenter.x.toFixed(4)},${_voxelCenter.y.toFixed(4)},${_voxelCenter.z.toFixed(4)}`;

    if (!occupiedVoxels.has(key)) {
      occupiedVoxels.add(key);
      voxelPositions.push(_voxelCenter.x, _voxelCenter.y, _voxelCenter.z);
      voxelColors.push(_color.r, _color.g, _color.b);
    }
  }

  return {
    positions: new Float32Array(voxelPositions),
    colors: new Float32Array(voxelColors)
  };
};
