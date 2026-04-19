import { useRef, useEffect } from 'react';

interface LiveGraphProps {
  data: number[];
  maxPoints?: number;
  height?: number;
  color?: string;
  label?: string;
  unit?: string;
  formatValue?: (v: number) => string;
}

export function LiveGraph({ 
  data, 
  maxPoints = 60, 
  height = 60, 
  color = '#818cf8', 
  label = '',
  unit = '',
  formatValue
}: LiveGraphProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    const padding = { top: 18, bottom: 4, left: 0, right: 0 };
    const graphW = w - padding.left - padding.right;
    const graphH = h - padding.top - padding.bottom;

    // Clear
    ctx.clearRect(0, 0, w, h);

    if (data.length < 2) return;

    // Determine scale
    const visibleData = data.slice(-maxPoints);
    const maxVal = Math.max(...visibleData, 1);
    const latestVal = visibleData[visibleData.length - 1];

    // Draw label + value
    ctx.font = '600 10px Outfit, sans-serif';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.8)';
    ctx.textBaseline = 'top';
    ctx.fillText(label, padding.left, 2);

    const displayVal = formatValue ? formatValue(latestVal) : `${latestVal}${unit}`;
    ctx.fillStyle = color;
    ctx.textAlign = 'right';
    ctx.fillText(displayVal, w - padding.right, 2);
    ctx.textAlign = 'left';

    // Build path
    const stepX = graphW / (maxPoints - 1);
    const offsetStart = (maxPoints - visibleData.length) * stepX;

    ctx.beginPath();
    visibleData.forEach((val, i) => {
      const x = padding.left + offsetStart + i * stepX;
      const y = padding.top + graphH - (val / maxVal) * graphH;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });

    // Stroke the line
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Fill gradient under the line
    const lastX = padding.left + offsetStart + (visibleData.length - 1) * stepX;
    const firstX = padding.left + offsetStart;
    ctx.lineTo(lastX, padding.top + graphH);
    ctx.lineTo(firstX, padding.top + graphH);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, padding.top, 0, padding.top + graphH);
    grad.addColorStop(0, color + '30');
    grad.addColorStop(1, color + '05');
    ctx.fillStyle = grad;
    ctx.fill();

  }, [data, maxPoints, height, color, label, unit, formatValue]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: `${height}px`, display: 'block' }}
    />
  );
}
