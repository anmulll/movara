import { Button } from '@/components/ui/button';
import { Eraser, PenTool } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export function SignaturePad({
    value,
    onChange,
    label = 'Tanda Tangan Digital Pelanggan (e-BAST)',
}: {
    value: string;
    onChange: (dataUrl: string) => void;
    label?: string;
}) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [drawing, setDrawing] = useState(false);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#18181b';
    }, []);

    const getPos = (e: React.MouseEvent | React.TouchEvent) => {
        const canvas = canvasRef.current!;
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        if ('touches' in e && e.touches.length > 0) {
            return {
                x: (e.touches[0].clientX - rect.left) * scaleX,
                y: (e.touches[0].clientY - rect.top) * scaleY,
            };
        }
        const me = e as React.MouseEvent;
        return {
            x: (me.clientX - rect.left) * scaleX,
            y: (me.clientY - rect.top) * scaleY,
        };
    };

    const startDraw = (e: React.MouseEvent | React.TouchEvent) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const pos = getPos(e);
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);
        setDrawing(true);
    };

    const draw = (e: React.MouseEvent | React.TouchEvent) => {
        if (!drawing) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const pos = getPos(e);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
    };

    const endDraw = () => {
        if (!drawing) return;
        setDrawing(false);
        const canvas = canvasRef.current;
        if (canvas) {
            onChange(canvas.toDataURL('image/png'));
        }
    };

    const clear = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        onChange('');
    };

    return (
        <div className="space-y-1.5">
            <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-sm font-medium">
                    <PenTool className="size-3.5 text-muted-foreground" />
                    {label}
                </span>
                {value && (
                    <Button type="button" size="sm" variant="ghost" className="h-7 rounded-lg px-2 text-xs" onClick={clear}>
                        <Eraser className="mr-1 size-3" />
                        Hapus
                    </Button>
                )}
            </div>
            <div className="relative overflow-hidden rounded-xl border border-dashed bg-white">
                <canvas
                    ref={canvasRef}
                    width={520}
                    height={140}
                    className="h-32 w-full cursor-crosshair touch-none"
                    onMouseDown={startDraw}
                    onMouseMove={draw}
                    onMouseUp={endDraw}
                    onMouseLeave={endDraw}
                    onTouchStart={startDraw}
                    onTouchMove={draw}
                    onTouchEnd={endDraw}
                />
                {!value && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-neutral-400">
                        Goreskan tanda tangan pelanggan di area ini
                    </div>
                )}
            </div>
        </div>
    );
}
