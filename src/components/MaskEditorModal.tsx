import React, { useRef, useState, useEffect } from 'react';
import { Brush, Eraser, Undo2, Redo2, RotateCcw, Check, X, Sliders, Wand2, Eye } from 'lucide-react';
import { generateFabricMask, loadOriginalImage } from '../services/colourEngine';

interface MaskEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string;
  onApplyMask: (customMask: Uint8Array) => void;
}

export const MaskEditorModal: React.FC<MaskEditorModalProps> = ({
  isOpen,
  onClose,
  imageUrl,
  onApplyMask,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<'brush' | 'eraser'>('brush');
  const [brushSize, setBrushSize] = useState(25);
  const [isDrawing, setIsDrawing] = useState(false);
  const [showOverlay, setShowOverlay] = useState(true);
  const [history, setHistory] = useState<ImageData[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [imageLoaded, setImageLoaded] = useState(false);

  // Initialize canvas with image and default mask
  useEffect(() => {
    if (!isOpen || !imageUrl) return;

    let isMounted = true;

    async function init() {
      try {
        const { img, canvas: origCanvas, imageData } = await loadOriginalImage(imageUrl);
        if (!isMounted || !canvasRef.current) return;

        const canvas = canvasRef.current;
        canvas.width = origCanvas.width;
        canvas.height = origCanvas.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Draw original image
        ctx.drawImage(img, 0, 0);

        // Generate initial mask overlay
        const seg = generateFabricMask(imageData, true, 45);
        const overlayData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        
        // Highlight fabric in semi-transparent red overlay
        for (let i = 0; i < seg.mask.length; i++) {
          if (seg.mask[i] === 1) {
            const idx = i * 4;
            overlayData.data[idx] = Math.min(255, overlayData.data[idx] + 80); // Red tint
            overlayData.data[idx + 1] = Math.max(0, overlayData.data[idx + 1] - 40);
            overlayData.data[idx + 2] = Math.max(0, overlayData.data[idx + 2] - 40);
          }
        }
        ctx.putImageData(overlayData, 0, 0);

        const initialSnapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
        setHistory([initialSnapshot]);
        setHistoryIndex(0);
        setImageLoaded(true);
      } catch (e) {
        console.error('Failed to init mask canvas:', e);
      }
    }

    init();

    return () => {
      isMounted = false;
    };
  }, [isOpen, imageUrl]);

  if (!isOpen) return null;

  const pushHistory = (data: ImageData) => {
    const updated = history.slice(0, historyIndex + 1);
    if (updated.length >= 30) updated.shift();
    updated.push(data);
    setHistory(updated);
    setHistoryIndex(updated.length - 1);
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) ctx.putImageData(history[newIndex], 0, 0);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1;
      setHistoryIndex(newIndex);
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) ctx.putImageData(history[newIndex], 0, 0);
    }
  };

  // Drawing handlers
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDrawing(true);
    draw(e);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing && e.type !== 'mousedown') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, brushSize, 0, Math.PI * 2);

    if (tool === 'brush') {
      // Paint red mask overlay
      ctx.fillStyle = 'rgba(230, 40, 40, 0.45)';
      ctx.fill();
    } else {
      // Eraser: restore original pixels from image
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,1)';
      ctx.fill();
    }
    ctx.restore();
  };

  const stopDrawing = () => {
    if (isDrawing && canvasRef.current) {
      setIsDrawing(false);
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) {
        const snap = ctx.getImageData(0, 0, canvasRef.current.width, canvasRef.current.height);
        pushHistory(snap);
      }
    }
  };

  // Run automatic segmentation again
  const handleAutoSegment = async () => {
    try {
      const { img, canvas: origCanvas, imageData } = await loadOriginalImage(imageUrl);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(img, 0, 0);
      const seg = generateFabricMask(imageData, true, 45);
      const overlayData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < seg.mask.length; i++) {
        if (seg.mask[i] === 1) {
          const idx = i * 4;
          overlayData.data[idx] = Math.min(255, overlayData.data[idx] + 80);
          overlayData.data[idx + 1] = Math.max(0, overlayData.data[idx + 1] - 40);
          overlayData.data[idx + 2] = Math.max(0, overlayData.data[idx + 2] - 40);
        }
      }
      ctx.putImageData(overlayData, 0, 0);
      pushHistory(ctx.getImageData(0, 0, canvas.width, canvas.height));
    } catch (e) {
      console.error(e);
    }
  };

  // Convert canvas red pixels to binary mask and apply
  const handleApply = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const mask = new Uint8Array(canvas.width * canvas.height);

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      // Mark as fabric if red tint exceeds threshold
      mask[i / 4] = (r > g + 25 && a > 50) ? 1 : 0;
    }

    onApplyMask(mask);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 select-none animate-fadeIn">
      <div className="bg-[#FAF5EE] rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-[#C9A24B] shadow-2xl">
        
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#4A1020] text-[#FAF5EE] flex items-center justify-between border-b border-[#C9A24B]/30">
          <div>
            <h3 className="font-serif text-base font-bold text-[#E3C77E] flex items-center space-x-2">
              <Brush className="w-4 h-4 text-[#C9A24B]" />
              <span>Fabric Mask Editor</span>
            </h3>
            <p className="text-[11px] text-[#E4D3B0]/80">
              Paint to add fabric (Brush) or protect gold zari & borders (Eraser)
            </p>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-[#E3C77E] hover:bg-[#380C16]">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Informational Guidance Note */}
        <div className="px-5 py-2 bg-amber-50 border-b border-amber-200 text-xs text-amber-900 flex items-center justify-between">
          <p>
            💡 <strong>Tip:</strong> Ordinary colour segmentation may struggle where maroon fabric and gold embroidery overlap. Use the eraser to protect gold zari buttas from recolouring.
          </p>
          <button
            onClick={handleAutoSegment}
            className="ml-3 px-2.5 py-1 rounded-md bg-[#4A1020] text-[#E3C77E] text-[11px] font-semibold whitespace-nowrap flex items-center space-x-1"
          >
            <Wand2 className="w-3 h-3" />
            <span>Try Auto-Segmentation</span>
          </button>
        </div>

        {/* Toolbar */}
        <div className="px-5 py-2.5 bg-[#F5EBDD] border-b border-[#E4D3B0] flex flex-wrap items-center justify-between gap-3 text-xs">
          
          {/* Tools: Brush vs Eraser */}
          <div className="flex items-center space-x-1.5">
            <button
              onClick={() => setTool('brush')}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center space-x-1.5 transition-colors ${
                tool === 'brush' ? 'bg-[#4A1020] text-[#E3C77E]' : 'bg-[#FAF5EE] text-[#4A1020] border border-[#E4D3B0]'
              }`}
            >
              <Brush className="w-3.5 h-3.5" />
              <span>Paint Fabric (Add)</span>
            </button>

            <button
              onClick={() => setTool('eraser')}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center space-x-1.5 transition-colors ${
                tool === 'eraser' ? 'bg-[#4A1020] text-[#E3C77E]' : 'bg-[#FAF5EE] text-[#4A1020] border border-[#E4D3B0]'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Erase / Protect Zari</span>
            </button>
          </div>

          {/* Brush Size Slider */}
          <div className="flex items-center space-x-2">
            <span className="text-[#7A6656] font-medium">Size:</span>
            <input
              type="range"
              min="5"
              max="70"
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="w-24 accent-[#C9A24B] cursor-pointer"
            />
            <span className="font-mono text-[11px] text-[#4A1020]">{brushSize}px</span>
          </div>

          {/* Undo / Redo */}
          <div className="flex items-center space-x-1">
            <button
              onClick={handleUndo}
              disabled={historyIndex <= 0}
              className="p-1.5 rounded-md bg-[#FAF5EE] border border-[#E4D3B0] text-[#4A1020] disabled:opacity-40"
              title="Undo"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={handleRedo}
              disabled={historyIndex >= history.length - 1}
              className="p-1.5 rounded-md bg-[#FAF5EE] border border-[#E4D3B0] text-[#4A1020] disabled:opacity-40"
              title="Redo"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

        </div>

        {/* Canvas Workspace Viewport */}
        <div className="flex-1 bg-[#2B1A14]/10 p-4 overflow-auto flex items-center justify-center min-h-[380px]">
          <canvas
            ref={canvasRef}
            onMouseDown={startDrawing}
            onMouseMove={draw}
            onMouseUp={stopDrawing}
            onMouseLeave={stopDrawing}
            className="max-h-[55vh] w-auto rounded-lg shadow-lg border border-[#E4D3B0] cursor-crosshair bg-white"
          />
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3 bg-[#F5EBDD] border-t border-[#E4D3B0] flex items-center justify-between">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#E4D3B0] text-[#7A6656] hover:bg-white text-xs font-semibold"
          >
            Cancel
          </button>

          <button
            onClick={handleApply}
            className="px-5 py-2 rounded-xl bg-[#4A1020] text-[#E3C77E] hover:bg-[#551325] text-xs font-bold flex items-center space-x-1.5 shadow"
          >
            <Check className="w-4 h-4" />
            <span>Apply Mask to Colour Studio</span>
          </button>
        </div>

      </div>
    </div>
  );
};
