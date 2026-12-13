// Calculation engine: a line-by-line port of AnalogCore (Swift) to JavaScript.
// Same formulas, same rounding, same tests (web/tests/core.test.mjs).
// Exposure order: aperture → filter → bellows give the effective time;
// reciprocity is applied LAST, to the time the film is really exposed.

const round = (x) => Math.sign(x) * Math.round(Math.abs(x)); // Swift .rounded(): half away from zero

/** "%g": up to 6 significant digits, no trailing zeros. */
export function g(v) {
  if (!Number.isFinite(v)) return String(v);
  if (v === 0) return "0";
  const s = Number(v.toPrecision(6)).toString();
  return s.includes("e") ? v.toPrecision(6) : s;
}

// MARK: Stops

export const Stops = {
  fromFactor(f) {
    if (!(f > 0)) throw new Error("Exposure factor must be positive");
    return Math.log2(f);
  },
  toFactor: (s) => Math.pow(2, s),
  /** f/8 → f/16 is +2 stops (less light). */
  between: (from, to) => 2 * Math.log2(to / from),
  roundedToThird: (s) => round(s * 3) / 3,
};

// MARK: Bellows

export class Bellows {
  constructor(focalLengthMm, extensionMm) {
    this.focalLengthMm = focalLengthMm;
    this.extensionMm = extensionMm;
  }
  /** Never below 1: an extension shorter than the focal length is a measuring mistake. */
  get factor() {
    const f = this.focalLengthMm, e = this.extensionMm;
    if (!(f > 0) || !(e > f)) return 1;
    const r = e / f;
    return r * r;
  }
  get stops() { return Stops.fromFactor(this.factor); }
  get magnification() {
    if (!(this.focalLengthMm > 0)) return 0;
    return Math.max(0, this.extensionMm / this.focalLengthMm - 1);
  }
  get extensionLooksWrong() { return this.extensionMm > 0 && this.extensionMm < this.focalLengthMm; }
  static inchesToMm(i) { return i * 25.4; }
}

// MARK: Depth of field (from focal length + bellows extension)

export class DepthOfField {
  constructor(focalLengthMm, extensionMm, fNumber, circleOfConfusionMm) {
    Object.assign(this, { focalLengthMm, extensionMm, fNumber, circleOfConfusionMm });
  }
  /** 135: 0.03, 120: 0.05, 4x5: 0.1, 5x7: 0.15, 8x10: 0.2 mm. */
  static circleOfConfusion(format) {
    return { "8x10": 0.2, "5x7": 0.15, "120": 0.05, "135": 0.03 }[format] ?? 0.1;
  }
  get focusedAtInfinity() { return this.extensionMm <= this.focalLengthMm * 1.001; }
  get isValid() {
    return this.focalLengthMm > 0 && this.fNumber > 0 && this.circleOfConfusionMm > 0 &&
      this.extensionMm >= this.focalLengthMm * 0.999;
  }
  /** Lens to subject. null = infinity. */
  get focusMm() {
    if (this.focusedAtInfinity) return null;
    const f = this.focalLengthMm, v = this.extensionMm;
    return f * v / (v - f);
  }
  get hyperfocalMm() {
    const f = this.focalLengthMm;
    return f * f / (this.fNumber * this.circleOfConfusionMm) + f;
  }
  get nearMm() {
    const f = this.focalLengthMm, h = this.hyperfocalMm, u = this.focusMm;
    if (u === null) return h - f;
    return u * (h - f) / (h + u - 2 * f);
  }
  /** null = infinity. */
  get farMm() {
    const f = this.focalLengthMm, h = this.hyperfocalMm, u = this.focusMm;
    if (u === null || !(u < h)) return null;
    return u * (h - f) / (h - u);
  }
  get totalMm() { const far = this.farMm; return far === null ? null : far - this.nearMm; }

  /** "45 cm", "1.14 m", "18.2 m", "∞" — or feet/inches when imperial. */
  static distance(mm, imperial = false) {
    if (mm === null || mm === undefined || !Number.isFinite(mm)) return "∞";
    if (imperial) {
      const inches = mm / 25.4;
      if (inches < 36) return inches < 10 ? `${inches.toFixed(1)} in` : `${round(inches)} in`;
      const ft = inches / 12;
      if (ft < 10) return `${ft.toFixed(2)} ft`;
      return ft < 100 ? `${ft.toFixed(1)} ft` : `${round(ft)} ft`;
    }
    if (mm < 1000) {
      const cm = mm / 10;
      return cm < 10 ? `${cm.toFixed(1)} cm` : `${round(cm)} cm`;
    }
    const m = mm / 1000;
    if (m < 10) return `${m.toFixed(2)} m`;
    return m < 100 ? `${m.toFixed(1)} m` : `${round(m)} m`;
  }
}

