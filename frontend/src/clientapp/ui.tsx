import { useEffect, useRef, type ReactNode } from "react";

export function Ring({
  value, max, size = 96, stroke = 10, gradient, children, label,
}: {
  value: number; max: number; size?: number; stroke?: number; gradient: [string, string]; children?: ReactNode; label?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  const id = `g${gradient.join("").replace(/[^a-z0-9]/gi, "")}`;
  return (
    <div className="ca-ring" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={gradient[0]} />
            <stop offset="100%" stopColor={gradient[1]} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} fill="none" />
        <circle
          className="ca-ring-bar"
          cx={size / 2} cy={size / 2} r={r}
          stroke={`url(#${id})`} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ filter: pct > 0 ? `drop-shadow(0 0 6px ${gradient[1]}88)` : undefined }}
        />
      </svg>
      <div className="ca-ring-inner">{children}</div>
    </div>
  );
}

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
          <stop offset="0%" stopColor="#ff4d8d" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#ff4d8d" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#lineArea)" />
      <path d={d} fill="none" stroke="#ff6f9c" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.value)} r="3.5" fill="#fff" />)}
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
    const colors = ["#ff4d8d", "#ff8a5c", "#ffc35c", "#3ec5ff", "#8b7bff", "#ffffff"];
    const parts = Array.from({ length: 160 }, () => ({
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
