// Gear tab: what is registered, one tab per format that has gear, General,
// Film stock and Lists (packing checklists, Wishlist, Repair, Expendables, To replace).
// One "Add new gear"; every item opens its form, with Delete at the end.
import { html, useState, NavBar, Section, Row, SelectRow, InputRow, TextArea, ToggleRow, ChipBar, Pill, Badge, Tile, BigButton, Stepper, Icon, AutoInput,
  formatColor, statusColor, TAB_COLORS, toast } from "../ui.js";
import { S, save, remove, byId, newHolder, filmByName } from "../store.js";
import { uid } from "../db.js";
import { loadSide, exposeSide, unloadSide } from "../records.js";
import { Fmt, isSheetFormat } from "../core.js";
import { t, num, fmtDate } from "../i18n.js";
import { SettingsView } from "./settings.js";

const C = TAB_COLORS.gear;
const FORMATS = ["135", "120", "4x5", "5x7", "8x10"];
const KINDS = [["camera", "Camera", Icon.camera], ["lens", "Lens", Icon.lens], ["finder", "Finder", Icon.box], ["back", "Back", Icon.box],
  ["holder", "Holder", Icon.holder], ["meter", "Light meter", Icon.meter], ["scanner", "Scanner", Icon.photo], ["other", "Other accessory", Icon.box]];
const kindLabel = (k) => t(KINDS.find((x) => x[0] === k)?.[1] ?? "Other");
const stockUnit = (f) => (isSheetFormat(f) ? "sheets" : "rolls");
const LISTS = [["wishlist", "Wishlist", Icon.star, "Bought"], ["repair", "Repair", Icon.wrench, "Repaired"], ["expendables", "Expendables", Icon.bag, "Archived"], ["toReplace", "To replace", Icon.swap, "Replaced"]];
const money = (v) => (v ? new Intl.NumberFormat(navigator.language, { style: "currency", currency: navigator.language.startsWith("pt") ? "BRL" : "USD", maximumFractionDigits: 0 }).format(v) : "");
const systemLabel = (id) => S.seeds.catalog.systems.find((s) => s.id === id)?.label ?? id ?? "";
const byName = (a, b) => (b.isFavorite - a.isFavorite) || a.name.localeCompare(b.name);

function formatsWithGear() {
  const used = new Set([...S.data.cameras, ...S.data.lenses, ...S.data.holders].map((x) => x.format));
  S.data.accessories.forEach((a) => a.format && used.add(a.format));
  return FORMATS.filter((f) => used.has(f));
}

export function GearView({ nav, part, setPart }) {
  const formats = formatsWithGear();
  const parts = [...formats.map((f) => ({ value: f, label: f, color: formatColor(f) })),
    { value: "general", label: t("General"), color: "var(--fother)" }, { value: "stock", label: t("Film stock"), color: "var(--field)" }, { value: "lists", label: t("Lists"), color: "var(--settings)" }];
  const current = parts.some((p) => p.value === part) ? part : (formats.includes("4x5") ? "4x5" : parts[0].value);
  return html`<div class="screen" style="--accent:${C}">
    <${NavBar} title="" right=${html`<button class="navbtn" aria-label=${t("Settings")} onClick=${() => nav.push(SettingsView, {})}>${Icon.gear()}</button>`} />
    <div class="content">
      <div class="large-title">${t("Gear")}</div>
      <div class="section" style="margin-top:0"><${BigButton} color=${C} icon=${Icon.plus} onClick=${() => nav.push(AddGear, { format: FORMATS.includes(current) ? current : "4x5" })}>${t("Add new gear")}<//></div>
      <div class="section"><${ChipBar} compact items=${parts} selected=${current} onSelect=${setPart} /></div>
      ${current === "general" ? html`<${GeneralTab} nav=${nav} />` : current === "stock" ? html`<${StockTab} nav=${nav} />`
        : current === "lists" ? html`<${ListsTab} nav=${nav} />` : html`<${FormatTab} format=${current} nav=${nav} />`}
    </div></div>`;
}

const favStar = (x) => (x.isFavorite ? html`<span style="color:var(--field);width:16px;display:inline-flex">${Icon.star()}</span>` : null);