// MARK: Reciprocity

export class ReciprocityError extends Error {}

/** Applies a model (as stored in films.json) to an effective time. */
export function correct(model, metered) {
  if (!(metered > 0) || !Number.isFinite(metered)) throw new ReciprocityError("invalidTime");
  const threshold = model.appliesAbove ?? 1;
  const warnings = [];
  if (model.validUpTo != null && metered > model.validUpTo) {
    warnings.push(model.kind === "none" ? "noManufacturerDataBeyondRange" : "extrapolated");
  }
  const result = (t, dev = null) => ({
    meteredSeconds: metered, correctedSeconds: t, devAdjustmentPercent: dev, warnings,
    get extraStops() { return Stops.fromFactor(t / metered); },
  });
  switch (model.kind) {
    case "none":
      return result(metered);
    case "table": {
      const pts = model.points;
      if (!pts || pts.length < 2) throw new ReciprocityError("missing points");
      const [t, dev] = interpolate([...pts].sort((a, b) => a.metered - b.metered), metered);
      return result(Math.max(metered, t), dev);
    }
    case "power": {
      if (model.exponent == null) throw new ReciprocityError("missing exponent");
      if (!(metered > threshold)) return result(metered);
      const t = Math.pow((model.scale ?? 1) * metered, model.exponent) / (model.divisor ?? 1);
      return result(Math.max(metered, t));
    }
    case "logStops": {
      if (model.a == null || model.b == null) throw new ReciprocityError("missing a/b");
      if (!(metered > threshold)) return result(metered);
      const extra = Math.max(0, model.a * Math.log(metered) + model.b);
      return result(metered * Stops.toFactor(extra));
    }
    case "multiplier": {
      if (model.factor == null) throw new ReciprocityError("missing factor");
      if (!(metered > threshold)) return result(metered);
      return result(metered * Math.max(1, model.factor));
    }
    default:
      throw new ReciprocityError("unknown kind");
  }
}

/** Log-log interpolation of corrected time; dev change linear on log(time). */
export function interpolate(pts, t) {
  if (t <= pts[0].metered) return [t, pts[0].devAdjustmentPercent ?? null];
  let i = 0;
  while (i < pts.length - 2 && t > pts[i + 1].metered) i++;
  const p0 = pts[i], p1 = pts[i + 1];
  const x0 = Math.log(p0.metered), x1 = Math.log(p1.metered), x = Math.log(t);
  const frac = (x - x0) / (x1 - x0);
  const y = Math.log(p0.corrected) + frac * (Math.log(p1.corrected) - Math.log(p0.corrected));
  let dev = null;
  if (p0.devAdjustmentPercent != null && p1.devAdjustmentPercent != null) {
    dev = p0.devAdjustmentPercent + Math.min(frac, 1) * (p1.devAdjustmentPercent - p0.devAdjustmentPercent);
  }
  return [Math.exp(y), dev];
}

/** Longest metered time that a model leaves unchanged (its "limit"). */
export function noCorrectionLimit(model) {
  switch (model.kind) {
    case "none": return model.validUpTo ?? model.appliesAbove ?? null;
    case "table": {
      const pts = [...(model.points ?? [])].sort((a, b) => a.metered - b.metered);
      const i = pts.findIndex((p) => p.corrected > p.metered * 1.001);
      if (i < 0) return pts.length ? pts[pts.length - 1].metered : null;
      return i > 0 ? pts[i - 1].metered : null;
    }
    default: return model.appliesAbove ?? 1;
  }
}

export const NO_COMPENSATION = { id: "none", label: "No compensation", source: "manufacturer", kind: "none" };

export const defaultModel = (film) =>
  film?.reciprocityModels?.find((m) => m.isDefault) ?? film?.reciprocityModels?.[0] ?? null;

// MARK: Exposure chain

/**
 * input: { meteredSeconds, meteredAperture, shootingAperture?, filterFactor=1, bellows? (Bellows) }
 */
