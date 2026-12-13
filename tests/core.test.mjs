// Port of AnalogCore's Swift tests (AnalogCoreTests, EdgeCaseTests, GearSeedTests).
// Run: node --test web/tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  Bellows, DepthOfField, Stops, correct, computeExposure, TimeFormat, TimeScale, NO_COMPENSATION, defaultModel,
} from "../js/core.js";

const here = dirname(fileURLToPath(import.meta.url));
const load = (name) => JSON.parse(readFileSync(join(here, "../data", name + ".json"), "utf8"));
const loadSwift = (name) => readFileSync(join(here, "../../AnalogCore/Sources/AnalogCore/Resources", name + ".json"), "utf8");
const films = load("films").films;
const filters = load("filters").filters;
const gear = JSON.parse(loadSwift("gear")); // private: not shipped in web/data
const catalog = load("catalog");

const close = (a, b, acc, msg) => assert.ok(Math.abs(a - b) <= acc, `${msg ?? ""} expected ${b} ± ${acc}, got ${a}`);
const model = (film, id) => films.find((f) => f.id === film).reciprocityModels.find((m) => m.id === id);
const throws = (fn) => assert.throws(fn);

// MARK: Bellows
test("bellows: double extension is two stops", () => {
  const b = new Bellows(150, 300);
  close(b.factor, 4, 1e-9); close(b.stops, 2, 1e-9); close(b.magnification, 1, 1e-9);
});
test("bellows: infinity is no compensation", () => assert.equal(new Bellows(240, 240).factor, 1));
test("bellows: short extension flagged and ignored", () => {
  const b = new Bellows(240, 200);
  assert.equal(b.factor, 1); assert.ok(b.extensionLooksWrong);
});
test("bellows: inches", () => close(Bellows.inchesToMm(10), 254, 1e-9));
test("bellows: 1.5x extension", () => {
  const b = new Bellows(240, 360);
  close(b.factor, 2.25, 1e-9); close(b.stops, Math.log2(2.25), 1e-9); close(b.magnification, 0.5, 1e-9);
});
test("bellows: zero focal length is safe", () => {
  const b = new Bellows(0, 200);
  assert.equal(b.factor, 1); assert.equal(b.magnification, 0);
});

// MARK: Reciprocity
test("Tri-X table matches datasheet", () => {
  const m = model("kodak-trix-320", "kodak-trix-table");
  close(correct(m, 1).correctedSeconds, 2, 1e-9);
  close(correct(m, 10).correctedSeconds, 50, 1e-9);
  close(correct(m, 100).correctedSeconds, 1200, 1e-6);
  close(correct(m, 10).devAdjustmentPercent, -20, 1e-9);
  close(correct(m, 100).devAdjustmentPercent, -30, 1e-9);
});
test("Tri-X table interpolates log-log", () => {
  const r = correct(model("kodak-trix-320", "kodak-trix-table"), Math.sqrt(10));
  close(r.correctedSeconds, 10, 1e-9); close(r.devAdjustmentPercent, -15, 1e-9);
});
test("Tri-X short exposure unchanged", () =>
  close(correct(model("kodak-trix-320", "kodak-trix-table"), 1 / 30).correctedSeconds, 1 / 30, 1e-12));
test("Tri-X beyond table warns", () => {
  const r = correct(model("kodak-trix-320", "kodak-trix-table"), 200);
  assert.ok(r.warnings.includes("extrapolated")); assert.ok(r.correctedSeconds > 1200);
});
test("Tri-X never shortens time", () => {
  const m = model("kodak-trix-320", "kodak-trix-table");
  for (let t = 0.01; t <= 300; t += 0.37) assert.ok(correct(m, t).correctedSeconds >= t - 1e-9);
});
test("HP5 power", () => {
  const m = model("ilford-hp5-plus", "ilford-hp5-power");
  close(correct(m, 10).correctedSeconds, Math.pow(10, 1.31), 1e-9);
  close(correct(m, 60).correctedSeconds, Math.pow(60, 1.31), 1e-9);
  close(correct(m, 0.8).correctedSeconds, 0.8, 1e-12);
});
test("Maris formula", () =>
  close(correct(model("kodak-trix-320", "community-maris-trix320"), 10).correctedSeconds, Math.pow(75, 1.42) / 10, 1e-9));
