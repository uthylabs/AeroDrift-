export interface ShoeSpec {
  id: string;
  colourway: string;
  model: string;
  isNew: boolean;
  sheet: boolean;
  bbox: [number, number, number, number];
}

export interface FitMetrics {
  ar: number;
  imgWidthPct: number;
  imgHeightPct: number;
  imgLeftPct: number;
  imgTopPct: number;
}

export interface BoxFitMetrics {
  widthPct: number;
  heightPct: number;
  leftPct: number;
  topPct: number;
}

export function computeShoeFit(shoe: ShoeSpec): FitMetrics {
  const srcW = shoe.sheet ? 3504 : 2048;
  const srcH = shoe.sheet ? 2336 : 1360;
  const [x0, y0, x1, y1] = shoe.bbox;
  const bw = x1 - x0;
  const bh = y1 - y0;
  const ar = (bw * srcW) / (bh * srcH);
  return {
    ar,
    imgWidthPct: 100 / bw,
    imgHeightPct: 100 / bh,
    imgLeftPct: (-x0 / bw) * 100,
    imgTopPct: (-y0 / bh) * 100,
  };
}

export function computeBoxFit(ar: number, boxAr: number): BoxFitMetrics {
  if (ar >= boxAr) {
    const heightPct = (boxAr / ar) * 100;
    return {
      widthPct: 100,
      heightPct,
      leftPct: 0,
      topPct: 100 - heightPct,
    };
  }
  const widthPct = (ar / boxAr) * 100;
  return {
    widthPct,
    heightPct: 100,
    leftPct: (100 - widthPct) / 2,
    topPct: 0,
  };
}

export function computeRailOffset(
  index: number,
  thumbSize: number,
  gap: number,
  visibleCount: number,
  totalCount: number,
): number {
  const thumbCentre = index * (thumbSize + gap) + thumbSize / 2;
  const viewWidth = visibleCount * thumbSize + (visibleCount - 1) * gap;
  const trackWidth = totalCount * thumbSize + (totalCount - 1) * gap;
  return Math.max(0, Math.min(thumbCentre - viewWidth / 2, trackWidth - viewWidth));
}

export interface WheelState {
  hist: number[];
  lastAt: number;
  lastDir: number;
  armed: boolean;
  lastStepAt: number;
}

export function createWheelState(): WheelState {
  return {
    hist: [],
    lastAt: -Infinity,
    lastDir: 0,
    armed: true,
    lastStepAt: -Infinity,
  };
}

export function processWheelSample(
  state: WheelState,
  deltaX: number,
  deltaY: number,
  deltaMode: number,
  innerHeight: number,
  now: number,
): { stepDir: number | null; state: WheelState } {
  const mult = deltaMode === 1 ? 33 : deltaMode === 2 ? innerHeight : 1;
  const dx = deltaX * mult;
  const dy = deltaY * mult;
  const raw = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
  const a = Math.abs(raw);
  if (a < 0.5) {
    return { stepDir: null, state };
  }
  const dir = raw > 0 ? 1 : -1;

  let { hist, lastAt, lastDir, armed, lastStepAt } = state;
  hist = [...hist];

  if (now - lastAt > 180 || (lastDir !== 0 && dir !== lastDir)) {
    hist = [];
    armed = true;
  }

  const prev = hist.length > 0 ? hist[hist.length - 1] : 0;
  const avg = hist.length > 0 ? hist.reduce((s, v) => s + v, 0) / hist.length : 0;

  if (hist.length > 0 && a < prev * 0.97) {
    armed = true;
  }

  let stepDir: number | null = null;
  const isFirst = hist.length === 0;
  if (armed && (isFirst || a > avg * 1.35 + 2)) {
    armed = false;
    stepDir = dir;
  } else if (hist.length >= 2 && a >= avg * 0.98 && a >= 8 && now - lastStepAt >= 1200) {
    stepDir = dir;
  }

  hist.push(a);
  if (hist.length > 4) hist.shift();

  return {
    stepDir,
    state: {
      hist,
      lastAt: now,
      lastDir: dir,
      armed,
      lastStepAt: stepDir !== null ? now : lastStepAt,
    },
  };
}

export function clampIndex(index: number, total = 12): number {
  return Math.max(0, Math.min(total - 1, index));
}
