import React, { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Stage, Html, Loader } from '@react-three/drei';
import { VoxelModel } from './VoxelModel';

// Fix for missing JSX types in strict environments
declare global {
  namespace JSX {
    interface IntrinsicElements {
      mesh: any;
      div: any;
    }
  }
}

interface SceneProps {
  objUrl: string | null;
  mtlUrl: string | null;
  diffuseUrl: string | null;
  bumpUrl: string | null;
  resolution: number;
  onVoxelCountChange: (n: number) => void;
  autoRotate: boolean;
}

export const Scene: React.FC<SceneProps> = ({ 
  objUrl, 
  mtlUrl, 
  diffuseUrl, 
  bumpUrl, 
  resolution, 
  onVoxelCountChange,
  autoRotate
}) => {
  return (
    <>
      <Canvas shadows camera={{ position: [0, 0, 10], fov: 45 }}>
        <Suspense
          fallback={
            <Html center>
              <div className="text-white text-xl font-bold animate-pulse whitespace-nowrap">Processing Geometry...</div>
            </Html>
          }
        >
          <Stage environment="city" intensity={0.5} adjustCamera={false}>
            {objUrl ? (
              <VoxelModel 
                objUrl={objUrl} 
                mtlUrl={mtlUrl}
                diffuseUrl={diffuseUrl}
                bumpUrl={bumpUrl}
                resolution={resolution} 
                onVoxelCountChange={onVoxelCountChange} 
              />
            ) : (
               <mesh visible={false} />
            )}
          </Stage>
          <OrbitControls autoRotate={autoRotate} autoRotateSpeed={1} makeDefault />
        </Suspense>
      </Canvas>
      <Loader containerStyles={{ background: 'rgba(15, 23, 42, 0.8)' }} />
    </>
  );
};