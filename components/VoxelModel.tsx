import React, { useLayoutEffect, useRef, useState, useEffect } from 'react';
import * as THREE from 'three';
import { OBJLoader, MTLLoader } from 'three-stdlib';
import { voxelizeMesh } from '../utils/geometry';

// Fix for missing JSX types in strict environments
declare global {
  namespace JSX {
    interface IntrinsicElements {
      instancedMesh: any;
      boxGeometry: any;
      meshStandardMaterial: any;
    }
  }
}

interface VoxelModelProps {
  objUrl: string;
  mtlUrl: string | null;
  diffuseUrl: string | null;
  bumpUrl: string | null;
  resolution: number;
  onVoxelCountChange?: (count: number) => void;
}

const tempObject = new THREE.Object3D();
const tempColor = new THREE.Color();

export const VoxelModel: React.FC<VoxelModelProps> = ({ 
  objUrl, 
  mtlUrl, 
  diffuseUrl, 
  bumpUrl, 
  resolution, 
  onVoxelCountChange 
}) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const [voxelData, setVoxelData] = useState<{ positions: Float32Array, colors: Float32Array } | null>(null);
  const [cellSize, setCellSize] = useState(1);
  const [loadedBumpMap, setLoadedBumpMap] = useState<THREE.Texture | null>(null);

  // Manual Loading Logic to handle optional combined files
  useEffect(() => {
    let isCancelled = false;

    const loadAll = async () => {
      setVoxelData(null); // Clear previous
      
      const manager = new THREE.LoadingManager();
      const objLoader = new OBJLoader(manager);
      const mtlLoader = new MTLLoader(manager);
      const texLoader = new THREE.TextureLoader(manager);

      let materials: MTLLoader.MaterialCreator | null = null;
      let diffuseTexture: THREE.Texture | null = null;
      let bumpTexture: THREE.Texture | null = null;

      try {
        // 1. Load MTL if provided
        if (mtlUrl) {
          materials = await mtlLoader.loadAsync(mtlUrl);
          materials.preload();
          objLoader.setMaterials(materials);
        }

        // 2. Load Textures if provided
        if (diffuseUrl) {
          diffuseTexture = await texLoader.loadAsync(diffuseUrl);
          diffuseTexture.colorSpace = THREE.SRGBColorSpace;
        }
        
        if (bumpUrl) {
          bumpTexture = await texLoader.loadAsync(bumpUrl);
        }
        setLoadedBumpMap(bumpTexture);

        // 3. Load OBJ
        const object = await objLoader.loadAsync(objUrl);

        // 4. Apply overrides
        if (diffuseTexture) {
          object.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              const m = child as THREE.Mesh;
              // Clone material so we don't affect shared ones weirdly
              if (Array.isArray(m.material)) {
                m.material = m.material.map(mat => mat.clone());
                m.material.forEach(mat => { mat.map = diffuseTexture!; mat.needsUpdate = true; });
              } else {
                m.material = m.material.clone();
                (m.material as THREE.MeshStandardMaterial).map = diffuseTexture!;
                m.material.needsUpdate = true;
              }
            }
          });
        }

        if (isCancelled) return;

        // 5. Calculate Size for Cell Scaling
        const box = new THREE.Box3().setFromObject(object);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z);
        const computedCellSize = maxDim / resolution;
        // Remove the 0.95 scaling factor to remove gaps
        setCellSize(computedCellSize);

        // 6. Voxelize (Heavy calculation)
        // We use a timeout to let React render the loading state first if we wanted, 
        // but here we just await.
        const output = voxelizeMesh(object, resolution);
        
        if (!isCancelled) {
          setVoxelData(output);
          if (onVoxelCountChange) onVoxelCountChange(output.positions.length / 3);
        }

      } catch (err) {
        console.error("Error loading model assets:", err);
      }
    };

    loadAll();

    return () => {
      isCancelled = true;
    };
  }, [objUrl, mtlUrl, diffuseUrl, bumpUrl, resolution]);


  // Update the InstancedMesh
  useLayoutEffect(() => {
    if (!meshRef.current || !voxelData) return;

    const count = voxelData.positions.length / 3;
    meshRef.current.count = count;

    // Fallback gradient calculation if texture/colors failed or are all white
    let minY = Infinity;
    let maxY = -Infinity;
    if (count > 0) {
      for (let i = 1; i < voxelData.positions.length; i += 3) {
        if (voxelData.positions[i] < minY) minY = voxelData.positions[i];
        if (voxelData.positions[i] > maxY) maxY = voxelData.positions[i];
      }
    }
    const rangeY = maxY - minY || 1;

    for (let i = 0; i < count; i++) {
      const x = voxelData.positions[i * 3];
      const y = voxelData.positions[i * 3 + 1];
      const z = voxelData.positions[i * 3 + 2];

      tempObject.position.set(x, y, z);
      tempObject.scale.set(cellSize, cellSize, cellSize);
      tempObject.updateMatrix();
      meshRef.current.setMatrixAt(i, tempObject.matrix);

      // Color logic
      const r = voxelData.colors[i * 3];
      const g = voxelData.colors[i * 3 + 1];
      const b = voxelData.colors[i * 3 + 2];

      // If color is essentially white/uncolored, fallback to height gradient? 
      // Or assume it's intentional. Let's trust the sampler. 
      // If using textures, we trust the color. 
      // If no textures/mtl, sampler returns white. 
      // We can detect if "all white" maybe, but simpler to just use the sampled color.
      // However, to make it look good if no textures are provided, we can check if diffuse/mtl was null.
      // But here we only have the result arrays. 
      
      // Simple check: if R=G=B=1, maybe apply subtle tint? 
      // Let's just use the data.
      tempColor.setRGB(r, g, b);
      meshRef.current.setColorAt(i, tempColor);
    }

    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;

  }, [voxelData, cellSize]);

  if (!voxelData) return null;

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, voxelData.positions.length / 3]} castShadow receiveShadow>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial 
        roughness={0.5} 
        metalness={0.2} 
        bumpMap={loadedBumpMap} 
        bumpScale={0.1}
      />
    </instancedMesh>
  );
};