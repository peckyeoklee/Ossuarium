import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import "./hero.css";
import {
  meshOf,
  paint,
  risoFill,
  type Solid,
  type Vec2,
  type View,
} from "./mesh";

interface Props {
  solids: readonly Solid[];
  label: string;
  still?: boolean;
}

const SIZE = 360;
const START: View = { yaw: -0.55, pitch: 0.32 };
const SPIN_PER_SECOND = 0.3;
const DRAG_PER_PX = 0.012;
const STEP = Math.PI / 12;
const PITCH = { min: -0.35, max: 1.2 };
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-STEP, 0],
  ArrowRight: [STEP, 0],
  ArrowUp: [0, -STEP],
  ArrowDown: [0, STEP],
};

const points = (ps: readonly Vec2[]) =>
  ps.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => window.matchMedia(REDUCED_MOTION).matches,
  );
  useEffect(() => {
    const query = window.matchMedia(REDUCED_MOTION);
    const update = () => setReduced(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

export function MeshView({ solids, label, still = false }: Props) {
  const [view, setView] = useState(START);
  const [dragging, setDragging] = useState(false);
  const pointer = useRef<Vec2 | null>(null);
  const reduced = useReducedMotion();
  const mesh = useMemo(() => meshOf(solids), [solids]);
  const spinning = !still && !reduced && !dragging;

  useEffect(() => {
    if (!spinning) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const turned = (SPIN_PER_SECOND * (now - last)) / 1000;
      last = now;
      setView((v) => ({ ...v, yaw: v.yaw + turned }));
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [spinning]);

  const turn = (yaw: number, pitch: number) =>
    setView((v) => ({
      yaw: v.yaw + yaw,
      pitch: Math.min(PITCH.max, Math.max(PITCH.min, v.pitch + pitch)),
    }));

  const release = () => {
    pointer.current = null;
    setDragging(false);
  };

  const controls = still
    ? {}
    : {
        tabIndex: 0,
        onPointerDown: (e: PointerEvent<SVGSVGElement>) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pointer.current = { x: e.clientX, y: e.clientY };
          setDragging(true);
        },
        onPointerMove: (e: PointerEvent<SVGSVGElement>) => {
          const from = pointer.current;
          if (!from) return;
          turn(
            (e.clientX - from.x) * DRAG_PER_PX,
            (e.clientY - from.y) * DRAG_PER_PX,
          );
          pointer.current = { x: e.clientX, y: e.clientY };
        },
        onPointerUp: release,
        onPointerCancel: release,
        onKeyDown: (e: KeyboardEvent<SVGSVGElement>) => {
          const step = KEYS[e.key];
          if (!step) return;
          e.preventDefault();
          turn(...step);
        },
      };

  return (
    <svg
      className={`hero-mesh${still ? " is-still" : ""}${dragging ? " is-dragging" : ""}`}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      role="img"
      aria-label={label}
      {...controls}
    >
      {paint(mesh, view, SIZE).map((face) => (
        <g key={face.key}>
          <polygon
            className="hero-mesh-face"
            points={points(face.points)}
            style={{ fill: risoFill(face.light) }}
          />
          {face.art.map((stroke, i) => (
            <polyline
              key={i}
              className="hero-mesh-art"
              points={points(stroke)}
            />
          ))}
        </g>
      ))}
    </svg>
  );
}