export function computeExposure(input, model) {
  const filterFactor = input.filterFactor ?? 1;
  const apertureStops = input.shootingAperture != null ? Stops.between(input.meteredAperture, input.shootingAperture) : 0;
  const filterStops = Stops.fromFactor(Math.max(1, filterFactor));
  const bellowsStops = input.bellows ? input.bellows.stops : 0;
  const effective = input.meteredSeconds * Stops.toFactor(apertureStops + filterStops + bellowsStops);
  const reciprocity = correct(model, effective);
  return {
    input, apertureStops, filterStops, bellowsStops, effectiveSeconds: effective, reciprocity,
    modelID: model.id, modelSource: model.source,
    finalSeconds: reciprocity.correctedSeconds,
    finalAperture: input.shootingAperture ?? input.meteredAperture,
    totalStops: Stops.fromFactor(reciprocity.correctedSeconds / input.meteredSeconds),
    devAdjustmentPercent: reciprocity.devAdjustmentPercent,
  };
}

// MARK: Time format

const FRACTIONS = [8000, 4000, 2000, 1000, 500, 250, 125, 60, 30, 15, 8, 4, 2];
const pad2 = (n) => String(n).padStart(2, "0");

export const TimeFormat = {
  /** "1/125", "0.7 s", "12 s", "3 min 20 s", "1 h 02 min". */
  display(seconds) {
    if (!Number.isFinite(seconds) || !(seconds > 0)) return "—";
    if (seconds < 0.5) {
      const d = 1 / seconds;
      const nearest = FRACTIONS.reduce((a, b) => (Math.abs(Math.log(a) - Math.log(d)) <= Math.abs(Math.log(b) - Math.log(d)) ? a : b));
      return `1/${nearest}`;
    }
    if (seconds < 10) {
      const r = round(seconds * 10) / 10;
      return r === round(r) ? `${r} s` : `${r.toFixed(1)} s`;
    }
    const total = round(seconds);
    if (total < 60) return `${total} s`;
    if (total < 3600) {
      const m = Math.floor(total / 60), s = total % 60;
      return s === 0 ? `${m} min` : `${m} min ${s} s`;
    }
    const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60);
    return `${h} h ${pad2(m)} min`;
  },
  /** "mm:ss" or "h:mm:ss". */
  clock(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
    return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;
  },
  /** "1/125", "2", "2,5", "2s", "1m30s", "3 min 20 s", "1:30", "1:02:00" → seconds. */
  parse(text) {
    const t = String(text).toLowerCase().replace(/ /g, "").replace(/,/g, ".").replace(/min/g, "m");
    const num = (s) => (/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/.test(s) ? Number(s) : null);
    if (t.startsWith("1/")) {
      const d = num(t.slice(2));
      return d !== null && d > 0 && Number.isFinite(d) ? 1 / d : null;
    }
    const v = num(t);
    if (v !== null) return v > 0 && Number.isFinite(v) ? v : null;
    if (t.includes(":")) {
      const parts = t.split(":");
      if (parts.length < 2 || parts.length > 3) return null;
      let total = 0;
      for (const p of parts) {
        const x = num(p);
        if (x === null || x < 0 || !Number.isFinite(x)) return null;
        total = total * 60 + x;
      }
      return total > 0 ? total : null;
    }
    let total = 0, number = "";
    for (const ch of t) {
      if ((ch >= "0" && ch <= "9") || ch === ".") { number += ch; continue; }
      const x = num(number);
      if (x === null) return null;
      if (ch === "h") total += x * 3600;
      else if (ch === "m") total += x * 60;
      else if (ch === "s") total += x;
      else return null;
      number = "";
    }
    if (number !== "") return null;
    return total > 0 ? total : null;
  },
};

// MARK: Time scale (whole / half / third stops, up to ~1 h)

const WHOLE = ["1/8000", "1/4000", "1/2000", "1/1000", "1/500", "1/250", "1/125", "1/60", "1/30", "1/15", "1/8", "1/4", "1/2", "1", "2", "4", "8", "15", "30"];
const HALF = ["1/8000", "1/6000", "1/4000", "1/3000", "1/2000", "1/1500", "1/1000", "1/750", "1/500", "1/350", "1/250", "1/180", "1/125", "1/90", "1/60",
  "1/45", "1/30", "1/20", "1/15", "1/10", "1/8", "1/6", "1/4", "0.3", "0.5", "0.7", "1", "1.5", "2", "3", "4", "6", "8", "12", "15", "20", "30", "45", "60"];
