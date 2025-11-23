
export type Point = {
  x: number;
  y: number;
};

export type ToolType = 'pen' | 'line' | 'rect' | 'circle' | 'fish' | 'bucket' | 'eraser' | 'hand';

export type DrawingAction = {
  id: string;
  tool: ToolType;
  points: Point[]; // For pen
  startPoint?: Point; // For shapes
  endPoint?: Point; // For shapes
  color: string;
  width: number;
  // For Bucket Fill
  image?: string; // Base64 data for fill layer
  x?: number;
  y?: number;
  w?: number;
  h?: number;
};

export interface CanvasTransform {
  x: number;
  y: number;
  scale: number;
  rotation: number; // in radians
}

export interface EngineState {
  currentTool: ToolType;
  currentColor: string;
  lineWidth: number;
  canUndo: boolean;
  canRedo: boolean;
  transform: CanvasTransform;
  isPanning: boolean;
}
