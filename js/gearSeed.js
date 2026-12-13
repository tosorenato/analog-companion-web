// Turns a gear list in the gear.json format (AnalogCore) into Gear records.
// Used by tools/make-gear-file.mjs to make a personal "gear file" that is
// imported in Settings; the public web app itself starts with no gear.
export const emptySide = () => ({ status: "empty", filmName: "", filmSeedID: "", loadedAt: null });
export const newHolder = (id, code, brand, format) => ({ id, code, brand, format, notes: "", isFavorite: false,
  sides: { A: emptySide(), B: emptySide() } });

export function gearTables(g, uid) {
  return {
    cameras: g.cameras.map((c) => ({ id: uid(), seedID: c.id, name: c.name, format: c.format, system: c.system,
      framesPerRoll: c.framesPerRoll ?? 0, notes: "", isFavorite: false })),
    lenses: g.lenses.map((l) => ({ id: uid(), seedID: l.id, name: l.name, format: l.format, system: l.system,
      focalLengthMm: l.focalLengthMm, maxAperture: l.maxAperture ?? 0, notes: "", isFavorite: false })),
    accessories: [
      ...(g.backs ?? []).map((b) => ({ id: uid(), seedID: b.id, name: b.name, kind: "back", format: "120", system: b.system,
        framesPerRoll: b.framesPerRoll ?? 0, notes: "", isFavorite: false })),
      ...(g.accessories ?? []).map((a) => ({ id: uid(), seedID: a.id, name: a.name, kind: a.kind, format: a.format, system: a.system,
        framesPerRoll: 0, notes: "", isFavorite: false })),
    ],
    holders: (g.holders ?? []).map((h) => newHolder(uid(), h.code, h.brand, h.format)),
  };
}