test("Portra log curve", () => {
  const m = model("kodak-portra-400", "lf-forum-portra-log");
  close(correct(m, 10).correctedSeconds, 10 * Math.pow(2, 0.5167 * Math.log(10) - 0.2), 1e-9);
  close(correct(m, 1).correctedSeconds, 1, 1e-12);
});
test("Kodak color none warns above 1 s", () => {
  const r = correct(model("kodak-ektar-100", "kodak-color-none"), 5);
  assert.equal(r.correctedSeconds, 5); assert.deepEqual(r.warnings, ["noManufacturerDataBeyondRange"]);
});
test("multiplier", () => {
  const m = model("kodak-ektar-100", "skokovic-ektar-2x");
  close(correct(m, 5).correctedSeconds, 10, 1e-12); close(correct(m, 0.5).correctedSeconds, 0.5, 1e-12);
});
test("invalid time", () => {
  const m = model("ilford-hp5-plus", "ilford-hp5-power");
  throws(() => correct(m, 0)); throws(() => correct(m, -1));
});
test("unsorted table", () => {
  const m = { id: "t", kind: "table", source: "myTest", points: [
    { metered: 10, corrected: 50, devAdjustmentPercent: -20 }, { metered: 1, corrected: 2, devAdjustmentPercent: -10 }] };
  const r = correct(m, 10);
  close(r.correctedSeconds, 50, 1e-6); close(r.devAdjustmentPercent, -20, 1e-9);
  const far = correct(m, 100);
  assert.ok(far.correctedSeconds > 50); close(far.devAdjustmentPercent, -20, 1e-9);
});
test("missing parameters throw", () => {
  throws(() => correct({ kind: "power" }, 10));
  throws(() => correct({ kind: "table", points: [{ metered: 1, corrected: 2 }] }, 10));
  throws(() => correct({ kind: "logStops", a: 1 }, 10));
});
test("log curve never negative", () => close(correct({ kind: "logStops", a: 0.1, b: -5, appliesAbove: 1 }, 10).correctedSeconds, 10, 1e-9));
test("at threshold unchanged", () => {
  const r = correct({ kind: "power", exponent: 1.31, appliesAbove: 1 }, 1);
  assert.equal(r.correctedSeconds, 1); close(r.extraStops, 0, 1e-12);
});
test("seed models never shorten time", () => {
  for (const f of films) for (const m of f.reciprocityModels) for (const t of TimeScale.values("third")) {
    const r = correct(m, t);
    assert.ok(r.correctedSeconds >= t * 0.9999, `${f.id} ${m.id} at ${t}`);
    assert.ok(Number.isFinite(r.correctedSeconds));
  }
});

