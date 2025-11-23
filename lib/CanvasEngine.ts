
import { DrawingAction, Point, ToolType, CanvasTransform, EngineState } from '../types';

// Constants
const PAPER_WIDTH = 1400;
const PAPER_HEIGHT = Math.floor(1400 * (9 / 16));
const GAP_TOLERANCE = 20;

type ChangeListener = (state: EngineState) => void;

export class CanvasEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private listeners: ChangeListener[] = [];
  private animationFrameId: number | null = null;

  // State
  private actions: DrawingAction[] = [];
  private redoStack: DrawingAction[] = [];
  private currentAction: DrawingAction | null = null;
  
  private transform: CanvasTransform = { x: 0, y: 0, scale: 0.85, rotation: 0 };
  private viewportSize = { width: window.innerWidth, height: window.innerHeight };
  
  private currentTool: ToolType = 'pen';
  private currentColor: string = '#1e293b';
  private lineWidth: number = 3;
  
  // Interaction State
  private isPanning = false;
  private isFilling = false;
  private isSpacePressed = false;
  private lastPointerPos: Point | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not get 2D context');
    this.ctx = context;

    this.init();
  }

  private init() {
    // Bind Events
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointerleave', this.handleEndDrawing);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    
    // Start Loop
    this.renderLoop();
  }

  public dispose() {
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointerleave', this.handleEndDrawing);
    if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
  }

  // === Public API ===

  public subscribe(listener: ChangeListener) {
    this.listeners.push(listener);
    this.emitChange(); // Emit initial state
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  public setViewportSize(width: number, height: number) {
    this.viewportSize = { width, height };
    // Canvas resize is handled in render loop usually, or here
    // We handle dpr in render
  }

  public setTool(tool: ToolType) {
    this.currentTool = tool;
    this.updateCursor();
    this.emitChange();
  }

  public setColor(color: string) {
    this.currentColor = color;
    this.updateCursor();
    this.emitChange();
  }

  public setLineWidth(width: number) {
    this.lineWidth = width;
    this.updateCursor();
    this.emitChange();
  }

  public setSpacePressed(pressed: boolean) {
    this.isSpacePressed = pressed;
    this.updateCursor();
  }

  public undo() {
    if (this.actions.length === 0) return;
    const last = this.actions[this.actions.length - 1];
    this.redoStack.push(last);
    this.actions.pop();
    this.emitChange();
  }

  public redo() {
    if (this.redoStack.length === 0) return;
    const last = this.redoStack.pop();
    if (last) this.actions.push(last);
    this.emitChange();
  }

  public clear() {
    this.actions = [];
    this.redoStack = [];
    this.emitChange();
  }

  public resetView() {
    this.transform = { x: 0, y: 0, scale: 0.85, rotation: 0 };
    this.emitChange();
  }

  public zoom(delta: number) {
    this.transform.scale = Math.max(0.1, Math.min(5, this.transform.scale + delta));
    this.emitChange();
  }

  public rotate(deg: number) {
    const rad = deg * (Math.PI / 180);
    this.transform.rotation += rad;
    this.emitChange();
  }

  public getActionState(): EngineState {
    return {
      currentTool: this.currentTool,
      currentColor: this.currentColor,
      lineWidth: this.lineWidth,
      canUndo: this.actions.length > 0,
      canRedo: this.redoStack.length > 0,
      transform: { ...this.transform },
      isPanning: this.isPanning
    };
  }

  // === Internal Logic ===

  private emitChange() {
    const state = this.getActionState();
    this.listeners.forEach(l => l(state));
  }

  private updateCursor() {
    const t = this.currentTool;
    let cursor = 'default';

    if (this.isFilling) {
        cursor = 'wait';
    } else if (this.isPanning || t === 'hand' || this.isSpacePressed) {
        cursor = this.isPanning ? 'grabbing' : 'grab';
    } else if (t === 'bucket') {
        cursor = 'crosshair';
    } else if (t === 'pen') {
        const svg = this.getCursorSVG('pen', this.lineWidth, this.currentColor);
        cursor = `url('${svg}') 0 24, crosshair`;
    } else if (t === 'eraser') {
        const svg = this.getCursorSVG('eraser', this.lineWidth * 2, '#000');
        cursor = `url('${svg}') 16 16, crosshair`;
    } else {
        cursor = 'crosshair';
    }

    this.canvas.style.cursor = cursor;
  }

  private getCursorSVG(type: 'pen' | 'eraser', size: number, color: string) {
    if (type === 'pen') {
      return `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24"><path fill="${encodeURIComponent(color)}" d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>`;
    }
    return `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="${size * 2 + 10}" height="${size * 2 + 10}" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" stroke="black" stroke-width="4" fill="white" opacity="0.8"/></svg>`;
  }

  // === Transformations ===

  private toWorld(screenX: number, screenY: number): Point {
    const cx = this.viewportSize.width / 2;
    const cy = this.viewportSize.height / 2;
    let x = screenX - cx;
    let y = screenY - cy;
    
    x -= this.transform.x;
    y -= this.transform.y;
    
    const rad = -this.transform.rotation;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    
    let rx = x * cos - y * sin;
    let ry = x * sin + y * cos;
    
    const wx = rx / this.transform.scale;
    const wy = ry / this.transform.scale;
    
    return { x: wx, y: wy };
  }

  // === Event Handlers ===

  private handlePointerDown = (e: PointerEvent) => {
    this.canvas.setPointerCapture(e.pointerId);
    
    // Panning logic
    if (this.currentTool === 'hand' || this.isSpacePressed || e.button === 1) {
      this.isPanning = true;
      this.lastPointerPos = { x: e.clientX, y: e.clientY };
      this.updateCursor();
      this.emitChange();
      return;
    }

    if (e.buttons !== 1) return;

    const point = this.toWorld(e.clientX, e.clientY);

    if (this.currentTool === 'bucket') {
        this.performFloodFill(point.x, point.y);
    } else {
        const id = Date.now().toString();
        this.currentAction = {
            id,
            tool: this.currentTool,
            points: [point],
            startPoint: point,
            endPoint: point,
            color: this.currentColor,
            width: this.lineWidth,
        };
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    // Pan
    if (this.isPanning && this.lastPointerPos) {
      const dx = e.clientX - this.lastPointerPos.x;
      const dy = e.clientY - this.lastPointerPos.y;
      this.transform.x += dx;
      this.transform.y += dy;
      this.lastPointerPos = { x: e.clientX, y: e.clientY };
      this.emitChange();
      return;
    }

    // Draw
    if (this.currentAction) {
        const point = this.toWorld(e.clientX, e.clientY);
        if (this.currentTool === 'pen' || this.currentTool === 'eraser') {
            this.currentAction.points.push(point);
        } else {
            this.currentAction.endPoint = point;
        }
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    this.canvas.releasePointerCapture(e.pointerId);
    if (this.isPanning) {
      this.isPanning = false;
      this.lastPointerPos = null;
      this.updateCursor();
      this.emitChange();
    } else {
      this.handleEndDrawing();
    }
  };

  private handleEndDrawing = () => {
    if (this.currentAction) {
        this.actions.push(this.currentAction);
        this.redoStack = [];
        this.currentAction = null;
        this.emitChange();
    }
  };

  // === Rendering ===

  private renderLoop = () => {
    this.render();
    this.animationFrameId = requestAnimationFrame(this.renderLoop);
  };

  private render() {
    const dpr = window.devicePixelRatio || 1;
    
    // Resize canvas if needed to match viewport
    if (this.canvas.width !== this.viewportSize.width * dpr || 
        this.canvas.height !== this.viewportSize.height * dpr) {
        this.canvas.width = this.viewportSize.width * dpr;
        this.canvas.height = this.viewportSize.height * dpr;
    }
    
    this.ctx.resetTransform();
    this.ctx.scale(dpr, dpr);
    this.ctx.clearRect(0, 0, this.viewportSize.width, this.viewportSize.height);

    // Camera Transform
    this.ctx.save();
    this.ctx.translate(this.viewportSize.width / 2, this.viewportSize.height / 2);
    this.ctx.translate(this.transform.x, this.transform.y);
    this.ctx.rotate(this.transform.rotation);
    this.ctx.scale(this.transform.scale, this.transform.scale);

    // Paper Background
    this.ctx.save();
    this.ctx.shadowColor = 'rgba(0,0,0,0.5)';
    this.ctx.shadowBlur = 40;
    this.ctx.shadowOffsetY = 10;
    this.ctx.fillStyle = '#ffffff';
    this.ctx.fillRect(-PAPER_WIDTH / 2, -PAPER_HEIGHT / 2, PAPER_WIDTH, PAPER_HEIGHT);
    this.ctx.restore();

    // Clip to Paper
    this.ctx.beginPath();
    this.ctx.rect(-PAPER_WIDTH / 2, -PAPER_HEIGHT / 2, PAPER_WIDTH, PAPER_HEIGHT);
    this.ctx.clip();

    // Draw History
    this.actions.forEach(action => this.drawAction(this.ctx, action));
    
    // Draw Current Action
    if (this.currentAction) {
        this.drawAction(this.ctx, this.currentAction);
    }

    this.ctx.restore();
  }

  private drawAction(ctx: CanvasRenderingContext2D, action: DrawingAction) {
    if (action.tool === 'bucket' && action.image) {
        const img = new Image();
        img.src = action.image;
        if (img.complete) {
            ctx.drawImage(img, -PAPER_WIDTH/2, -PAPER_HEIGHT/2, PAPER_WIDTH, PAPER_HEIGHT);
        } else {
             // Simple trick: if it's not loaded, it won't draw this frame. 
             // Once loaded, next frame picks it up. 
        }
        return;
    }

    ctx.beginPath();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (action.tool === 'eraser') {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = action.width * 2;
    } else {
        ctx.strokeStyle = action.color;
        ctx.lineWidth = action.width;
    }

    if (action.tool === 'pen' || action.tool === 'eraser') {
        if (action.points.length < 2) return;
        ctx.moveTo(action.points[0].x, action.points[0].y);
        for (let i = 1; i < action.points.length - 1; i++) {
            const p1 = action.points[i];
            const p2 = action.points[i + 1];
            const midX = (p1.x + p2.x) / 2;
            const midY = (p1.y + p2.y) / 2;
            ctx.quadraticCurveTo(p1.x, p1.y, midX, midY);
        }
        const last = action.points[action.points.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.stroke();
    } 
    else if (['line', 'rect', 'circle', 'fish'].includes(action.tool)) {
        if (!action.startPoint || !action.endPoint) return;
        const sx = action.startPoint.x;
        const sy = action.startPoint.y;
        const ex = action.endPoint.x;
        const ey = action.endPoint.y;

        if (action.tool === 'line') {
            ctx.moveTo(sx, sy);
            ctx.lineTo(ex, ey);
            ctx.stroke();
        } else if (action.tool === 'rect') {
            ctx.strokeRect(Math.min(sx, ex), Math.min(sy, ey), Math.abs(sx - ex), Math.abs(sy - ey));
        } else if (action.tool === 'circle') {
            const r = Math.sqrt(Math.pow(ex - sx, 2) + Math.pow(ey - sy, 2));
            ctx.arc(sx, sy, r, 0, Math.PI * 2);
            ctx.stroke();
        } else if (action.tool === 'fish') {
            const w = Math.abs(ex - sx);
            const h = Math.abs(ey - sy);
            const cx = (sx + ex) / 2;
            const cy = (sy + ey) / 2;
            ctx.ellipse(cx, cy, w/2, h/3, 0, 0, Math.PI * 2);
            ctx.stroke();
            // Eye removed
        }
    }
  }

  // === Flood Fill Logic ===

  private async performFloodFill(startX: number, startY: number) {
    if (this.isFilling) return;
    this.isFilling = true;
    this.updateCursor();

    try {
        const offscreen = document.createElement('canvas');
        offscreen.width = PAPER_WIDTH;
        offscreen.height = PAPER_HEIGHT;
        const ctx = offscreen.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        // Init White
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, PAPER_WIDTH, PAPER_HEIGHT);

        // Load Images helper
        const loadImage = (src: string): Promise<HTMLImageElement> => {
            return new Promise((resolve) => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.onerror = () => resolve(img);
                img.src = src;
            });
        };

        // Draw analysis layer
        for (const action of this.actions) {
            if (action.tool === 'bucket' && action.image) {
                const img = await loadImage(action.image);
                const tCan = document.createElement('canvas');
                tCan.width = PAPER_WIDTH; tCan.height = PAPER_HEIGHT;
                const tCtx = tCan.getContext('2d');
                if (tCtx) {
                    tCtx.drawImage(img, 0, 0);
                    tCtx.globalCompositeOperation = 'source-in';
                    tCtx.fillStyle = '#000000';
                    tCtx.fillRect(0, 0, PAPER_WIDTH, PAPER_HEIGHT);
                    ctx.drawImage(tCan, 0, 0);
                }
            } else {
                this.drawVectorForAnalysis(ctx, action);
            }
        }

        // Perform Pixel Walk
        const imgData = ctx.getImageData(0, 0, PAPER_WIDTH, PAPER_HEIGHT);
        const pixels = imgData.data;
        const lx = Math.floor(startX + PAPER_WIDTH / 2);
        const ly = Math.floor(startY + PAPER_HEIGHT / 2);

        if (lx < 0 || lx >= PAPER_WIDTH || ly < 0 || ly >= PAPER_HEIGHT) throw new Error('Out of bounds');
        
        const startIdx = (ly * PAPER_WIDTH + lx) * 4;
        if (pixels[startIdx] < 128) throw new Error('Clicked on line'); // Hit barrier

        const outCanvas = document.createElement('canvas');
        outCanvas.width = PAPER_WIDTH;
        outCanvas.height = PAPER_HEIGHT;
        const outCtx = outCanvas.getContext('2d');
        if(!outCtx) return;
        const outImgData = outCtx.createImageData(PAPER_WIDTH, PAPER_HEIGHT);
        const outData = outImgData.data;

        const stack = [[lx, ly]];
        const visited = new Uint8Array(PAPER_WIDTH * PAPER_HEIGHT);
        
        let hitBoundary = false;

        while (stack.length) {
            const [cx, cy] = stack.pop()!;
            const idx = cy * PAPER_WIDTH + cx;
            if (visited[idx]) continue;
            visited[idx] = 1;

            // Boundary Check: Abort if we touch the edge (unclosed shape or background)
            if (cx <= 0 || cx >= PAPER_WIDTH - 1 || cy <= 0 || cy >= PAPER_HEIGHT - 1) {
                hitBoundary = true;
                break; 
            }

            const outIdx = idx * 4;
            outData[outIdx] = 255; // Mark Red
            outData[outIdx+3] = 255; // Alpha

            const neighbors = [[cx+1, cy], [cx-1, cy], [cx, cy+1], [cx, cy-1]];
            for (const [nx, ny] of neighbors) {
                if (nx >= 0 && nx < PAPER_WIDTH && ny >= 0 && ny < PAPER_HEIGHT) {
                    const nIdx = ny * PAPER_WIDTH + nx;
                    if (!visited[nIdx]) {
                        // Check if White (empty space)
                        if (pixels[nIdx * 4] >= 128) stack.push([nx, ny]);
                    }
                }
            }
        }

        if (hitBoundary) {
            console.warn("Fill aborted: Cannot fill entire canvas or unclosed shape.");
            return; // Exit without creating an action
        }

        outCtx.putImageData(outImgData, 0, 0);

        // Bleed / Dilate
        const finalCanvas = document.createElement('canvas');
        finalCanvas.width = PAPER_WIDTH;
        finalCanvas.height = PAPER_HEIGHT;
        const finalCtx = finalCanvas.getContext('2d');
        if (!finalCtx) return;

        const r = (GAP_TOLERANCE / 2) + 2; 
        // Dilate logic using offsets
        const offsets = [
             [0,0], [r, 0], [-r, 0], [0, r], [0, -r],
             [r*0.7, r*0.7], [-r*0.7, r*0.7], [r*0.7, -r*0.7], [-r*0.7, -r*0.7]
        ];
        
        const tempC = document.createElement('canvas');
        tempC.width = PAPER_WIDTH; tempC.height = PAPER_HEIGHT;
        const tempCtx = tempC.getContext('2d');
        if (!tempCtx) return;
        
        tempCtx.fillStyle = this.currentColor;
        offsets.forEach(([ox, oy]) => tempCtx.drawImage(outCanvas, ox, oy));
        
        tempCtx.globalCompositeOperation = 'source-in';
        tempCtx.fillRect(0, 0, PAPER_WIDTH, PAPER_HEIGHT);
        
        finalCtx.drawImage(tempC, 0, 0);

        const dataURL = finalCanvas.toDataURL('image/png');
        
        this.actions.push({
            id: Date.now().toString(),
            tool: 'bucket',
            points: [],
            color: this.currentColor,
            width: 0,
            image: dataURL
        });
        this.redoStack = [];
        this.emitChange();

    } catch (e) {
        console.log("Fill aborted", e);
    } finally {
        this.isFilling = false;
        this.updateCursor();
    }
  }

  private drawVectorForAnalysis(ctx: CanvasRenderingContext2D, action: DrawingAction) {
    ctx.beginPath();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const isEraser = action.tool === 'eraser';
    ctx.strokeStyle = isEraser ? '#ffffff' : '#000000';
    ctx.lineWidth = isEraser ? action.width * 2 : action.width + GAP_TOLERANCE;
    
    const cx = PAPER_WIDTH/2;
    const cy = PAPER_HEIGHT/2;
    // Offset adjustments since analysis happens in PAPER space (0 to WIDTH) 
    // but actions are stored in PAPER CENTER space (-WIDTH/2 to WIDTH/2)

    if (action.tool === 'pen' || action.tool === 'eraser') {
        if(action.points.length < 2) return;
        ctx.moveTo(action.points[0].x + cx, action.points[0].y + cy);
        for(let i=1; i<action.points.length-1; i++){
            const p1 = action.points[i]; const p2 = action.points[i+1];
            ctx.quadraticCurveTo(p1.x + cx, p1.y + cy, (p1.x+p2.x)/2 + cx, (p1.y+p2.y)/2 + cy);
        }
        const l = action.points[action.points.length-1];
        ctx.lineTo(l.x+cx, l.y+cy);
        ctx.stroke();
    } else if (['line', 'rect', 'circle', 'fish'].includes(action.tool)) {
        if(!action.startPoint || !action.endPoint) return;
        const sx = action.startPoint.x + cx; const sy = action.startPoint.y + cy;
        const ex = action.endPoint.x + cx; const ey = action.endPoint.y + cy;

        if (action.tool === 'line') {
            ctx.moveTo(sx, sy); ctx.lineTo(ex, ey);
        } else if (action.tool === 'rect') {
            ctx.rect(Math.min(sx, ex), Math.min(sy, ey), Math.abs(sx-ex), Math.abs(sy-ey));
        } else if (action.tool === 'circle') {
            const r = Math.sqrt(Math.pow(ex-sx,2)+Math.pow(ey-sy,2));
            ctx.arc(sx, sy, r, 0, Math.PI*2);
        } else if (action.tool === 'fish') {
            const w = Math.abs(ex-sx); const h = Math.abs(ey-sy);
            ctx.ellipse((sx+ex)/2, (sy+ey)/2, w/2, h/3, 0, 0, Math.PI*2);
        }
        ctx.stroke();
    }
  }
}
