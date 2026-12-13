// State of the Field tab (shared with the Timer), ported from FieldSession.swift.
// Order: format → film → camera → lens → holder (4x5/8x10) or roll/frame (120/135)
// → bellows → filters → exposure (time, f-stop, reciprocity) → final exposure + DoF.
// Only the format is required. Gear comes from the Gear tab's database.
import {
  Bellows, DepthOfField, ApertureScale, TimeScale, TimeFormat, Fmt, NO_COMPENSATION, computeExposure, correct,
  defaultModel, noCorrectionLimit, isSheetFormat, Stops,
} from "./core.js";
import { S, prefs, cocFor, notify } from "./store.js";
import { t } from "./i18n.js";

export const FIELD_FORMATS = ["4x5", "8x10", "120", "135"];
export const CUSTOM = "custom";
export const CUSTOM_APERTURE = -1;

const SAVED = ["format", "filmId", "cameraId", "lensId", "customFocalText", "holderCode", "backId", "rollCode", "frameNumber",
  "useBellows", "extensionText", "useInches", "filters", "light", "meteredSeconds", "apertureIndex", "customApertureText", "modelId"];

export const F = {
  format: "4x5", filmId: "", cameraId: "", lensId: "", customFocalText: "", holderCode: "", backId: "",
  rollCode: "R001", frameNumber: 1, useBellows: false, extensionText: "", useInches: false,
  filters: [], light: "daylight", meteredSeconds: 1, apertureIndex: ApertureScale.index("22"), customApertureText: "", modelId: "",
  reciprocityText: "10",

  init() {
    const saved = JSON.parse(localStorage.getItem("field") || "null");
    if (saved) Object.assign(this, saved);
    else {
      this.useInches = prefs.bellowsInches;
      const first = S.seeds.films.find((f) => f.formats.includes("4x5")) ?? S.seeds.films[0];
      this.filmId = first?.id ?? "";
      this.modelId = defaultModel(first)?.id ?? "";
    }
    this.meteredSeconds = TimeScale.nearest(this.meteredSeconds, this.timeStep);
    this.fixCamera();
  },
  persist() {
    localStorage.setItem("field", JSON.stringify(Object.fromEntries(SAVED.map((k) => [k, this[k]]))));
  },
  /** Changes one or more values, applying the same rules as the native app. */
  set(changes) {
    for (const [k, v] of Object.entries(changes)) {
      if (k === "format") this.setFormat(v);
      else if (k === "filmId") this.setFilm(v);
      else if (k === "cameraId") { this.cameraId = v; this.fixLens(); this.fixBack(); }
      else if (k === "holderCode") this.setHolder(v);
      else if (k === "useInches") this.setInches(v);
      else this[k] = v;
    }
    this.persist();
    notify();
  },

  // MARK: format and film
  get isRoll() { return !isSheetFormat(this.format); },
  get isLargeFormat() { return !this.isRoll; },
  setFormat(f) {
    if (f === this.format) return;
    this.format = f;
    if (!this.holderCodes.includes(this.holderCode)) this.holderCode = "";
    this.fixCamera();
    this.fixFilm();
  },
  /** When the film is not made in the new format, switch to the closest one that is (same type, nearest ISO). */
  fixFilm() {
    const cur = this.film;
    if (!cur || cur.formats.includes(this.format)) return;
    const cands = S.seeds.films.filter((f) => f.formats.includes(this.format));
    const same = cands.filter((f) => f.type === cur.type);
    const pool = same.length ? same : cands;
    if (!pool.length) return;
    const best = pool.reduce((a, b) => (Math.abs(b.iso - cur.iso) < Math.abs(a.iso - cur.iso) ? b : a));
    this.setFilm(best.id);
  },
  setFilm(id) {
    if (id === this.filmId) return;
    this.filmId = id;
    this.modelId = defaultModel(this.film)?.id ?? "";
  },
  get film() { return S.seeds.films.find((f) => f.id === this.filmId) ?? null; },
  get isColor() { return this.film?.type === "colorNegative"; },
  get filmsForFormat() {
    const films = S.seeds.films;
    return { made: films.filter((f) => f.formats.includes(this.format)), other: films.filter((f) => !f.formats.includes(this.format)) };
  },
  get filmFormatNote() {
    const f = this.film;
    return f && !f.formats.includes(this.format) ? t("{0} is not listed in {1}. The calculation still works.", f.name, this.format) : null;
  },

  // MARK: camera, lens, back, holder (from Gear)
  get camerasForFormat() { return S.data.cameras.filter((c) => c.format === this.format); },
  get camera() { return this.camerasForFormat.find((c) => c.id === this.cameraId) ?? null; },
  /** Lenses for the chosen camera; without one, every lens that fits the format (LF lenses are shared). */
  get lensesForFormat() {
    if (this.camera) return S.data.lenses.filter((l) => l.system === this.camera.system);
    const systems = new Set(S.data.cameras.filter((c) => (this.isLargeFormat ? isSheetFormat(c.format) : c.format === this.format)).map((c) => c.system));
    return S.data.lenses.filter((l) => systems.has(l.system));
  },
  get lens() { return this.lensesForFormat.find((l) => l.id === this.lensId) ?? null; },
  get focalMm() {
    if (this.lensId === CUSTOM) { const f = Fmt.number(this.customFocalText); return f > 0 ? f : null; }
    return this.lens?.focalLengthMm ?? null;
  },
  get lensName() {
    if (this.lens) return this.lens.name;
    if (this.lensId === CUSTOM) return this.focalMm ? t("Other lens {0} mm", Fmt.trim(this.focalMm)) : t("Other lens");
    return "";
  },
  get backsForCamera() {
    if (!this.camera) return [];
    return S.data.accessories.filter((a) => a.kind === "back" && a.system === this.camera.system);
  },
  get back() { return this.backsForCamera.find((b) => b.id === this.backId) ?? null; },
  get framesPerRoll() {
    return this.back?.framesPerRoll || this.camera?.framesPerRoll || (this.format === "135" ? 36 : 12);
  },
  get holders() { return S.data.holders.filter((h) => h.format === this.format).sort((a, b) => a.code.localeCompare(b.code)); },
  get holderCodes() { return this.holders.flatMap((h) => [h.code + "A", h.code + "B"]); },
  sideOf(code) {
    const h = this.holders.find((x) => x.code === code.slice(0, -1));
    return h ? { holder: h, side: code.slice(-1), info: h.sides[code.slice(-1)] } : null;
  },
  holderLabel(code) {
    const s = this.sideOf(code);
    if (!s) return code;
    if (s.info.status === "empty") return t("{0} · empty", code);
    return `${code} · ${s.info.filmName} (${t(s.info.status === "loaded" ? "Loaded" : "Exposed").toLowerCase()})`;
  },
  /** Choosing a loaded side switches the film to the one in it. */
  setHolder(code) {
    this.holderCode = code;
    const s = code && this.sideOf(code);
    if (s && s.info.status === "loaded") {
      const film = S.seeds.films.find((f) => f.id === s.info.filmSeedID || f.name === s.info.filmName);
      if (film) this.setFilm(film.id);
    }
  },
  fixCamera() {
    if (!this.camerasForFormat.some((c) => c.id === this.cameraId)) this.cameraId = this.camerasForFormat[0]?.id ?? "";
    this.fixLens();
    this.fixBack();
  },
  fixLens() {
    if (this.lensId === CUSTOM) return;
    if (!this.lensesForFormat.some((l) => l.id === this.lensId)) this.lensId = this.lensesForFormat[0]?.id ?? "";
  },
  fixBack() {
    if (!this.backsForCamera.some((b) => b.id === this.backId)) this.backId = this.backsForCamera[0]?.id ?? "";
    this.frameNumber = Math.min(Math.max(1, this.frameNumber), this.framesPerRoll);
  },
  get hasFilmPosition() { return this.isRoll ? this.rollCode.trim() !== "" : this.holderCode.trim() !== ""; },

  // MARK: bellows
  setInches(v) {
    if (v === this.useInches) return;
    const n = Fmt.number(this.extensionText);
    if (n !== null) this.extensionText = v ? Fmt.trim(Math.round(n / 25.4 * 100) / 100) : Fmt.trim(Math.round(n * 25.4));
    this.useInches = v;
  },
  get extensionMm() {
    const v = Fmt.number(this.extensionText);
    if (!(v > 0)) return null;
    return this.useInches ? Bellows.inchesToMm(v) : v;
  },
  get bellows() {
    if (!this.isLargeFormat || !this.focalMm || !this.extensionMm) return null;
    return new Bellows(this.focalMm, this.extensionMm);
  },
  get bellowsApplied() { return this.isLargeFormat && this.useBellows && this.bellows !== null; },

  // MARK: filters
  get filtersFactor() {
    let total = 1;
    for (const f of this.filters) {
      const x = this.light === "daylight" ? f.daylightFactor : f.tungstenFactor;
      if (!(x > 0)) return null;
      total *= x;
    }
    return total;
  },
  get hasLightDependentFilter() { return this.filters.some((f) => f.daylightFactor !== f.tungstenFactor); },
  get filterGroups() {
    const specs = S.seeds.filters;
    const groups = [
      [t("Neutral density"), specs.filter((f) => f.id.startsWith("nd-"))],
      [t("Polarizer"), specs.filter((f) => f.id === "polarizer")],
      [t("B&W contrast"), this.film && this.isColor ? [] : specs.filter((f) => f.use === "bw")],
      [t("Color conversion"), !this.film || this.isColor ? specs.filter((f) => f.use === "color") : []],
    ];
    return groups.filter(([, list]) => list.length);
  },
  get filterNameForLog() {
    if (!this.filters.length) return "";
    const names = this.filters.map((f) => {
      const x = this.light === "daylight" ? f.daylightFactor : f.tungstenFactor;
      return x ? `${f.name} ${Fmt.factor(x)}` : f.name;
    });
    return names.join(" + ") + ` (${this.light === "daylight" ? "daylight" : "tungsten"})`;
  },

  // MARK: time and aperture
  get timeStep() { return prefs.stopIncrement || "third"; },
  get timeValues() { return TimeScale.values(this.timeStep); },
  get fNumber() {
    if (this.apertureIndex === CUSTOM_APERTURE) {
      const v = Fmt.number(this.customApertureText);
      return v !== null && v >= 0.5 && v <= 512 ? v : null;
    }
    return this.apertureIndex >= 0 && this.apertureIndex < ApertureScale.labels.length ? ApertureScale.exact(this.apertureIndex) : null;
  },
  get fNumberNominal() {
    if (this.apertureIndex === CUSTOM_APERTURE) return this.fNumber;
    return this.apertureIndex >= 0 && this.apertureIndex < ApertureScale.labels.length ? ApertureScale.nominal(this.apertureIndex) : null;
  },
  get apertureLabel() { return this.fNumberNominal ? "f/" + Fmt.trim(this.fNumberNominal) : "f/—"; },

  // MARK: exposure and reciprocity
  get chainInput() {
    const n = this.fNumber, factor = this.filtersFactor;
    if (n === null || factor === null) return null;
    return { meteredSeconds: this.meteredSeconds, meteredAperture: n, filterFactor: factor, bellows: this.bellowsApplied ? this.bellows : null };
  },
  get manufacturerModel() {
    return this.film?.reciprocityModels.find((m) => m.source === "manufacturer") ?? defaultModel(this.film);
  },
  get chosenModel() { return this.film?.reciprocityModels.find((m) => m.id === this.modelId) ?? null; },
  get selectedModel() { return this.chosenModel ?? this.manufacturerModel; },
  get activeModel() { return this.chosenModel ?? NO_COMPENSATION; },
  get effectiveSeconds() {
    const i = this.chainInput;
    if (!i) return null;
    try { return computeExposure(i, NO_COMPENSATION).effectiveSeconds; } catch { return null; }
  },
  get reciprocityNeeded() {
    const tt = this.effectiveSeconds, m = this.manufacturerModel;
    if (!tt || !m) return false;
    try { const r = correct(m, tt); return r.correctedSeconds > tt * 1.001 || r.warnings.length > 0; } catch { return false; }
  },
  get manufacturerLimitText() {
    const m = this.manufacturerModel;
    if (!m) return "";
    if (m.kind === "none") return m.label + ".";
    const lim = noCorrectionLimit(m);
    return lim ? t("{0}: no correction up to {1}.", m.label, Fmt.limit(lim)) : m.label + ".";
  },
  get exposure() {
    const i = this.chainInput;
    if (!i) return null;
    try { return computeExposure(i, this.activeModel); } catch { return null; }
  },
  get reciprocityApplied() {
    const r = this.exposure;
    return !!r && this.chosenModel !== null && r.reciprocity.correctedSeconds > r.effectiveSeconds * 1.001;
  },
  correctedWith(model) {
    const tt = this.effectiveSeconds;
    if (!tt) return null;
    try { return correct(model, tt).correctedSeconds; } catch { return null; }
  },
  get exposureProblem() {
    if (this.fNumber === null) return t("Enter the f-stop, e.g. 22 or 6.8.");
    if (this.filtersFactor === null) return t("A filter has no factor for {0} light.", t(this.light === "daylight" ? "Daylight" : "Tungsten").toLowerCase());
    return this.exposure ? null : t("Could not calculate.");
  },
  get warningCodes() {
    const codes = this.chosenModel ? [...(this.exposure?.reciprocity.warnings ?? [])] : [];
    if (!this.chosenModel && this.film && this.reciprocityNeeded) codes.push("reciprocityOff");
    if (this.isLargeFormat && this.useBellows && this.bellows?.extensionLooksWrong) codes.push("bellowsShorterThanFocal");
    if (this.isLargeFormat && this.useBellows && !this.bellows) codes.push("bellowsNotSet");
    return codes;
  },

  // MARK: depth of field
  get circleOfConfusionMm() { return cocFor(this.format, DepthOfField.circleOfConfusion(this.format)); },
  get depthOfField() {
    if (!this.isLargeFormat || !this.focalMm || !this.extensionMm || !this.fNumber) return null;
    const d = new DepthOfField(this.focalMm, this.extensionMm, this.fNumber, this.circleOfConfusionMm);
    return d.isValid ? d : null;
  },
  get depthOfFieldHint() {
    if (!this.isLargeFormat || this.depthOfField) return null;
    if (!this.focalMm) return t("Choose a lens to see the depth of field.");
    if (!this.extensionMm) return t("Measure the bellows extension to see the depth of field.");
    if (!this.fNumber) return null;
    return t("The extension is shorter than the focal length: check the bellows.");
  },

  get timerCaption() {
    const r = this.exposure;
    if (!r) return "";
    const pos = this.isRoll ? t("{0} · frame {1}", this.rollCode, this.frameNumber) : this.holderCode || t("no holder chosen");
    return t("{0} at {1} · {2} · {3}", TimeFormat.display(r.finalSeconds), this.apertureLabel, this.film?.name ?? t("no film"), pos);
  },

  /** Everything the Log sheet needs, frozen when Log is tapped. */
  makeDraft() {
    const r = this.exposure, n = this.fNumberNominal;
    if (!r || !n || !this.hasFilmPosition) return null;
    const m = this.activeModel;
    return {
      createdAt: Date.now(), result: r, format: this.format, filmId: this.film?.id ?? "", filmName: this.film?.name ?? "",
      filmISO: this.film?.iso ?? 0, filmType: this.film?.type ?? "", model: m, reciprocityApplied: this.reciprocityApplied,
      filterName: this.filterNameForLog, cameraName: this.camera?.name ?? "", lensName: this.lensName, focalMm: this.focalMm ?? 0,
      extensionMm: this.bellowsApplied ? this.bellows.extensionMm : 0,
      holderCode: this.isRoll ? this.back?.name ?? "" : this.holderCode.trim(),
      rollCode: this.isRoll ? this.rollCode.trim() : "", frameNumber: this.isRoll ? this.frameNumber : 0,
      meteredAperture: n, warnings: this.warningCodes,
    };
  },
  didLog() {
    if (this.isRoll) this.frameNumber = Math.min(this.frameNumber + 1, this.framesPerRoll);
    else this.holderCode = "";
    this.persist();
    notify();
  },
};

export function warningMessage(code) {
  switch (code) {
    case "extrapolated": return t("Beyond the published range: the value is extrapolated.");
    case "noManufacturerDataBeyondRange": return t("The manufacturer publishes no correction for this time. Pick a community model or your own test.");
    case "reciprocityOff": return t("Past the manufacturer's reciprocity limit, but no compensation is chosen.");
    case "bellowsShorterThanFocal": return t("Bellows extension is shorter than the focal length: probably a typo. No bellows correction used.");
    case "bellowsNotSet": return t("Apply bellows is on but the extension is empty. No bellows correction used.");
    default: return code;
  }
}

export const sourceLabel = (s) => t(s === "manufacturer" ? "Manufacturer" : s === "community" ? "Community" : "My test");
export const stopsText = (s) => {
  const x = Fmt.stops(s);
  return x === "0 stops" ? t("0 stops") : x;
};
export { Stops };
