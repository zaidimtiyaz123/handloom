import React, { useState, useRef, useEffect } from 'react';
import { Flower2, X, Download, Sliders, RefreshCw } from 'lucide-react';
import { TraditionalMotif } from '../types';

interface PatternTilingModalProps {
  isOpen: boolean;
  onClose: () => void;
  motif: TraditionalMotif | null;
  baseColorHex: string;
}

export const PatternTilingModal: React.FC<PatternTilingModalProps> = ({
  isOpen,
  onClose,
  motif,
  baseColorHex,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [repeatMode, setRepeatMode] = useState<'seamless' | 'mirror' | 'half-drop' | 'brick'>('seamless');
  const [scale, setScale] = useState(48); // tile size in px
  const [spacing, setSpacing] = useState(16);
  const [zariLuster, setZariLuster] = useState(true);

  useEffect(() => {
    if (!isOpen || !motif || !canvasRef.current) return;

    const canvas = canvasRef.current;
    canvas.width = 600;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Fill background fabric
    ctx.fillStyle = baseColorHex || '#722F37';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Create motif path
    const path2D = new Path2D(motif.svgPath);
    const cellSize = scale + spacing;
    const cols = Math.ceil(canvas.width / cellSize) + 2;
    const rows = Math.ceil(canvas.height / cellSize) + 2;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.save();

        let posX = c * cellSize;
        let posY = r * cellSize;

        if (repeatMode === 'half-drop' && c % 2 === 1) {
          posY += cellSize / 2;
        } else if (repeatMode === 'brick' && r % 2 === 1) {
          posX += cellSize / 2;
        }

        ctx.translate(posX, posY);

        if (repeatMode === 'mirror') {
          const flipX = c % 2 === 1 ? -1 : 1;
          const flipY = r % 2 === 1 ? -1 : 1;
          ctx.scale(flipX, flipY);
        }

        // Scale motif to fit tile
        const svgScale = scale / 24;
        ctx.scale(svgScale, svgScale);

        // Gold Zari fill
        if (zariLuster) {
          const goldGrad = ctx.createLinearGradient(0, 0, 24, 24);
          goldGrad.addColorStop(0, '#E3C77E');
          goldGrad.addColorStop(0.5, '#C9A24B');
          goldGrad.addColorStop(1, '#9E782F');
          ctx.fillStyle = goldGrad;
        } else {
          ctx.fillStyle = '#C9A24B';
        }

        ctx.fill(path2D);
        ctx.restore();
      }
    }
  }, [isOpen, motif, baseColorHex, repeatMode, scale, spacing, zariLuster]);

  if (!isOpen || !motif) return null;

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const a = document.createElement('a');
    a.href = canvasRef.current.toDataURL('image/png');
    a.download = `handloom-pattern-${motif.id}-${repeatMode}.png`;
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 select-none animate-fadeIn">
      <div className="bg-[#FAF5EE] rounded-2xl max-w-3xl w-full flex flex-col overflow-hidden border border-[#C9A24B] shadow-2xl">
        
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#4A1020] text-[#FAF5EE] flex items-center justify-between border-b border-[#C9A24B]/30">
          <div>
            <h3 className="font-serif text-base font-bold text-[#E3C77E] flex items-center space-x-2">
              <Flower2 className="w-4 h-4 text-[#C9A24B]" />
              <span>Pattern Tiling Tool &bull; {motif.name}</span>
            </h3>
            <p className="text-[11px] text-[#E4D3B0]/80">
              Generate seamless Jacquard extra-warp weave repeats
            </p>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-[#E3C77E] hover:bg-[#380C16]">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Controls */}
        <div className="p-4 bg-[#F5EBDD] border-b border-[#E4D3B0] flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Repeat Mode */}
          <div className="flex items-center space-x-1.5">
            <span className="text-[#7A6656] font-medium">Repeat:</span>
            {(['seamless', 'mirror', 'half-drop', 'brick'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setRepeatMode(m)}
                className={`px-2.5 py-1 rounded capitalize font-medium ${
                  repeatMode === m
                    ? 'bg-[#4A1020] text-[#E3C77E]'
                    : 'bg-[#FAF5EE] text-[#4A1020] border border-[#E4D3B0]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {/* Scale Slider */}
          <div className="flex items-center space-x-2">
            <span className="text-[#7A6656] font-medium">Scale:</span>
            <input
              type="range"
              min="24"
              max="96"
              value={scale}
              onChange={(e) => setScale(Number(e.target.value))}
              className="w-20 accent-[#C9A24B] cursor-pointer"
            />
          </div>

          {/* Spacing Slider */}
          <div className="flex items-center space-x-2">
            <span className="text-[#7A6656] font-medium">Spacing:</span>
            <input
              type="range"
              min="4"
              max="40"
              value={spacing}
              onChange={(e) => setSpacing(Number(e.target.value))}
              className="w-20 accent-[#C9A24B] cursor-pointer"
            />
          </div>

          {/* Zari Luster Toggle */}
          <label className="flex items-center space-x-1.5 cursor-pointer font-medium text-[#4A1020]">
            <input
              type="checkbox"
              checked={zariLuster}
              onChange={(e) => setZariLuster(e.target.checked)}
              className="rounded accent-[#C9A24B]"
            />
            <span>Zari Sheen</span>
          </label>
        </div>

        {/* Canvas Preview Area */}
        <div className="p-4 bg-[#EFE6D8] flex items-center justify-center">
          <canvas
            ref={canvasRef}
            className="rounded-xl shadow-md border border-[#E4D3B0] max-h-[380px] w-auto"
          />
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#F5EBDD] border-t border-[#E4D3B0] flex items-center justify-between">
          <p className="text-xs text-[#7A6656]">
            Pattern repeats dynamically simulated on HTML5 Canvas.
          </p>

          <button
            onClick={handleDownload}
            className="px-4 py-2 rounded-xl bg-[#4A1020] text-[#FAF5EE] hover:bg-[#551325] text-xs font-bold flex items-center space-x-1.5 shadow"
          >
            <Download className="w-4 h-4 text-[#E3C77E]" />
            <span>Download High-Res Tile (PNG)</span>
          </button>
        </div>

      </div>
    </div>
  );
};
