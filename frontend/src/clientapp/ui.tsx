import { useEffect, useRef, type ReactNode } from "react";

export function Bars({
  values, labels, max, color, highlight, unit = "",
}: {
  values: number[]; labels: string[]; max?: number; color: string; highlight?: number; unit?: string;
}) {
  const top = Math.max(max ?? 0, ...values, 1);
  return (
    <div className="ca-bars">
      {values.map((v, i) => (
        <div key={i} className={`ca-bar${i === highlight ? " is-now" : ""}`} title={`${v}${unit}`}>
          <div className="ca-bar-track">
            <div className="ca-bar-fill" style={{ height: `${(v / top) * 100}%`, background: color }} />
            {max !== undefined && max > 0 && <div className="ca-bar-goal" style={{ bottom: `${(max / top) * 100}%` }} />}
          </div>
          <span>{labels[i]}</span>
        </div>
      ))}
    </div>
  );
}

export function LineChart({ points }: { points: { label: string; value: number }[] }) {
  if (points.length < 2) return null;
  const w = 320, h = 120, pad = 14;
  const vals = points.map((p) => p.value);
  const min = Math.min(...vals) - 0.5, max = Math.max(...vals) + 0.5;
  const x = (i: number) => pad + (i / (points.length - 1)) * (w - pad * 2);
  const y = (v: number) => h - pad - ((v - min) / (max - min)) * (h - pad * 2);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const area = `${d} L${x(points.length - 1)},${h} L${x(0)},${h} Z`;
  return (
    <svg className="ca-line" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label="Wykres wagi">
      <defs>
        <linearGradient id="lineArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#b4532a" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#b4532a" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#lineArea)" />
      <path d={d} fill="none" stroke="#b4532a" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.value)} r="3" fill="#fff" stroke="#b4532a" strokeWidth="1.5" />)}
    </svg>
  );
}

// Lightweight confetti burst on a canvas — no dependencies.
export function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d")!;
    const dpr = window.devicePixelRatio || 1;
    const W = (canvas.width = window.innerWidth * dpr);
    const H = (canvas.height = window.innerHeight * dpr);
    const colors = ["#b4532a", "#7a3414", "#e6ad86", "#c98a3b", "#2f6fa8", "#221b17"];
    const parts = Array.from({ length: 110 }, () => ({
      x: W / 2 + (Math.random() - 0.5) * W * 0.2,
      y: H * 0.35,
      vx: (Math.random() - 0.5) * 18 * dpr,
      vy: (-Math.random() * 16 - 6) * dpr,
      s: (Math.random() * 6 + 4) * dpr,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      c: colors[(Math.random() * colors.length) | 0],
    }));
    let frame = 0;
    let raf = 0;
    const tick = () => {
      ctx.clearRect(0, 0, W, H);
      for (const p of parts) {
        p.vy += 0.45 * dpr;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.r += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        ctx.globalAlpha = Math.max(0, 1 - frame / 160);
        ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        ctx.restore();
      }
      if (++frame < 170) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="ca-confetti" aria-hidden="true" />;
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="ca-sheet-wrap" onClick={onClose}>
      <div className="ca-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="ca-sheet-grip" />
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}
