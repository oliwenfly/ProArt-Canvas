
import React, { useRef, useEffect } from 'react';
import { CanvasEngine } from '../lib/CanvasEngine';

interface CanvasBoardProps {
  onMount: (engine: CanvasEngine) => void;
}

export const CanvasBoard: React.FC<CanvasBoardProps> = ({ onMount }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<CanvasEngine | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    // Initialize Engine
    const engine = new CanvasEngine(canvasRef.current);
    engineRef.current = engine;
    onMount(engine);

    // Cleanup
    return () => {
      engine.dispose();
    };
  }, []); // Empty dependency array ensures single initialization

  return (
    <canvas
      ref={canvasRef}
      className="block touch-none w-full h-full"
    />
  );
};
