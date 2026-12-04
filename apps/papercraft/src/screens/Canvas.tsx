import { useEffect, useRef, type PointerEvent } from "react";
import type { Drawing, Stroke, Tool, Vec2 } from "../../../../packs/papercraft";
import { crayon, tokens } from "../theme";

interface Props {
  drawing: Drawing;
  tool: Tool;
  label: string;
  onStroke: (stroke: Stroke) => void;
}

const CRAYON_WIDTH = 10;
const PEN_WIDTH = 4;
const MIN_STEP = 2;

function trace(ctx: CanvasRenderingContext2D, points: readonly Vec2[]) {
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  if (points.length === 1) ctx.lineTo(points[0]!.x + 0.01, points[0]!.y);
  ctx.stroke();
}

function paintStroke(ctx: CanvasRenderingContext2D, stroke: Stroke) {
  if (stroke.tool === "pen") {
    ctx.strokeStyle = crayon("pen");
    ctx.lineWidth = PEN_WIDTH;
    trace(ctx, stroke.points);
    return;
  }
  ctx.strokeStyle = tokens.nightLine!;
  ctx.lineWidth = CRAYON_WIDTH + 3;
  trace(ctx, stroke.points);
  ctx.strokeStyle = crayon(stroke.tool);
  ctx.lineWidth = CRAYON_WIDTH;
  trace(ctx, stroke.points);
}

function paint(canvas: HTMLCanvasElement, drawing: Drawing, live: Stroke | null) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const scale = canvas.width / drawing.width;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = tokens.paper!;
  ctx.fillRect(0, 0, drawing.width, drawing.height);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const stroke of live ? [...drawing.strokes, live] : drawing.strokes) paintStroke(ctx, stroke);
}

export function Canvas({ drawing, tool, label, onStroke }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef<Stroke | null>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = drawing.width * ratio;
    canvas.height = drawing.height * ratio;
    paint(canvas, drawing, live.current);
  }, [drawing]);

  const at = (e: PointerEvent<HTMLCanvasElement>): Vec2 => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * drawing.width;
    const y = ((e.clientY - r.top) / r.height) * drawing.height;
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
  };

  const finish = () => {
    const stroke = live.current;
    live.current = null;
    if (stroke) onStroke(stroke);
  };

  return (
    <canvas
      ref={ref}
      className="canvas"
      role="img"
      aria-label={label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        live.current = { tool, points: [at(e)] };
        paint(e.currentTarget, drawing, live.current);
      }}
      onPointerMove={(e) => {
        const stroke = live.current;
        if (!stroke) return;
        const p = at(e);
        const last = stroke.points[stroke.points.length - 1]!;
        if (Math.hypot(p.x - last.x, p.y - last.y) < MIN_STEP) return;
        stroke.points.push(p);
        paint(e.currentTarget, drawing, stroke);
      }}
      onPointerUp={finish}
      onPointerCancel={finish}
    />
  );
}
