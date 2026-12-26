import React, { useEffect, useRef, useState } from 'react';
import { Download, Grid3X3, RotateCcw, Save, Trash2 } from 'lucide-react';
import type { SavedSketch } from '../lib/types';
import { createId } from '../lib/crypto';
import { formatDateTimeID } from '../lib/format';

interface TacticalSketchProps {
  sketches: SavedSketch[];
  onSaveSketch: (sketch: SavedSketch) => void;
  onDeleteSketch: (id: string) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

const COLORS = [
  { label: 'Emas', value: '#d4af37' },
  { label: 'Putih', value: '#f4f1ea' },
  { label: 'Merah', value: '#f04438' },
  { label: 'Biru', value: '#38bdf8' },
  { label: 'Hijau', value: '#47cd89' },
];

export const TacticalSketch: React.FC<TacticalSketchProps> = ({
  sketches,
  onSaveSketch,
  onDeleteSketch,
  onToast,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const historyRef = useRef<string[]>([]);

  const [color, setColor] = useState('#d4af37');
  const [lineWidth, setLineWidth] = useState(3);
  const [showRadarGrid, setShowRadarGrid] = useState(true);
  const [title, setTitle] = useState('');

  const drawBackground = (ctx: CanvasRenderingContext2D, w: number, h: number, withGrid: boolean) => {
    ctx.fillStyle = '#09172e';
    ctx.fillRect(0, 0, w, h);

    if (!withGrid) return;

    ctx.save();
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.14)';
    ctx.lineWidth = 1;

    const step = 40;
    for (let x = step; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = step; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Concentric radar rings
    const cx = w / 2;
    const cy = h / 2;
    const maxR = Math.min(w, h) * 0.44;
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.25)';
    for (let i = 1; i <= 4; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy, (maxR * i) / 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Crosshairs
    ctx.beginPath();
    ctx.moveTo(cx - maxR - 14, cy);
    ctx.lineTo(cx + maxR + 14, cy);
    ctx.moveTo(cx, cy - maxR - 14);
    ctx.lineTo(cx, cy + maxR + 14);
    ctx.stroke();

    // Cardinal markers
    ctx.fillStyle = 'rgba(212, 175, 55, 0.6)';
    ctx.font = '600 11px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('U (000)', cx, cy - maxR - 4);
    ctx.fillText('S (180)', cx, cy + maxR + 14);
    ctx.textAlign = 'left';
    ctx.fillText('T (090)', cx + maxR + 4, cy + 4);
    ctx.textAlign = 'right';
    ctx.fillText('B (270)', cx - maxR - 4, cy + 4);

    ctx.restore();
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const currentSnapshot = historyRef.current[historyRef.current.length - 1];
    if (!currentSnapshot) {
      drawBackground(ctx, canvas.width, canvas.height, showRadarGrid);
    } else {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
      };
      img.src = currentSnapshot;
    }
  }, [showRadarGrid]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    canvas.setPointerCapture(e.pointerId);
    historyRef.current.push(canvas.toDataURL('image/png'));
    if (historyRef.current.length > 20) historyRef.current.shift();

    const p = getPoint(e);
    drawingRef.current = true;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = e.pointerType === 'pen' ? lineWidth * Math.max(0.6, e.pressure * 1.4) : lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const p = getPoint(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const last = historyRef.current.pop();
    if (!last) {
      drawBackground(ctx, canvas.width, canvas.height, showRadarGrid);
      return;
    }
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
    };
    img.src = last;
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    historyRef.current = [];
    drawBackground(ctx, canvas.width, canvas.height, showRadarGrid);
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    onSaveSketch({
      id: createId('sk'),
      title: title.trim() || `Sketsa Sektor ${sketches.length + 1}`,
      dataUrl,
      createdAt: new Date().toISOString(),
    });
    setTitle('');
    onToast('success', 'Sketsa taktis disimpan ke penyimpanan lokal.');
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `sketsa-taktis-lek-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="space-y-4">
      <div className="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3
              className="font-display text-2xl font-bold tracking-wide"
              style={{ color: 'var(--text-primary)' }}
            >
              Sketsa Taktis (Sentuh / Mouse / Stylus)
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Gambarkan sektor radar, posisi antena, atau skema jaringan langsung di kanvas.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              historyRef.current = [];
              setShowRadarGrid((v) => !v);
            }}
            className="min-h-[40px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            style={{
              borderColor: showRadarGrid ? 'var(--accent-gold)' : 'var(--border-subtle)',
              color: showRadarGrid ? 'var(--accent-gold)' : 'var(--text-secondary)',
              backgroundColor: showRadarGrid ? 'var(--accent-gold-soft)' : 'transparent',
            }}
          >
            <Grid3X3 className="w-4 h-4" />
            <span>{showRadarGrid ? 'Grid Radar: Aktif' : 'Grid Radar: Mati'}</span>
          </button>
        </div>

        {/* Drawing Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                aria-label={`Warna ${c.label}`}
                onClick={() => setColor(c.value)}
                className="w-8 h-8 rounded-full border-2 transition-transform"
                style={{
                  backgroundColor: c.value,
                  borderColor: color === c.value ? '#ffffff' : 'transparent',
                  transform: color === c.value ? 'scale(1.12)' : 'scale(1)',
                }}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {[2, 4, 7].map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setLineWidth(w)}
                className="min-h-[36px] px-3 rounded-lg border text-xs font-mono-tabular"
                style={{
                  borderColor: lineWidth === w ? 'var(--accent-gold)' : 'var(--border-subtle)',
                  color: lineWidth === w ? 'var(--accent-gold)' : 'var(--text-secondary)',
                }}
              >
                {w}px
              </button>
            ))}
            <button
              type="button"
              onClick={handleUndo}
              aria-label="Urungkan"
              className="min-h-[36px] px-3 rounded-lg border text-xs inline-flex items-center gap-1"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="min-h-[36px] px-3 rounded-lg border text-xs"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--danger)' }}
            >
              Bersihkan
            </button>
          </div>
        </div>

        {/* Canvas */}
        <div
          className="rounded-xl overflow-hidden border"
          style={{ borderColor: 'var(--border-accent)' }}
        >
          <canvas
            ref={canvasRef}
            width={900}
            height={520}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="w-full h-auto block cursor-crosshair touch-none"
          />
        </div>

        {/* Save / Export */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Nama sketsa (mis. Sektor Radar Utara)..."
            className="input-field flex-1 min-h-[42px] px-4 rounded-xl text-sm"
          />
          <button
            type="button"
            onClick={handleSave}
            className="btn-gold min-h-[42px] px-5 rounded-xl text-xs inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            <span>Simpan Lokal</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="min-h-[42px] px-4 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            <Download className="w-4 h-4" />
            <span>Unduh PNG</span>
          </button>
        </div>
      </div>

      {/* Saved Sketches Gallery */}
      {sketches.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {sketches.map((sk) => (
            <div key={sk.id} className="surface-card rounded-2xl overflow-hidden flex flex-col">
              <img
                src={sk.dataUrl}
                alt={sk.title}
                className="w-full aspect-[16/9] object-cover bg-[#09172e]"
              />
              <div className="p-3.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                    {sk.title}
                  </p>
                  <p className="text-[11px] font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                    {formatDateTimeID(sk.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteSketch(sk.id)}
                  aria-label="Hapus sketsa"
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:opacity-75"
                  style={{ color: 'var(--danger)' }}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
