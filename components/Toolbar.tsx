
import React from 'react';
import { 
  Pencil, 
  Square, 
  Circle, 
  Minus, 
  Eraser, 
  Undo, 
  Redo, 
  Trash2,
  Hand,
  PaintBucket,
  Fish,
  RefreshCcw,
  Palette
} from 'lucide-react';
import { ToolType } from '../types';

interface ToolbarProps {
  currentTool: ToolType;
  setTool: (tool: ToolType) => void;
  setColor: (color: string) => void;
  currentColor: string;
  lineWidth: number;
  setLineWidth: (width: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onResetView: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

// Palette without pure white (since canvas is white)
const COLORS = [
  '#1e293b', // Slate 800
  '#ef4444', // Red 500
  '#f97316', // Orange 500
  '#eab308', // Yellow 500
  '#22c55e', // Green 500
  '#06b6d4', // Cyan 500
  '#3b82f6', // Blue 500
  '#8b5cf6', // Violet 500
  '#d946ef', // Fuchsia 500
  '#f43f5e', // Rose 500
  '#854d0e', // Brown
  '#0f766e', // Teal Dark
];

export const Toolbar: React.FC<ToolbarProps> = ({
  currentTool,
  setTool,
  currentColor,
  setColor,
  lineWidth,
  setLineWidth,
  onUndo,
  onRedo,
  onClear,
  onResetView,
  canUndo,
  canRedo,
}) => {
  const tools: { id: ToolType; icon: React.ElementType; label: string }[] = [
    { id: 'hand', icon: Hand, label: 'Pan' },
    { id: 'pen', icon: Pencil, label: 'Pen' },
    { id: 'eraser', icon: Eraser, label: 'Eraser' },
    { id: 'bucket', icon: PaintBucket, label: 'Fill' },
    { id: 'line', icon: Minus, label: 'Line' },
    { id: 'rect', icon: Square, label: 'Rect' },
    { id: 'circle', icon: Circle, label: 'Circle' },
    { id: 'fish', icon: Fish, label: 'Fish' },
  ];

  return (
    <div className="fixed top-6 left-1/2 -translate-x-1/2 flex items-center gap-4 bg-[#1a1b26]/95 backdrop-blur-xl border border-white/10 rounded-2xl px-6 py-3 shadow-2xl z-50 transition-all duration-300 select-none">
      
      {/* Tools Section */}
      <div className="flex items-center gap-1 border-r border-white/10 pr-4">
        {tools.map((t) => (
          <button
            key={t.id}
            onClick={() => setTool(t.id)}
            title={t.label}
            className={`p-2.5 rounded-lg transition-all duration-200 group relative ${
              currentTool === t.id
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30'
                : 'text-gray-400 hover:bg-white/10 hover:text-white'
            }`}
          >
            <t.icon size={20} />
            {currentTool === t.id && (
              <span className="absolute -bottom-1 left-1/2 w-1 h-1 bg-white rounded-full -translate-x-1/2" />
            )}
          </button>
        ))}
      </div>

      {/* Properties Section */}
      <div className="flex items-center gap-4 border-r border-white/10 pr-4">
        
        {/* Stroke Width */}
        <div className="flex flex-col gap-1 w-24">
          <div className="flex justify-between text-[9px] text-gray-400 font-medium uppercase tracking-wider">
            <span>Size</span>
            <span>{lineWidth}px</span>
          </div>
          <input
            type="range"
            min="1"
            max="50"
            value={lineWidth}
            onChange={(e) => setLineWidth(Number(e.target.value))}
            className="w-full h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-blue-500 hover:accent-blue-400"
          />
        </div>

        {/* Color Picker */}
        <div className="flex items-center gap-2">
          <div className="relative group">
            <div 
              className="w-8 h-8 rounded-full border-2 border-white/20 shadow-inner cursor-pointer transition-transform group-hover:scale-105"
              style={{ backgroundColor: currentColor }}
            >
               <input 
                type="color" 
                value={currentColor}
                onChange={(e) => setColor(e.target.value)}
                className="opacity-0 w-full h-full cursor-pointer"
              />
            </div>
          </div>
          <div className="flex gap-1 flex-wrap w-[72px]">
            {COLORS.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                className={`w-3.5 h-3.5 rounded-full border transition-all ${
                  currentColor === c ? 'border-white scale-125 shadow-sm' : 'border-transparent hover:scale-110'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Actions Section */}
      <div className="flex items-center gap-1">
        <button 
          onClick={onUndo} 
          disabled={!canUndo}
          className="p-2.5 text-gray-400 hover:text-white hover:bg-white/10 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          title="Undo"
        >
          <Undo size={18} />
        </button>
        <button 
          onClick={onRedo} 
          disabled={!canRedo}
          className="p-2.5 text-gray-400 hover:text-white hover:bg-white/10 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          title="Redo"
        >
          <Redo size={18} />
        </button>
        <div className="w-px h-6 bg-white/10 mx-1"></div>
        <button 
          onClick={onClear}
          className="p-2.5 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors"
          title="Clear Canvas"
        >
          <Trash2 size={18} />
        </button>
        {/* Reset/Restore View Button placed after Clear as requested */}
        <button 
          onClick={onResetView}
          className="p-2.5 text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 rounded-lg transition-colors"
          title="Reset View (还原)"
        >
          <RefreshCcw size={18} />
        </button>
      </div>
    </div>
  );
};