// MARK: Exposure chain
test("full chain applies reciprocity last", () => {
  const hp5 = defaultModel(films.find((f) => f.id === "ilford-hp5-plus"));
  const r = computeExposure({ meteredSeconds: 1, meteredAperture: 22, shootingAperture: 32, filterFactor: 8, bellows: new Bellows(240, 300) }, hp5);
  const effective = Math.pow(32 / 22, 2) * 8 * Math.pow(300 / 240, 2);
  close(r.effectiveSeconds, effective, 1e-9);
  close(r.finalSeconds, Math.pow(effective, 1.31), 1e-9);
  close(r.filterStops, 3, 1e-9);
  assert.equal(r.finalAperture, 32); assert.equal(r.modelSource, "manufacturer");
  const wrongOrder = Math.pow(1, 1.31) * Math.pow(32 / 22, 2) * 8 * Math.pow(300 / 240, 2);
  assert.ok(r.finalSeconds > wrongOrder * 1.5);
});
test("no corrections keeps metered time", () => {
  const r = computeExposure({ meteredSeconds: 0.125, meteredAperture: 16 }, NO_COMPENSATION);
  close(r.finalSeconds, 0.125, 1e-12); close(r.totalStops, 0, 1e-12);
});
test("Tri-X carries dev adjustment", () => {
  const r = computeExposure({ meteredSeconds: 10, meteredAperture: 22 }, defaultModel(films.find((f) => f.id === "kodak-trix-320")));
  close(r.finalSeconds, 50, 1e-9); close(r.devAdjustmentPercent, -20, 1e-9);
});
test("aperture change both ways", () => {
  const slower = computeExposure({ meteredSeconds: 1, meteredAperture: 22, shootingAperture: 22 * Math.SQRT2 }, NO_COMPENSATION);
  close(slower.apertureStops, 1, 1e-9); close(slower.finalSeconds, 2, 1e-9);
  const faster = computeExposure({ meteredSeconds: 1, meteredAperture: 8, shootingAperture: 8 / Math.SQRT2 }, NO_COMPENSATION);
  close(faster.apertureStops, -1, 1e-9); close(faster.finalSeconds, 0.5, 1e-9); close(faster.finalAperture, 8 / Math.SQRT2, 1e-9);
});
test("filter factor below one ignored", () => {
  const r = computeExposure({ meteredSeconds: 2, meteredAperture: 16, filterFactor: 0.5 }, NO_COMPENSATION);
  assert.equal(r.filterStops, 0); close(r.finalSeconds, 2, 1e-9);
});
test("stacked corrections", () => {
  const r = computeExposure({ meteredSeconds: 0.5, meteredAperture: 32, filterFactor: 4, bellows: new Bellows(150, 300) }, NO_COMPENSATION);
  close(r.effectiveSeconds, 8, 1e-9); close(r.totalStops, 4, 1e-9);
});
test("zero metered time throws", () => {
  throws(() => computeExposure({ meteredSeconds: 0, meteredAperture: 22 }, NO_COMPENSATION));
  throws(() => correct(NO_COMPENSATION, Infinity)); throws(() => correct(NO_COMPENSATION, NaN));
});
test("thirds rounding", () => {
  close(Stops.roundedToThird(0.3), 1 / 3, 1e-9); close(Stops.roundedToThird(-0.7), -2 / 3, 1e-9);
});

// MARK: Seed library
test("six films with sources and defaults", () => {
  assert.equal(films.length, 6);
  for (const f of films) {
    assert.ok(defaultModel(f), f.id);
    assert.equal(f.reciprocityModels.filter((m) => m.isDefault).length, 1, f.id);
    assert.ok(f.datasheet.url.startsWith("https://"), f.id);
    for (const m of f.reciprocityModels) { assert.ok(m.reference, `${f.id} ${m.id}`); correct(m, 30); }
  }
});
test("Tri-X 400 is not sheet film", () => {
  assert.ok(!films.find((f) => f.id === "kodak-trix-400").formats.includes("4x5"));
  assert.ok(films.find((f) => f.id === "kodak-trix-320").formats.includes("4x5"));
});
test("filters load", () => {
  assert.equal(filters.find((f) => f.id === "wratten-25").daylightFactor, 8);
  assert.ok(filters.length >= 10);
});
test("gear loads", () => assert.equal(gear.holders.length, 4));
test("ND series", () => {
  const nds = filters.filter((f) => f.id.startsWith("nd-"));
  assert.equal(nds.length, 12);
  assert.deepEqual(nds.slice(0, 9).map((f) => f.daylightFactor), [2, 4, 8, 16, 32, 64, 128, 256, 512]);
  close(Stops.fromFactor(nds.find((f) => f.id === "nd-3.0").daylightFactor), 10, 0.05);
  assert.ok(nds.every((f) => f.daylightFactor === f.tungstenFactor && f.use === "any"));
});
test("frames per roll", () => {
  assert.equal(gear.cameras.find((c) => c.id === "pentax-6x7-a").framesPerRoll, 10);
  assert.equal(gear.backs.find((b) => b.id === "hb-a12-1").framesPerRoll, 12);
});

