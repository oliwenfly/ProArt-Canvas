
import React, { useState, useEffect, useRef } from 'react';
import { CanvasBoard } from './components/CanvasBoard';
import { Toolbar } from './components/Toolbar';
import { ToolType } from './types';
import { CanvasEngine } from './lib/CanvasEngine';
import { RotateCcw, ZoomIn, ZoomOut, RotateCw } from 'lucide-react';

export default function App() {
  const engineRef = useRef<CanvasEngine | null>(null);

  // UI State (Syncs with Engine)
  const [currentTool, setCurrentTool] = useState<ToolType>('pen');
  const [currentColor, setCurrentColor] = useState('#1e293b');
  const [lineWidth, setLineWidth] = useState(3);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [transform, setTransform] = useState({ scale: 0.85, rotation: 0 });
  const [isPanning, setIsPanning] = useState(false);

  const handleEngineMount = (engine: CanvasEngine) => {
    engineRef.current = engine;

    // Subscribe to engine state changes to update UI
    engine.subscribe((state) => {
      setCurrentTool(state.currentTool);
      setCurrentColor(state.currentColor);
      setLineWidth(state.lineWidth);
      setCanUndo(state.canUndo);
      setCanRedo(state.canRedo);
      setTransform({ scale: state.transform.scale, rotation: state.transform.rotation });
      setIsPanning(state.isPanning);
    });
  };

  // Window Resize
  useEffect(() => {
    const handleResize = () => {
      if (engineRef.current) {
        engineRef.current.setViewportSize(window.innerWidth, window.innerHeight);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!engineRef.current) return;

      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        if (e.shiftKey) engineRef.current.redo();
        else engineRef.current.undo();
      }
      if (e.code === 'Space' && !e.repeat) {
        engineRef.current.setSpacePressed(true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (!engineRef.current) return;
      if (e.code === 'Space') {
        engineRef.current.setSpacePressed(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Wrapper functions to call Engine methods
  const handleSetTool = (t: ToolType) => engineRef.current?.setTool(t);
  const handleSetColor = (c: string) => engineRef.current?.setColor(c);
  const handleSetLineWidth = (w: number) => engineRef.current?.setLineWidth(w);
  const handleUndo = () => engineRef.current?.undo();
  const handleRedo = () => engineRef.current?.redo();
  const handleClear = () => engineRef.current?.clear();
  const handleResetView = () => engineRef.current?.resetView();
  const handleZoom = (delta: number) => engineRef.current?.zoom(delta);
  const handleRotate = (deg: number) => engineRef.current?.rotate(deg);

  return (
    <div className="relative w-screen h-screen bg-[#0f172a] overflow-hidden select-none">
      
      {/* Canvas Layer */}
      <CanvasBoard onMount={handleEngineMount} />

      {/* Main Toolbar */}
      <Toolbar 
        currentTool={currentTool}
        setTool={handleSetTool}
        currentColor={currentColor}
        setColor={handleSetColor}
        lineWidth={lineWidth}
        setLineWidth={handleSetLineWidth}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onClear={handleClear}
        onResetView={handleResetView}
        canUndo={canUndo}
        canRedo={canRedo}
      />

      {/* Bottom Right - Navigation Controls */}
      <div className="absolute bottom-8 right-8 flex flex-col items-end gap-3 z-40">
        
        {/* Rotation */}
        <div className="flex items-center gap-1 bg-[#1a1b26]/90 backdrop-blur-md p-1.5 rounded-xl border border-white/10 shadow-xl">
          <button 
            onClick={() => handleRotate(-15)}
            className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            title="Rotate Left"
          >
            <RotateCcw size={18} />
          </button>
          <span className="text-xs font-mono w-12 text-center text-gray-400">
            {(transform.rotation * (180/Math.PI)).toFixed(0)}°
          </span>
          <button 
            onClick={() => handleRotate(15)}
            className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            title="Rotate Right"
          >
            <RotateCw size={18} />
          </button>
        </div>

        {/* Zoom */}
        <div className="flex items-center gap-1 bg-[#1a1b26]/90 backdrop-blur-md p-1.5 rounded-xl border border-white/10 shadow-xl">
          <button 
            onClick={() => handleZoom(-0.1)}
            className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            title="Zoom Out"
          >
            <ZoomOut size={18} />
          </button>
          <span className="text-xs font-mono w-12 text-center text-gray-400">
            {(transform.scale * 100).toFixed(0)}%
          </span>
          <button 
            onClick={() => handleZoom(0.1)}
            className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            title="Zoom In"
          >
            <ZoomIn size={18} />
          </button>
        </div>

      </div>

      {/* Info Overlay */}
      <div className="absolute bottom-3 left-3 text-[10px] text-gray-600 font-mono pointer-events-none opacity-50">
        ProArt Canvas • {isPanning ? 'Mode: Pan' : 'Mode: Draw'}
      </div>

    </div>
  );
}
