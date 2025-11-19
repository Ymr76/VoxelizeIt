export interface VoxelData {
  positions: Float32Array;
  colors: Float32Array;
  count: number;
  gridSize: number;
}

export interface AppState {
  fileUrl: string | null;
  fileName: string | null;
  mtlUrl: string | null;
  mtlName: string | null;
  diffuseUrl: string | null;
  diffuseName: string | null;
  bumpUrl: string | null;
  bumpName: string | null;
  resolution: number; // 2 to 300
  isProcessing: boolean;
}