// MARK: Time format and scale
test("display", () => {
  assert.equal(TimeFormat.display(1 / 125), "1/125");
  assert.equal(TimeFormat.display(2), "2 s");
  assert.equal(TimeFormat.display(2.45), "2.5 s");
  assert.equal(TimeFormat.display(50), "50 s");
  assert.equal(TimeFormat.display(200), "3 min 20 s");
  assert.equal(TimeFormat.display(1200), "20 min");
  assert.equal(TimeFormat.display(3720), "1 h 02 min");
});
test("clock", () => {
  assert.equal(TimeFormat.clock(0), "00:00"); assert.equal(TimeFormat.clock(65), "01:05"); assert.equal(TimeFormat.clock(3725), "1:02:05");
});
test("parse", () => {
  close(TimeFormat.parse("1/125"), 1 / 125, 1e-12);
  assert.equal(TimeFormat.parse("2"), 2); assert.equal(TimeFormat.parse("2s"), 2);
  assert.equal(TimeFormat.parse("1m30s"), 90); assert.equal(TimeFormat.parse("4m"), 240);
  assert.equal(TimeFormat.parse("abc"), null); assert.equal(TimeFormat.parse("0"), null);
});
test("parse field input", () => {
  assert.equal(TimeFormat.parse("1:30"), 90); assert.equal(TimeFormat.parse("0:45"), 45);
  assert.equal(TimeFormat.parse("1:02:00"), 3720); assert.equal(TimeFormat.parse("2,5"), 2.5);
  assert.equal(TimeFormat.parse("3 min 20 s"), 200); assert.equal(TimeFormat.parse("1 h 02 min"), 3720);
  assert.equal(TimeFormat.parse(TimeFormat.display(200)), 200);
  for (const bad of ["1:", ":", "0:00", "inf", "1:2:3:4", "", "-5", "1/0"]) assert.equal(TimeFormat.parse(bad), null, bad);
  assert.equal(TimeFormat.display(0), "—"); assert.equal(TimeFormat.clock(-3), "00:00");
});
test("time scale", () => {
  const thirds = TimeScale.values("third");
  close(thirds[0], 1 / 8000, 1e-12);
  assert.ok(thirds.includes(30)); assert.ok(thirds.includes(60)); assert.ok(thirds.includes(80));
  assert.ok(TimeScale.values("whole").includes(120)); assert.ok(TimeScale.values("half").includes(45));
  assert.ok(thirds[thirds.length - 1] <= TimeScale.maxSeconds);
  close(TimeScale.nearest(1 / 125, "whole"), 1 / 125, 1e-12);
  assert.equal(TimeScale.nearest(1.3, "whole"), 1); assert.equal(TimeScale.nearest(25, "half"), 30);
  assert.equal(TimeScale.label(1 / 125), "1/125"); assert.equal(TimeScale.label(0.3), "0.3 s"); assert.equal(TimeScale.label(80), "1 min 20 s");
});
test("scales sorted and bounded", () => {
  for (const step of TimeScale.steps) {
    const v = TimeScale.values(step);
    assert.deepEqual(v, [...v].sort((a, b) => a - b), step);
    assert.equal(new Set(v).size, v.length, step);
    assert.ok(v[v.length - 1] <= TimeScale.maxSeconds); assert.ok(v[v.length - 1] > 1800);
  }
  assert.equal(TimeScale.nearest(0, "third"), 1); assert.equal(TimeScale.nearest(NaN, "whole"), 1);
  const w = TimeScale.values("whole"); assert.equal(TimeScale.nearest(99999, "whole"), w[w.length - 1]);
});