const THIRD = ["1/8000", "1/6400", "1/5000", "1/4000", "1/3200", "1/2500", "1/2000", "1/1600", "1/1250", "1/1000", "1/800", "1/640", "1/500", "1/400",
  "1/320", "1/250", "1/200", "1/160", "1/125", "1/100", "1/80", "1/60", "1/50", "1/40", "1/30", "1/25", "1/20", "1/15", "1/13", "1/10", "1/8",
  "1/6", "1/5", "1/4", "0.3", "0.4", "0.5", "0.6", "0.8", "1", "1.3", "1.6", "2", "2.5", "3.2", "4", "5", "6", "8", "10", "13", "15", "20", "25", "30"];
const scaleCache = {};

export const TimeScale = {
  steps: ["whole", "half", "third"],
  perStop: (step) => ({ whole: 1, half: 2, third: 3 }[step] ?? 3),
  maxSeconds: 3840,
  values(step) {
    if (scaleCache[step]) return scaleCache[step];
    const base = step === "whole" ? WHOLE : step === "half" ? HALF : THIRD;
    const values = base.map(TimeFormat.parse).filter((v) => v !== null);
    const n = TimeScale.perStop(step);
    for (;;) {
      const next = values[values.length - n] * 2;
      if (next > TimeScale.maxSeconds) break;
      values.push(next);
    }
    return (scaleCache[step] = values);
  },
  nearest(seconds, step) {
    if (!(seconds > 0) || !Number.isFinite(seconds)) return 1;
    return TimeScale.values(step).reduce((a, b) => (Math.abs(Math.log2(a / seconds)) <= Math.abs(Math.log2(b / seconds)) ? a : b));
  },
  /** "1/125", "0.3 s", "1.3 s", "30 s", "1 min 20 s". */
  label(seconds) {
    if (seconds < 1) {
      const d = 1 / seconds;
      if (Math.abs(d - round(d)) < 0.01 && round(d) >= 2) return `1/${round(d)}`;
      return `${g(round(seconds * 10) / 10)} s`;
    }
    return TimeFormat.display(seconds);
  },
};

// MARK: Apertures (1/3 stops, f/1.4 to f/90; math uses the exact value)

const AP_LABELS = ["1.4", "1.6", "1.8", "2", "2.2", "2.5", "2.8", "3.2", "3.5", "4", "4.5", "5", "5.6", "6.3", "7.1", "8", "9", "10", "11", "13", "14",
  "16", "18", "20", "22", "25", "29", "32", "36", "40", "45", "51", "57", "64", "72", "80", "90"];
export const ApertureScale = {
  labels: AP_LABELS,
  exact: (i) => Math.pow(2, (3 + i) / 6),
  nominal: (i) => Number(AP_LABELS[i]),
  label: (i) => "f/" + AP_LABELS[i],
  index: (label) => Math.max(0, AP_LABELS.indexOf(label)),
  nearestLabel(f) {
    if (!(f > 0)) return "—";
    const i = round(6 * Math.log2(f)) - 3;
    return i >= 0 && i < AP_LABELS.length ? "f/" + AP_LABELS[i] : "f/" + g(round(f));
  },
};

// MARK: Small text helpers

export const Fmt = {
  /** Accepts "12.5" and "12,5". */
  number(text) {
    const t = String(text ?? "").replace(/,/g, ".").trim();
    if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
    const v = Number(t);
    return Number.isFinite(v) ? v : null;
  },
  trim: g,
  stops(s) {
    const r = round(s * 10) / 10;
    if (r === 0) return "0 stops";
    return (r > 0 ? "+" : "") + r.toFixed(1) + " " + (Math.abs(r) === 1 ? "stop" : "stops");
  },
  /** "+⅔", "+1⅓", "-1". */
  thirds(s) {
    const t = round(s * 3);
    if (t === 0) return "0";
    const whole = Math.floor(Math.abs(t) / 3), rest = Math.abs(t) % 3;
    return (t < 0 ? "-" : "+") + (whole > 0 ? String(whole) : "") + (rest === 1 ? "⅓" : rest === 2 ? "⅔" : "");
  },
  limit: (s) => (s < 1 ? `1/${round(1 / s)} s` : TimeFormat.display(s)),
  percent: (p) => (p >= 0 ? "+" : "") + p.toFixed(0) + "%",
  factor: (f) => "×" + g(round(f * 100) / 100),
  factorStops: (f) => (f > 0 && Number.isFinite(f) ? Fmt.stops(Stops.fromFactor(f)) : "—"),
};

export const SHEET_FORMATS = ["4x5", "5x7", "8x10"];
export const isSheetFormat = (f) => SHEET_FORMATS.includes(f);
