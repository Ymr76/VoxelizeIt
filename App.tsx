import React, { useState, useCallback } from 'react';
import { Scene } from './components/Scene';
import { Upload, Box, Layers, Info, FileCode, Image as ImageIcon, Sparkles, Rotate3D } from 'lucide-react';

// Fix for missing JSX types in strict environments
declare global {
  namespace JSX {
    interface IntrinsicElements {
      div: any;
      span: any;
      p: any;
      h1: any;
      h2: any;
      aside: any;
      main: any;
      input: any;
      label: any;
      button: any;
    }
  }
}

const App: React.FC = () => {
  const [objUrl, setObjUrl] = useState<string | null>(null);
  const [objName, setObjName] = useState<string | null>(null);
  
  const [mtlUrl, setMtlUrl] = useState<string | null>(null);
  const [mtlName, setMtlName] = useState<string | null>(null);

  const [diffuseUrl, setDiffuseUrl] = useState<string | null>(null);
  const [diffuseName, setDiffuseName] = useState<string | null>(null);

  const [bumpUrl, setBumpUrl] = useState<string | null>(null);
  const [bumpName, setBumpName] = useState<string | null>(null);

  const [resolution, setResolution] = useState<number>(30);
  const [voxelCount, setVoxelCount] = useState<number>(0);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);

  const handleFile = (setter: (url: string) => void, nameSetter: (name: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setter(url);
      nameSetter(file.name);
    }
  };

  return (
    <div className="flex h-screen w-full bg-slate-900 text-slate-100 font-sans overflow-hidden">
      {/* Sidebar Controls */}
      <aside className="w-80 flex-shrink-0 bg-slate-800/95 backdrop-blur border-r border-slate-700 flex flex-col shadow-2xl z-10">
        <div className="p-6 border-b border-slate-700">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-indigo-500 rounded-lg">
              <Box size={24} className="text-white" />
            </div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
              VoxelizeIt
            </h1>
          </div>
          <p className="text-slate-400 text-sm">
            Turn 3D models into voxel art. Support for textures & materials.
          </p>
        </div>

        <div className="p-6 flex-1 overflow-y-auto space-y-8 custom-scrollbar">
          
          {/* Main File Upload */}
          <div className="space-y-3">
            <label className="text-sm font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
              <Box size={16} className="text-indigo-400" /> Base Model (.obj)
            </label>
            <div className="relative group">
              <input
                type="file"
                accept=".obj"
                onChange={handleFile(setObjUrl, setObjName)}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
              />
              <div className={`border-2 border-dashed rounded-xl p-4 flex flex-col items-center justify-center transition-colors bg-slate-800 ${objName ? 'border-indigo-500 bg-indigo-500/10' : 'border-slate-600 hover:border-indigo-400 hover:bg-slate-700/50'}`}>
                <Upload className={`mb-2 ${objName ? 'text-indigo-400' : 'text-slate-400'}`} size={24} />
                <span className="text-sm text-slate-300 font-medium truncate w-full text-center">
                  {objName || "Upload .OBJ"}
                </span>
              </div>
            </div>
          </div>

          {/* Optional Files Section */}
          <div className="space-y-4 border-t border-slate-700/50 pt-4">
             <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Optional Assets</p>
             
             {/* MTL */}
             <div className="relative flex items-center gap-3 p-3 rounded-lg bg-slate-900/50 border border-slate-700">
                <div className="p-2 bg-slate-800 rounded text-slate-400"><FileCode size={18} /></div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-400">Material (.mtl)</p>
                  <p className="text-sm text-slate-200 truncate">{mtlName || "None"}</p>
                </div>
                <input type="file" accept=".mtl" onChange={handleFile(setMtlUrl, setMtlName)} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
             </div>

             {/* Diffuse */}
             <div className="relative flex items-center gap-3 p-3 rounded-lg bg-slate-900/50 border border-slate-700">
                <div className="p-2 bg-slate-800 rounded text-pink-400"><ImageIcon size={18} /></div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-400">Diffuse Map (Color)</p>
                  <p className="text-sm text-slate-200 truncate">{diffuseName || "None"}</p>
                </div>
                <input type="file" accept="image/*" onChange={handleFile(setDiffuseUrl, setDiffuseName)} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
             </div>

             {/* Bump */}
             <div className="relative flex items-center gap-3 p-3 rounded-lg bg-slate-900/50 border border-slate-700">
                <div className="p-2 bg-slate-800 rounded text-cyan-400"><Sparkles size={18} /></div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-400">Bump Map (Texture)</p>
                  <p className="text-sm text-slate-200 truncate">{bumpName || "None"}</p>
                </div>
                <input type="file" accept="image/*" onChange={handleFile(setBumpUrl, setBumpName)} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
             </div>
          </div>

          {/* Resolution Control */}
          <div className="space-y-4 border-t border-slate-700/50 pt-4">
             <div className="flex justify-between items-center">
              <label className="text-sm font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                <Layers size={16} /> Resolution
              </label>
              <span className="text-xs font-mono bg-slate-900 px-2 py-1 rounded text-indigo-400 border border-slate-700">
                {resolution}
              </span>
            </div>
            
            <input
              type="range"
              min="2"
              max="300"
              step="1"
              value={resolution}
              onChange={(e) => setResolution(parseInt(e.target.value))}
              disabled={!objUrl}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500 hover:accent-indigo-400 disabled:opacity-50 disabled:cursor-not-allowed"
            />
            
            <div className="flex justify-between text-xs text-slate-500 font-medium">
              <span>Blocky (2)</span>
              <span>Detailed (300)</span>
            </div>
            
            {/* Warnings */}
            {resolution > 150 && (
              <div className="flex items-start gap-2 p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-200 text-xs">
                <Info size={14} className="mt-0.5 flex-shrink-0" />
                <p>High resolutions (150+) may take several seconds to process and require a powerful device.</p>
              </div>
            )}
          </div>

          {/* View Controls */}
          <div className="flex justify-between items-center pt-4 border-t border-slate-700/50">
             <label className="text-sm font-semibold text-slate-300 flex items-center gap-2">
               <Rotate3D size={16} className="text-indigo-400" /> Auto Rotate
             </label>
             <button 
               onClick={() => setAutoRotate(!autoRotate)}
               className={`w-12 h-6 rounded-full transition-colors relative ${autoRotate ? 'bg-indigo-500' : 'bg-slate-700'}`}
               aria-label="Toggle auto-rotation"
             >
                <div className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform duration-300 ${autoRotate ? 'translate-x-6' : 'translate-x-0'}`} />
             </button>
          </div>

          {/* Stats */}
          {objUrl && (
            <div className="p-4 bg-slate-900/50 rounded-xl border border-slate-700 space-y-2">
              <div className="flex justify-between items-center text-sm">
                <span className="text-slate-400">Voxels</span>
                <span className="text-indigo-300 font-mono font-bold">
                  {voxelCount.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-slate-400">Est. Memory</span>
                <span className="text-slate-500 font-mono">
                  {~~(voxelCount * 64 / 1024)} KB
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-700 text-center text-xs text-slate-500">
          VoxelizeIt
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 relative bg-gradient-to-b from-slate-900 to-slate-950">
        {!objUrl ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-500 pointer-events-none">
             <div className="w-24 h-24 mb-6 rounded-2xl bg-slate-800/50 border border-slate-700 flex items-center justify-center animate-float shadow-2xl">
                <Box size={48} className="text-indigo-500/50" />
             </div>
             <h2 className="text-xl font-semibold text-slate-400">No Model Loaded</h2>
             <p className="mt-2 text-sm">Upload an .obj file to get started.</p>
          </div>
        ) : null}
        
        <Scene 
          objUrl={objUrl} 
          mtlUrl={mtlUrl}
          diffuseUrl={diffuseUrl}
          bumpUrl={bumpUrl}
          resolution={resolution} 
          onVoxelCountChange={setVoxelCount} 
          autoRotate={autoRotate}
        />
        
        {/* Overlay Info */}
        <div className="absolute bottom-6 right-6 pointer-events-none">
          <div className="bg-slate-800/80 backdrop-blur px-4 py-2 rounded-full text-xs font-medium text-slate-400 border border-slate-700 shadow-xl">
            Left: Rotate • Right: Pan • Scroll: Zoom
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;