// MARK: Depth of field
test("depth of field", () => {
  const macro = new DepthOfField(150, 300, 22, 0.1);
  close(macro.focusMm, 300, 1e-9); close(macro.totalMm, 8.8, 0.1); assert.ok(macro.nearMm < 300);
  const inf = new DepthOfField(150, 150, 22, 0.1);
  assert.equal(inf.focusMm, null); assert.equal(inf.farMm, null); close(inf.hyperfocalMm, 10377.27, 0.1);
  const five = new DepthOfField(150, 150 * 5000 / 4850, 22, 0.1);
  close(five.focusMm, 5000, 0.01); assert.ok(five.nearMm < 5000); assert.ok(five.farMm > 5000);
  assert.ok(!new DepthOfField(150, 100, 22, 0.1).isValid);
  assert.equal(DepthOfField.distance(450), "45 cm"); assert.equal(DepthOfField.distance(1139), "1.14 m");
  assert.equal(DepthOfField.distance(18240), "18.2 m"); assert.equal(DepthOfField.distance(null), "∞");
});
test("distance imperial", () => {
  assert.equal(DepthOfField.distance(355.6, true), "14 in"); assert.equal(DepthOfField.distance(1143, true), "3.75 ft");
  assert.equal(DepthOfField.distance(18288, true), "60.0 ft"); assert.equal(DepthOfField.distance(null, true), "∞");
  assert.equal(DepthOfField.distance(450, false), "45 cm");
});
test("circle of confusion per format", () => {
  assert.deepEqual(["135", "120", "4x5", "5x7", "8x10"].map(DepthOfField.circleOfConfusion), [0.03, 0.05, 0.1, 0.15, 0.2]);
});
test("hyperfocal focus", () => {
  const f = 150, n = 22, c = 0.1, h = f * f / (n * c) + f, v = f * h / (h - f);
  const d = new DepthOfField(f, v, n, c);
  close(d.focusMm, h, 0.5); close(d.nearMm, h / 2, f); assert.equal(d.totalMm, null);
});
test("smaller aperture more depth", () => {
  const v = 150 * 3000 / 2850;
  const wide = new DepthOfField(150, v, 8, 0.1), narrow = new DepthOfField(150, v, 32, 0.1);
  assert.ok((narrow.totalMm ?? Infinity) > wide.totalMm); assert.ok(narrow.nearMm < wide.nearMm);
});

// MARK: Gear and catalog
test("Renato's gear by format", () => {
  const count = (items, f) => items.filter((i) => i.format === f).length;
  assert.equal(count(gear.cameras, "135"), 1); assert.equal(count(gear.cameras, "120"), 3); assert.equal(count(gear.cameras, "4x5"), 1);
  assert.equal(count(gear.lenses, "135"), 4); assert.equal(count(gear.lenses, "120"), 8); assert.equal(count(gear.lenses, "4x5"), 2);
  assert.equal(gear.accessories.filter((a) => a.format === "").length, 2);
});
test("catalog covers formats and systems", () => {
  const ids = new Set(catalog.systems.map((s) => s.id));
  assert.equal(ids.size, catalog.systems.length);
  for (const f of ["135", "120", "4x5", "8x10"]) {
    assert.ok(catalog.cameras.filter((c) => c.format === f).length > 10, f);
    assert.ok(catalog.lenses.filter((c) => c.format === f).length > 10, f);
  }
  for (const i of [...catalog.cameras, ...catalog.lenses, ...catalog.accessories]) assert.ok(!i.system || ids.has(i.system), i.name);
  assert.ok(catalog.lenses.every((l) => l.maxAperture > 0 && l.focalLengthMm > 0));
  assert.equal(new Set(catalog.lenses.map((l) => l.name)).size, catalog.lenses.length);
  assert.equal(new Set(catalog.films).size, catalog.films.length);
  assert.ok(catalog.films.length > 80);
});
test("web data is the same as AnalogCore's", () => {
  for (const n of ["films", "filters", "catalog"])
    assert.equal(readFileSync(join(here, "../data", n + ".json"), "utf8"), loadSwift(n), n + ".json differs: run tools/sync-web-data.sh");
});

test("the public web app ships no personal gear", () => {
  assert.throws(() => readFileSync(join(here, "../data/gear.json")));
});
test("gear file holds Renato's gear", async () => {
  const { gearTables } = await import("../js/gearSeed.js");
  let n = 0;
  const g = gearTables(gear, () => String(++n));
  assert.equal(g.cameras.length, 5); assert.equal(g.lenses.length, 14); assert.equal(g.holders.length, 4);
  assert.equal(g.accessories.filter((a) => a.kind === "back").length, 2);
  assert.ok(g.holders.every((h) => h.sides.A.status === "empty" && h.sides.B.status === "empty"));
});