function FormatTab({ format, nav }) {
  const color = formatColor(format);
  const cameras = S.data.cameras.filter((c) => c.format === format).sort(byName);
  const lenses = S.data.lenses.filter((l) => l.format === format).sort((a, b) => (b.isFavorite - a.isFavorite) || a.focalLengthMm - b.focalLengthMm);
  const acc = S.data.accessories.filter((a) => a.format === format).sort(byName);
  const holders = S.data.holders.filter((h) => h.format === format).sort((a, b) => a.code.localeCompare(b.code));
  const sidePill = (h, s) => { const i = h.sides[s]; return html`<${Pill} text=${s} color=${statusColor(i.status)} filled=${i.status !== "empty"} />`; };
  return html`
    ${cameras.length ? html`<${Section} title=${t("Cameras")} icon=${Icon.camera} color=${color}>${cameras.map((c) => html`<${Row} onClick=${() => nav.push(GearEditor, { table: "cameras", id: c.id })}>
      <${Tile} icon=${Icon.camera} color=${color} /><span class="grow">${c.name} ${favStar(c)}<div class="sub">${[systemLabel(c.system), c.framesPerRoll ? t("{0} frames", c.framesPerRoll) : ""].filter(Boolean).join(" · ")}</div></span><//>`)}<//>` : null}
    ${lenses.length ? html`<${Section} title=${t("Lenses")} icon=${Icon.lens} color=${color}>${lenses.map((l) => html`<${Row} onClick=${() => nav.push(GearEditor, { table: "lenses", id: l.id })}>
      <${Tile} icon=${Icon.lens} color=${color} /><span class="grow">${l.name} ${favStar(l)}<div class="sub">${[`${l.focalLengthMm} mm`, l.maxAperture ? "f/" + num(Fmt.trim(l.maxAperture)) : "", systemLabel(l.system)].filter(Boolean).join(" · ")}</div></span><//>`)}<//>` : null}
    ${acc.length ? html`<${Section} title=${t("Accessories")} icon=${Icon.box} color=${color}>${acc.map((a) => html`<${Row} onClick=${() => nav.push(GearEditor, { table: "accessories", id: a.id })}>
      <${Tile} icon=${Icon.box} color=${color} /><span class="grow">${a.name} ${favStar(a)}<div class="sub">${[kindLabel(a.kind), a.framesPerRoll ? t("{0} frames", a.framesPerRoll) : ""].filter(Boolean).join(" · ")}</div></span><//>`)}<//>` : null}
    ${holders.length ? html`<${Section} title=${t("Holders")} icon=${Icon.holder} color=${color} footer=${t("Blue = loaded, orange = exposed.")}>${holders.map((h) => html`<${Row} onClick=${() => nav.push(HolderDetail, { id: h.id })}>
      <${Badge} text=${h.code} color=${color} /><span class="grow">${h.brand}<div class="sub">${["A", "B"].map((s) => h.sides[s].filmName ? `${s}: ${h.sides[s].filmName}` : `${s}: ${t("empty")}`).join(" · ")}</div></span>
      ${sidePill(h, "A")} ${sidePill(h, "B")}<//>`)}
      <${Row} onClick=${async () => { const h = await save("holders", newHolder(nextHolderCode(format), holders[holders.length - 1]?.brand ?? "", format)); nav.push(HolderDetail, { id: h.id }); }}
        label=${html`<span style="color:var(--accent)">${t("Add holder")}</span>`} /><//>` : null}`;
}

function GeneralTab({ nav }) {
  const acc = S.data.accessories.filter((a) => !a.format).sort(byName);
  if (!acc.length) return html`<div class="empty">${t(S.data.cameras.length + S.data.lenses.length + S.data.holders.length ? "—" : "No gear yet. Tap Add new gear, or import a gear file in Settings (gear button above).")}</div>`;
  return html`<${Section} title=${t("General")} icon=${Icon.meter} color="var(--fother)">
    ${acc.length ? acc.map((a) => html`<${Row} onClick=${() => nav.push(GearEditor, { table: "accessories", id: a.id })}>
      <${Tile} icon=${a.kind === "meter" ? Icon.meter : a.kind === "scanner" ? Icon.photo : Icon.box} color="var(--fother)" /><span class="grow">${a.name} ${favStar(a)}<div class="sub">${kindLabel(a.kind)}</div></span><//>`)
      : html`<div class="empty">—</div>`}<//>`;
}

const nextHolderCode = (format) => {
  const used = S.data.holders.filter((h) => h.format === format).map((h) => parseInt(h.code.replace(/\D/g, ""), 10)).filter((n) => n > 0);
  return "H" + String((used.length ? Math.max(...used) : 0) + 1).padStart(2, "0");
};

// MARK: Add new gear: format + kind, then the form

function AddGear({ format: start, nav }) {
  const [format, setFormat] = useState(start);
  return html`<div class="screen" style="--accent:${C}">
    <${NavBar} title=${t("Add new gear")} onBack=${nav.pop} />
    <div class="content">
      <${Section} title=${t("Format")}><div class="row"><${ChipBar} items=${FORMATS.map((f) => ({ value: f, label: f, color: formatColor(f) }))} selected=${format} onSelect=${setFormat} /></div><//>
      <${Section} title=${t("What is it?")}>
        ${KINDS.filter(([k]) => k !== "holder" || isSheetFormat(format)).filter(([k]) => k !== "back" || !isSheetFormat(format)).map(([k, label, icon]) => html`<${Row}
          onClick=${async () => {
            if (k === "holder") { const h = await save("holders", newHolder(nextHolderCode(format), "", format)); nav.replace(HolderDetail, { id: h.id }); return; }
            const table = k === "camera" ? "cameras" : k === "lens" ? "lenses" : "accessories";
            nav.replace(GearEditor, { table, isNew: true, preset: { format: k === "meter" || k === "scanner" ? "" : format, kind: k } });
          }}><${Tile} icon=${icon} color=${formatColor(format)} /><span class="grow">${t(label)}</span><//>`)}
      <//>
      <div class="section-foot">${t("Light meters and scanners go to General.")}</div>
    </div></div>`;
}

// MARK: camera / lens / accessory form

const blank = (table, preset) => ({
  cameras: { seedID: "", name: "", format: preset.format, system: "", framesPerRoll: 0, notes: "", isFavorite: false },
  lenses: { seedID: "", name: "", format: preset.format, system: "", focalLengthMm: 0, maxAperture: 0, notes: "", isFavorite: false },
  accessories: { seedID: "", name: "", kind: preset.kind ?? "other", format: preset.format, system: "", framesPerRoll: 0, notes: "", isFavorite: false },
}[table]);

function GearEditor({ table, id, isNew, preset, nav }) {
  const original = id ? byId(table, id) : null;
  const [g, setG] = useState(() => ({ ...(original ?? blank(table, preset)) }));
  if (id && !original) return html`<div class="screen"><${NavBar} title="" onBack=${nav.pop} /></div>`;
  const u = (c) => setG({ ...g, ...c });
  const cat = S.seeds.catalog;
  const suggestions = table === "cameras" ? cat.cameras.filter((c) => !g.format || c.format === g.format)
    : table === "lenses" ? cat.lenses.filter((l) => !g.format || l.format === g.format || (isSheetFormat(g.format) && isSheetFormat(l.format)))
    : cat.accessories.filter((a) => a.kind === g.kind || (g.kind === "other" && !["finder", "back", "meter", "scanner"].includes(a.kind)));
  const systems = cat.systems.filter((s) => !g.format || s.formats.includes(g.format) || (isSheetFormat(g.format) && s.formats.some(isSheetFormat)));
  const pick = (s) => u({ name: s.name, system: s.system ?? g.system, ...(s.focalLengthMm ? { focalLengthMm: s.focalLengthMm, maxAperture: s.maxAperture ?? 0 } : {}),
    ...(s.framesPerRoll ? { framesPerRoll: s.framesPerRoll } : {}) });
  const done = async () => { if (!g.name.trim()) { toast(t("Name")); return; } await save(table, { ...g, name: g.name.trim() }); nav.pop(); };
  const toList = async (list) => { await save("gearLists", newListItem(list, { name: g.name, gearName: g.name, formatRaw: g.format })); toast(t("Saved.")); };
  const title = original ? g.name : t("Add {0}", table === "cameras" ? t("Camera") : table === "lenses" ? t("Lens") : kindLabel(g.kind));
  return html`<div class="screen" style="--accent:${C}">
    <${NavBar} title=${title} onBack=${nav.pop} right=${html`<button class="navbtn" style="font-weight:600" onClick=${done}>${t(isNew ? "Save" : "Done")}</button>`} />
    <div class="content">
      <${Section} footer=${t("Suggestions come from a catalog of known gear; every field can be edited.")}>
        <${AutoInput} label=${t("Name")} value=${g.name} onInput=${(v) => u({ name: v })} suggestions=${suggestions} onPick=${pick}
          render=${(s) => [s.format, s.focalLengthMm ? s.focalLengthMm + " mm" : ""].filter(Boolean).join(" · ")} />
        ${table === "accessories" ? html`<${SelectRow} label=${t("Kind")} value=${g.kind} options=${KINDS.filter(([k]) => !["camera", "lens", "holder"].includes(k)).map(([k, l]) => ({ value: k, label: t(l) }))} onChange=${(v) => u({ kind: v })} />` : null}
        <${SelectRow} label=${t("Format")} value=${g.format} options=${[...(table === "accessories" ? [{ value: "", label: t("General") }] : []), ...FORMATS.map((f) => ({ value: f, label: f }))]} onChange=${(v) => u({ format: v })} />
        <${SelectRow} label=${t("System")} value=${g.system} options=${[{ value: "", label: t("None") }, ...systems.map((s) => ({ value: s.id, label: s.label })),
          ...(g.system && !systems.some((s) => s.id === g.system) ? [{ value: g.system, label: systemLabel(g.system) }] : [])]} onChange=${(v) => u({ system: v })} />
        ${table === "lenses" ? html`
          <${InputRow} label=${t("Focal length (mm)")} value=${g.focalLengthMm || ""} inputmode="decimal" onInput=${(v) => u({ focalLengthMm: Fmt.number(v) ?? 0 })} />
          <${InputRow} label=${t("Max aperture")} value=${g.maxAperture || ""} inputmode="decimal" placeholder="5.6" onInput=${(v) => u({ maxAperture: Fmt.number(v) ?? 0 })} />` : null}
        ${(table === "cameras" && !isSheetFormat(g.format)) || g.kind === "back" ? html`<${InputRow} label=${t("Frames per roll")} value=${g.framesPerRoll || ""} inputmode="numeric" placeholder=${g.format === "135" ? "36" : "12"} onInput=${(v) => u({ framesPerRoll: parseInt(v, 10) || 0 })} />` : null}
        <${ToggleRow} label=${t("Favorite")} checked=${g.isFavorite} onChange=${(v) => u({ isFavorite: v })} />
      <//>
      <${Section} title=${t("Notes")}><${TextArea} value=${g.notes} onInput=${(v) => u({ notes: v })} /><//>
      <div class="section"><${BigButton} color=${C} onClick=${done}>${t(isNew ? "Save" : "Done")}<//></div>
      ${original ? html`
        <div class="section buttons"><${BigButton} tinted color="var(--warning)" icon=${Icon.wrench} onClick=${() => toList("repair")}>${t("Add to Repair")}<//>
          <${BigButton} tinted color="var(--settings)" icon=${Icon.swap} onClick=${() => toList("toReplace")}>${t("Add to To replace")}<//></div>
        <div class="section"><${BigButton} tinted color="var(--danger)" icon=${Icon.trash} onClick=${async () => { if (confirm(t("Delete") + " " + g.name + "?")) { await remove(table, id); nav.pop(); } }}>${t("Delete")}<//></div>` : null}
    </div></div>`;
}

// MARK: holder (sides A and B: load, expose, unload)

function HolderDetail({ id, nav }) {
  const h = byId("holders", id);
  const [loading, setLoading] = useState(null);
  const [otherFilm, setOtherFilm] = useState("");
  if (!h) return html`<div class="screen"><${NavBar} title="" onBack=${nav.pop} /></div>`;
  const u = (c) => save("holders", { ...h, ...c });
  const events = S.data.holderEvents.filter((e) => e.holderId === h.id).sort((a, b) => b.date - a.date).slice(0, 30);
  const stock = S.data.filmStock.filter((s) => s.format === h.format && s.quantity > 0);
  const films = [...new Set([...S.seeds.films.filter((f) => f.formats.includes(h.format)).map((f) => f.name), ...S.seeds.catalog.films])];
  const statusText = (s) => t(s === "loaded" ? "Loaded" : s === "exposed" ? "Exposed" : "Empty");
  const actionText = (a) => t(a === "load" ? "Load" : a === "expose" ? "Expose" : "Unload");
  return html`<div class="screen" style="--accent:${C}">
    <${NavBar} title=${h.code} onBack=${nav.pop} />
    <div class="content">
      <${Section} title=${t("Holder")} icon=${Icon.holder} color=${formatColor(h.format)}>
        <${InputRow} label=${t("Code")} value=${h.code} onInput=${(v) => u({ code: v })} />
        <${AutoInput} label=${t("Brand")} value=${h.brand} onInput=${(v) => u({ brand: v })} suggestions=${S.seeds.catalog.holderBrands} onPick=${(s) => u({ brand: s })} />
        <${Row} label=${t("Format")} value=${html`<${Pill} text=${h.format} color=${formatColor(h.format)} />`} />
      <//>
      ${["A", "B"].map((side) => {
        const i = h.sides[side];
        return html`<${Section} title=${`${h.code}${side}`} trailing=${html`<${Pill} text=${statusText(i.status)} color=${statusColor(i.status)} filled=${i.status !== "empty"} />`}>
          ${i.filmName ? html`<${Row} label=${t("Film")} value=${i.filmName} />` : null}
          ${i.loadedAt ? html`<${Row} label=${t("Loaded")} value=${fmtDate(i.loadedAt)} />` : null}
          ${i.status === "empty" && loading !== side ? html`<${Row} onClick=${() => setLoading(side)} label=${html`<span style="color:var(--loaded)">${t("Load film…")}</span>`} />` : null}
          ${i.status === "empty" && loading === side ? html`
            ${stock.map((s) => html`<${Row} onClick=${async () => { await loadSide(h, side, s.filmName, s.filmSeedID, s); setLoading(null); }}
              label=${s.filmName} sub=${t("From stock")} value=${`${s.quantity} ${t(stockUnit(s.format))}`} />`)}
            <${AutoInput} label=${t("Other film")} value=${otherFilm} onInput=${setOtherFilm} suggestions=${films} onPick=${setOtherFilm} />
            <div class="row buttons"><${BigButton} tinted onClick=${() => setLoading(null)}>${t("Cancel")}<//>
              <${BigButton} color="var(--loaded)" disabled=${!otherFilm.trim()} onClick=${async () => { await loadSide(h, side, otherFilm.trim(), filmByName(otherFilm.trim())?.id ?? "", null); setOtherFilm(""); setLoading(null); }}>${t("Load")}<//></div>` : null}
          ${i.status === "loaded" ? html`<div class="row buttons"><${BigButton} color="var(--exposed)" onClick=${() => exposeSide(h, side)}>${t("Mark exposed")}<//>
            <${BigButton} tinted onClick=${() => unloadSide(h, side, true)}>${t("Unload unexposed")}<//></div>` : null}
          ${i.status === "exposed" ? html`<div class="row"><div class="grow"><${BigButton} tinted color="var(--exposed)" onClick=${() => unloadSide(h, side, false)}>${t("Unload (to develop)")}<//></div></div>` : null}
        <//>`;
      })}
      <${Section} title=${t("Notes")}><${TextArea} value=${h.notes} onInput=${(v) => u({ notes: v })} /><//>
      ${events.length ? html`<${Section} title=${t("History")}>${events.map((e) => html`<${Row} label=${`${h.code}${e.side} · ${actionText(e.action)}`} sub=${e.filmName} value=${fmtDate(e.date)} />`)}<//>` : null}
      <div class="section"><${BigButton} tinted color="var(--danger)" icon=${Icon.trash} onClick=${async () => { if (confirm(t("Delete") + " " + h.code + "?")) { await remove("holders", h.id); nav.pop(); } }}>${t("Delete")}<//></div>
    </div></div>`;
}

// MARK: film stock

function StockTab({ nav }) {
  const groups = FORMATS.map((f) => [f, S.data.filmStock.filter((s) => s.format === f).sort(byNameFilm)]).filter(([, l]) => l.length);
  return html`
    <div class="section" style="margin-top:0"><${BigButton} tinted color="var(--field)" icon=${Icon.plus} onClick=${() => nav.push(StockEditor, {})}>${t("Add film to stock")}<//></div>
    ${groups.length ? groups.map(([f, list]) => html`<${Section} title=${f} icon=${Icon.film} color=${formatColor(f)} trailing=${`${list.reduce((a, s) => a + s.quantity, 0)} ${t(stockUnit(f))}`}>
      ${list.map((s) => html`<${Row} onClick=${() => nav.push(StockEditor, { id: s.id })} label=${html`${s.filmName} ${favStar(s)}`}
        sub=${[s.expiry ? t("Expiry") + " " + new Date(s.expiry).toLocaleDateString() : "", s.storage].filter(Boolean).join(" · ")} value=${`${s.quantity}`} />`)}<//>`)
      : html`<div class="empty">${t("No entries yet.")}</div>`}`;
}
const byNameFilm = (a, b) => (b.isFavorite - a.isFavorite) || a.filmName.localeCompare(b.filmName);

function StockEditor({ id, nav }) {
  const original = id ? byId("filmStock", id) : null;
  const [s, setS] = useState(() => ({ ...(original ?? { filmSeedID: "", filmName: "", format: "4x5", quantity: 10, expiry: null, storage: "", notes: "", isFavorite: false }) }));
  const u = (c) => setS({ ...s, ...c });
  const films = [...S.seeds.films.map((f) => f.name), ...S.seeds.catalog.films.filter((n) => !S.seeds.films.some((f) => f.name === n))];
  const done = async () => { if (!s.filmName.trim()) return; await save("filmStock", { ...s, filmName: s.filmName.trim(), filmSeedID: filmByName(s.filmName.trim())?.id ?? "" }); nav.pop(); };
  return html`<div class="screen" style="--accent:${C}">
    <${NavBar} title=${original ? s.filmName : t("Add film to stock")} onBack=${nav.pop} right=${html`<button class="navbtn" style="font-weight:600" onClick=${done}>${t(original ? "Done" : "Save")}</button>`} />
    <div class="content">
      <${Section}>
        <${AutoInput} label=${t("Film")} value=${s.filmName} onInput=${(v) => u({ filmName: v })} suggestions=${films} onPick=${(v) => u({ filmName: v })} />
        <div class="row"><${ChipBar} fill items=${FORMATS.map((f) => ({ value: f, label: f, color: formatColor(f) }))} selected=${s.format} onSelect=${(v) => u({ format: v })} /></div>
        <div class="row"><span class="label">${t("Quantity")}: <b class="num">${s.quantity}</b> ${t(stockUnit(s.format))}</span>
          <${Stepper} value=${s.quantity} min=${0} max=${9999} onChange=${(v) => u({ quantity: v })} /></div>
        <${InputRow} label=${t("Expiry")} type="date" value=${s.expiry ? new Date(s.expiry).toISOString().slice(0, 10) : ""} onInput=${(v) => u({ expiry: v ? new Date(v + "T12:00").getTime() : null })} />
        <${InputRow} label=${t("Storage place")} value=${s.storage} placeholder=${t("fridge, freezer…")} onInput=${(v) => u({ storage: v })} />
        <${ToggleRow} label=${t("Favorite")} checked=${s.isFavorite} onChange=${(v) => u({ isFavorite: v })} />
      <//>
      <${Section} title=${t("Notes")}><${TextArea} value=${s.notes} onInput=${(v) => u({ notes: v })} /><//>
      <div class="section"><${BigButton} color=${C} disabled=${!s.filmName.trim()} onClick=${done}>${t(original ? "Done" : "Save")}<//></div>
      ${original ? html`<div class="section"><${BigButton} tinted color="var(--danger)" icon=${Icon.trash} onClick=${async () => { await remove("filmStock", id); nav.pop(); }}>${t("Delete")}<//></div>` : null}
    </div></div>`;
}

// MARK: lists

const newListItem = (list, extra = {}) => ({ id: uid(), list, name: "", formatRaw: "", gearName: "", details: "", place: "", price: 0, quantity: 0,
  minQuantity: 0, unit: "", link: "", date: null, isDone: false, createdAt: Date.now(), ...extra });

function ListsTab({ nav }) {
  const [showDone, setShowDone] = useState(false);
  const checklists = [...S.data.checklists].sort((a, b) => b.createdAt - a.createdAt);
  return html`
    <${Section} title=${t("Packing checklists")} icon=${Icon.bag} color="var(--settings)" footer=${t("A new checklist can start with all the gear of a format. Tick items as you pack; Reset before the next trip.")}>
      ${checklists.map((c) => { const done = c.items.filter((i) => i.isChecked).length;
        return html`<${Row} onClick=${() => nav.push(ChecklistDetail, { id: c.id })} label=${c.name || t("Checklist")} value=${t("{0}/{1} packed", done, c.items.length)} />`; })}
      <${Row} onClick=${() => nav.push(NewChecklist, {})} label=${html`<span style="color:var(--accent)">${t("New checklist")}</span>`} />
    <//>
    ${LISTS.map(([list, label, icon, doneLabel]) => {
      const items = S.data.gearLists.filter((i) => i.list === list && (showDone || !i.isDone)).sort((a, b) => a.isDone - b.isDone || b.createdAt - a.createdAt);
      const total = list === "wishlist" ? items.filter((i) => !i.isDone).reduce((a, i) => a + (i.price || 0), 0) : 0;
      const low = list === "expendables" ? items.filter((i) => !i.isDone && i.quantity <= i.minQuantity).length : 0;
      return html`<${Section} title=${t(label)} icon=${icon} color="var(--settings)" trailing=${low ? t("{0} running low", low) : ""} footer=${total ? `${t("Total")}: ${money(total)}` : ""}>
        ${items.map((i) => html`<${Row} onClick=${() => nav.push(ListItemEditor, { id: i.id })} label=${html`<span style=${i.isDone ? "text-decoration:line-through;color:var(--text2)" : ""}>${i.name}</span>`}
          sub=${[i.details, i.place, list === "expendables" ? `${i.quantity} ${i.unit}` : "", i.isDone ? t(doneLabel) : ""].filter(Boolean).join(" · ")}
          value=${i.price ? money(i.price) : list === "expendables" && i.quantity <= i.minQuantity && !i.isDone ? html`<${Pill} text=${t("Low")} color="var(--warning)" />` : ""} />`)}
        <${Row} onClick=${() => nav.push(ListItemEditor, { list })} label=${html`<span style="color:var(--accent)">${t("Add item")}</span>`} />
      <//>`;
    })}
    <${Section}><${ToggleRow} label=${t("Show done items")} checked=${showDone} onChange=${setShowDone} /><//>`;
}

function ListItemEditor({ id, list, nav }) {
  const original = id ? byId("gearLists", id) : null;
  const [i, setI] = useState(() => ({ ...(original ?? newListItem(list)) }));
  const u = (c) => setI({ ...i, ...c });
  const L = LISTS.find((x) => x[0] === i.list);
  const done = async () => { if (!i.name.trim()) return; await save("gearLists", { ...i, name: i.name.trim() }); nav.pop(); };
  const gearNames = [...S.data.cameras, ...S.data.lenses, ...S.data.accessories].map((g) => g.name);
  return html`<div class="screen" style="--accent:var(--settings)">
    <${NavBar} title=${t(L[1])} onBack=${nav.pop} right=${html`<button class="navbtn" style="font-weight:600" onClick=${done}>${t(original ? "Done" : "Save")}</button>`} />
    <div class="content">
      <${Section}>
        <${AutoInput} label=${t("Name")} value=${i.name} onInput=${(v) => u({ name: v })} suggestions=${i.list === "wishlist" ? S.seeds.catalog.lenses.concat(S.seeds.catalog.cameras) : gearNames} onPick=${(s) => u({ name: s.name ?? s, gearName: s.name ? "" : s })} />
        <${InputRow} label=${t(i.list === "repair" ? "Problem" : i.list === "toReplace" ? "Why / replace with" : "Details")} value=${i.details} onInput=${(v) => u({ details: v })} />
        <${InputRow} label=${t(i.list === "repair" ? "Repair service" : "Where")} value=${i.place} onInput=${(v) => u({ place: v })} />
        ${i.list !== "expendables" ? html`<${InputRow} label=${t("Price")} value=${i.price || ""} inputmode="decimal" onInput=${(v) => u({ price: Fmt.number(v) ?? 0 })} />` : html`
          <div class="row"><span class="label">${t("Quantity")}: <b class="num">${i.quantity}</b></span><${Stepper} value=${i.quantity} min=${0} onChange=${(v) => u({ quantity: v })} /></div>
          <div class="row"><span class="label">${t("Warn at")}: <b class="num">${i.minQuantity}</b></span><${Stepper} value=${i.minQuantity} min=${0} onChange=${(v) => u({ minQuantity: v })} /></div>
          <${InputRow} label=${t("Unit")} value=${i.unit} placeholder=${t("rolls, bottles, packs…")} onInput=${(v) => u({ unit: v })} />`}
        <${InputRow} label=${t("Link")} type="url" value=${i.link} onInput=${(v) => u({ link: v })} />
        ${i.list === "repair" ? html`<${InputRow} label=${t("Sent on")} type="date" value=${i.date ? new Date(i.date).toISOString().slice(0, 10) : ""} onInput=${(v) => u({ date: v ? new Date(v + "T12:00").getTime() : null })} />` : null}
        <${ToggleRow} label=${t(L[3])} checked=${i.isDone} onChange=${(v) => u({ isDone: v })} />
      <//>
      ${i.link ? html`<div class="section"><a href=${i.link} target="_blank" rel="noopener">${i.link}</a></div>` : null}
      <div class="section"><${BigButton} color="var(--settings)" disabled=${!i.name.trim()} onClick=${done}>${t(original ? "Done" : "Save")}<//></div>
      ${original ? html`<div class="section"><${BigButton} tinted color="var(--danger)" icon=${Icon.trash} onClick=${async () => { await remove("gearLists", id); nav.pop(); }}>${t("Delete")}<//></div>` : null}
    </div></div>`;
}

function NewChecklist({ nav }) {
  const [name, setName] = useState("");
  const [format, setFormat] = useState("");
  const create = async () => {
    const items = [];
    const add = (n, group) => items.push({ id: uid(), name: n, group, order: items.length, isChecked: false });
    if (format) {
      S.data.cameras.filter((c) => c.format === format).forEach((c) => add(c.name, "Cameras"));
      S.data.lenses.filter((l) => l.format === format).forEach((l) => add(l.name, "Lenses"));
      S.data.accessories.filter((a) => a.format === format).forEach((a) => add(a.name, "Accessories"));
      S.data.holders.filter((h) => h.format === format).forEach((h) => add(`${h.code} (A: ${h.sides.A.filmName || "—"}, B: ${h.sides.B.filmName || "—"})`, "Holders"));
      S.data.filmStock.filter((s) => s.format === format && s.quantity > 0).forEach((s) => add(s.filmName, "Film"));
      S.data.accessories.filter((a) => a.kind === "meter").forEach((a) => add(a.name, "Accessories"));
      S.data.gearLists.filter((i) => i.list === "expendables" && !i.isDone).forEach((i) => add(i.name, "Other"));
      (isSheetFormat(format) ? ["Tripod", "Dark cloth", "Loupe", "Cable release", "Notebook"] : ["Tripod", "Cable release"]).forEach((n) => add(t(n), "Other"));
    }
    const c = await save("checklists", { id: uid(), name: name.trim() || (format ? `${format} trip` : t("Checklist")), format, createdAt: Date.now(), items });
    nav.replace(ChecklistDetail, { id: c.id });
  };
  return html`<div class="screen" style="--accent:var(--settings)">
    <${NavBar} title=${t("New checklist")} onBack=${nav.pop} right=${html`<button class="navbtn" style="font-weight:600" onClick=${create}>${t("Create")}</button>`} />
    <div class="content">
      <${Section}><${InputRow} label=${t("Name")} value=${name} placeholder=${t("4x5 landscape trip")} onInput=${setName} /><//>
      <${Section} title=${t("Start with the gear of")}>
        <div class="row"><${ChipBar} items=${[{ value: "", label: t("Nothing (empty)"), color: "var(--fother)" }, ...formatsWithGear().map((f) => ({ value: f, label: f, color: formatColor(f) }))]} selected=${format} onSelect=${setFormat} /></div>
      <//>
      <div class="section"><${BigButton} color="var(--settings)" onClick=${create}>${t("Create")}<//></div>
    </div></div>`;
}

function ChecklistDetail({ id, nav }) {
  const c = byId("checklists", id);
  const [newItem, setNewItem] = useState("");
  if (!c) return html`<div class="screen"><${NavBar} title="" onBack=${nav.pop} /></div>`;
  const u = (items) => save("checklists", { ...c, items });
  const groups = [...new Set(c.items.map((i) => i.group))];
  const done = c.items.filter((i) => i.isChecked).length;
  return html`<div class="screen" style="--accent:var(--settings)">
    <${NavBar} title=${c.name} onBack=${nav.pop} right=${html`<button class="navbtn" onClick=${() => u(c.items.map((i) => ({ ...i, isChecked: false })))}>${t("Reset")}</button>`} />
    <div class="content">
      <div class="hint" style="font-size:15px;margin-top:8px">${t("{0} of {1} packed", done, c.items.length)}</div>
      ${groups.map((g) => html`<${Section} title=${t(g)}>${c.items.filter((i) => i.group === g).sort((a, b) => a.order - b.order).map((i) => html`<${Row} chevron=${false}
        onClick=${() => u(c.items.map((x) => (x.id === i.id ? { ...x, isChecked: !x.isChecked } : x)))}>
        <span style="color:${i.isChecked ? "var(--done)" : "var(--text3)"};width:24px;display:inline-flex">${i.isChecked ? Icon.check() : "○"}</span>
        <span class="grow" style=${i.isChecked ? "color:var(--text2)" : ""}>${i.name}</span>
        <button class="navbtn" style="color:var(--text3)" onClick=${(e) => { e.stopPropagation(); u(c.items.filter((x) => x.id !== i.id)); }}>✕</button><//>`)}<//>`)}
      <${Section} title=${t("Add item")}>
        <div class="row"><input class="left" value=${newItem} placeholder=${t("Item")} onInput=${(e) => setNewItem(e.target.value)} />
          <button class="chip" style="--c:var(--settings)" disabled=${!newItem.trim()} onClick=${() => { u([...c.items, { id: uid(), name: newItem.trim(), group: "Other", order: c.items.length, isChecked: false }]); setNewItem(""); }}>${t("Add")}</button></div>
      <//>
      <div class="section"><${BigButton} tinted color="var(--danger)" icon=${Icon.trash} onClick=${async () => { if (confirm(t("Delete") + "?")) { await remove("checklists", c.id); nav.pop(); } }}>${t("Delete")}<//></div>
    </div></div>`;
}
