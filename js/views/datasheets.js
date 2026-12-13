// Datasheets tab: Log, Sessions, Rolls & Sheets, Lab (guides as PDF).
// Every sheet, frame, roll and session opens in General / Notes / Development.
import { html, useState, NavBar, Section, Row, SelectRow, InputRow, TextArea, ChipBar, Segmented, Pill, Badge, BigButton, Stepper, Icon, PhotoButton,
  formatColor, statusColor, TAB_COLORS, toast } from "../ui.js";
import { S, save, byId, photosOf, photoURL, addPhoto, remove, prefs } from "../store.js";
import { uid } from "../db.js";
import { TimeFormat, Fmt, isSheetFormat } from "../core.js";
import { t, num, fmtDate } from "../i18n.js";
import { LOCATIONS, locationLabel, PROCESSES, processLabel, devText, isFrame, sheetPosition, sheetTitle, sessionTitle, framesOf,
  sheetsOfSession, rollsOfSession, nextGuideCode, guideRows, guideChanges, addGuideVersion, markGuideReturned, latestVersion } from "../records.js";
import { labGuidePDF, guideFileName } from "../pdf.js";
import { shareFile } from "../export.js";
import { sourceLabel, warningMessage, stopsText } from "../fieldSession.js";

const C = TAB_COLORS.datasheets;
const upd = (table, rec, changes) => save(table, { ...rec, ...changes });
const PARTS = [["log", "Log", C], ["sessions", "Sessions", "var(--f135)"], ["rolls", "Rolls & Sheets", "var(--f120)"], ["lab", "Lab", "var(--field)"]];

export function DatasheetsView({ nav, part, setPart, newLog }) {
  return html`<div class="screen" style="--accent:${C}">
    <${NavBar} title="" />
    <div class="content">
      <div class="large-title">${t("Datasheets")}</div>
      <${ChipBar} compact items=${PARTS.map(([v, l, c]) => ({ value: v, label: t(l), color: c }))} selected=${part} onSelect=${setPart} />
      ${part === "log" ? html`<${LogList} nav=${nav} newLog=${newLog} />` : part === "sessions" ? html`<${SessionList} nav=${nav} />`
        : part === "rolls" ? html`<${RollsAndSheets} nav=${nav} />` : html`<${LabList} nav=${nav} />`}
    </div></div>`;
}

// MARK: Log

const sheetLine = (s) => [sheetPosition(s), s.filmName, s.finalSeconds ? num(`${TimeFormat.display(s.finalSeconds)} · f/${Fmt.trim(s.finalAperture)}`) : ""].filter(Boolean).join(" · ");

function SheetRow({ s, nav }) {
  const thumb = photosOf("sheet", s.id)[0];
  return html`<${Row} onClick=${() => nav.push(SheetDetail, { id: s.id })}>
    ${thumb ? html`<img src=${photoURL(thumb)} style="width:44px;height:44px;border-radius:10px;object-fit:cover;flex:none" />` : html`<${Badge} text=${s.format} color=${formatColor(s.format)} />`}
    <span class="grow entry"><span><div class="t">${sheetTitle(s)}</div><div class="s">${sheetLine(s)}</div><div class="s">${fmtDate(s.createdAt)}</div></span></span>
  <//>`;
}

function LogList({ nav, newLog }) {
  const [q, setQ] = useState("");
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const all = S.data.sheets.filter((s) => !s.isHidden).sort((a, b) => b.createdAt - a.createdAt);
  const list = words.length ? all.filter((s) => {
    const hay = [s.subject, s.notes, s.filmName, s.holderCode, s.rollCode, s.sheetNumber, s.cameraName, s.lensName, s.format, byId("sessions", s.sessionId)?.name].join(" ").toLowerCase();
    return words.every((w) => hay.includes(w));
  }) : all;
  return html`
    <div class="section"><${BigButton} color=${C} icon=${Icon.edit} onClick=${newLog}>${t("New log from the Field")}<//>
      <div class="section-foot">${t("Everything set in the Field is pulled in: gear, filters, exposure, reciprocity, plus date, time and GPS.")}</div></div>
    <${Section} title=${t("Log")} icon=${Icon.list} color=${C} trailing=${all.length === 1 ? t("1 entry") : t("{0} entries", all.length)}>
      ${all.length > 3 ? html`<${InputRow} value=${q} placeholder=${t("Search")} onInput=${setQ} type="search" />` : null}
      ${list.length ? list.map((s) => html`<${SheetRow} s=${s} nav=${nav} />`) : html`<div class="empty">${t("No entries yet.")}</div>`}
    <//>`;
}

// MARK: Sessions

function SessionList({ nav }) {
  const list = S.data.sessions.filter((x) => !x.isHidden).sort((a, b) => b.startedAt - a.startedAt);
  const create = async () => {
    const x = await save("sessions", { id: uid(), name: "", startedAt: Date.now(), place: "", notes: "", indexCode: "", archiveFolder: "", archiveLocation: "", scanTag: "", isHidden: false });
    nav.push(SessionDetail, { id: x.id });
  };
  return html`
    <div class="section"><${BigButton} color="var(--f135)" icon=${Icon.plus} onClick=${create}>${t("New session")}<//></div>
    <${Section} title=${t("Sessions")} icon=${Icon.session} color="var(--f135)" trailing=${String(list.length)}>
      ${list.length ? list.map((x) => {
        const n = sheetsOfSession(x).length, rolls = rollsOfSession(x).length;
        return html`<${Row} onClick=${() => nav.push(SessionDetail, { id: x.id })} label=${html`<div class="t" style="font-weight:600">${sessionTitle(x)}</div>`}
          sub=${[fmtDate(x.startedAt, false), x.place, x.indexCode, n ? t("{0} sheets", n) : "", rolls ? t("{0} rolls", rolls) : ""].filter(Boolean).join(" · ")} />`;
      }) : html`<div class="empty">${t("A session groups sheets and rolls of one body of work. Name it and add the physical index later in Datasheets › Sessions.")}</div>`}
    <//>`;
}

// MARK: Rolls & Sheets

function RollsAndSheets({ nav }) {
  const sheets = S.data.sheets.filter((s) => !s.isHidden && !isFrame(s)).sort((a, b) => b.createdAt - a.createdAt);
  const rolls = S.data.rolls.filter((r) => !r.isHidden).sort((a, b) => b.startedAt - a.startedAt);
  return html`
    <${Section} title=${t("Rolls")} icon=${Icon.roll} color="var(--f120)" trailing=${String(rolls.length)}>
      ${rolls.length ? rolls.map((r) => html`<${Row} onClick=${() => nav.push(RollDetail, { id: r.id })}>
        <${Badge} text=${r.format} color=${formatColor(r.format)} />
        <span class="grow entry"><span><div class="t">${r.code}</div><div class="s">${[r.filmName, t("{0} frames", framesOf(r).length), r.cameraName].filter(Boolean).join(" · ")}</div>
          <div class="s">${fmtDate(r.startedAt, false)} · ${locationLabel(r.location)}</div></span></span><//>`)
        : html`<div class="empty">${t("No entries yet.")}</div>`}
    <//>
    <${Section} title=${t("Sheets")} icon=${Icon.holder} color="var(--f4x5)" trailing=${String(sheets.length)}>
      ${sheets.length ? sheets.map((s) => html`<${SheetRow} s=${s} nav=${nav} />`) : html`<div class="empty">${t("No entries yet.")}</div>`}
    <//>`;
}

// MARK: shared pieces

function ImagesSection({ ownerType, ownerId, color, nav }) {
  const photos = photosOf(ownerType, ownerId);
  return html`<${Section} title=${t("Images")} icon=${Icon.photo} color=${color} trailing=${photos.length ? String(photos.length) : ""}>
    ${photos.length ? html`<div class="thumbs">${photos.map((p) => html`<img src=${photoURL(p)} onClick=${() => nav.push(PhotoView, { id: p.id })} />`)}</div>` : null}
    <div class="row"><div class="grow"><${PhotoButton} color=${color} label=${t("Add image")} onFile=${(f) => addPhoto(f, ownerType, ownerId, ownerType === "sheet" ? "reference" : "other")} /></div></div>
  <//>`;
}

export function PhotoView({ id, nav }) {
  const p = byId("photos", id);
  if (!p) return html`<div class="screen"><${NavBar} title="" onBack=${nav.pop} /></div>`;
  return html`<div class="screen"><${NavBar} title=${fmtDate(p.takenAt)} onBack=${nav.pop} />
    <div class="content"><img class="photo-full" src=${photoURL(p)} />
      <${Section}><${InputRow} label=${t("Caption")} value=${p.caption} onInput=${(v) => upd("photos", p, { caption: v })} /><//>
      <div class="section buttons">
        <${BigButton} tinted icon=${Icon.share} onClick=${() => shareFile(p.blob, `photo-${p.id.slice(0, 8)}.jpg`)}>${t("Share")}<//>
        <${BigButton} tinted color="var(--danger)" icon=${Icon.trash} onClick=${async () => { if (confirm(t("Delete image") + "?")) { await remove("photos", p.id); nav.pop(); } }}>${t("Delete")}<//>
      </div></div></div>`;
}

function DevelopmentSection({ rec, table, note }) {
  return html`<${Section} title=${t("Development")} icon=${Icon.film} color=${C} footer=${note}>
    <div class="row"><${Segmented} items=${PROCESSES.map((p) => ({ value: p, label: processLabel(p) }))} selected=${rec.devProcess} onSelect=${(v) => upd(table, rec, { devProcess: v, devStops: v === "normal" ? 0 : rec.devStops || 1 })} /></div>
    ${rec.devProcess !== "normal" ? html`<div class="row"><span class="label">${num(Fmt.trim(rec.devStops))} ${t(Math.abs(rec.devStops) === 1 ? "stop" : "stops")}</span>
      <${Stepper} value=${rec.devStops} min=${0.5} max=${4} step=${0.5} onChange=${(v) => upd(table, rec, { devStops: v })} /></div>` : null}
    <${TextArea} value=${rec.devNotes} placeholder=${t("Developer, dilution, agitation, notes for the lab")} onInput=${(v) => upd(table, rec, { devNotes: v })} />
    <${SelectRow} label=${t("Status")} value=${rec.location} options=${LOCATIONS.map((l) => ({ value: l, label: locationLabel(l) }))} onChange=${(v) => upd(table, rec, { location: v })} />
  <//>`;
}

function IndexSection({ rec, table }) {
  return html`<${Section} title=${t("Physical index")} icon=${Icon.folder} color="var(--f5x7)">
    <${InputRow} label=${t("Folder / binder")} value=${rec.archiveFolder} onInput=${(v) => upd(table, rec, { archiveFolder: v })} />
    <${InputRow} label=${t("Position")} value=${rec.archivePosition} onInput=${(v) => upd(table, rec, { archivePosition: v })} />
    <${InputRow} label=${t("Scan tag")} value=${rec.scanTag} onInput=${(v) => upd(table, rec, { scanTag: v })} />
  <//>`;
}

const sessionOptions = () => [{ value: "", label: t("None") }, ...S.data.sessions.filter((x) => !x.isHidden).sort((a, b) => b.startedAt - a.startedAt).map((x) => ({ value: x.id, label: sessionTitle(x) }))];
const PartBar = ({ tab, setTab }) => html`<div class="section"><${Segmented} items=${[{ value: "general", label: t("General") }, { value: "notes", label: t("Notes") }, { value: "dev", label: t("Development") }]} selected=${tab} onSelect=${setTab} /></div>`;
const hideButton = (table, rec, nav) => html`<div class="section"><${BigButton} tinted color="var(--danger)" icon=${Icon.trash}
  onClick=${async () => { if (confirm(t("Delete this entry?"))) { await upd(table, rec, { isHidden: true }); nav.pop(); } }}>${t("Delete")}<//></div>`;

// MARK: Sheet / frame

export function SheetDetail({ id, nav }) {
  const [tab, setTab] = useState("general");
  const s = byId("sheets", id);
  if (!s) return html`<div class="screen"><${NavBar} title="" onBack=${nav.pop} /></div>`;
  const roll = s.rollId ? byId("rolls", s.rollId) : null;
  const film = S.seeds.films.find((f) => f.name === s.filmName);
  const warnings = (s.warnings || "").split(",").filter(Boolean);
  return html`<div class="screen" style="--accent:${C}">
    <${NavBar} title=${sheetPosition(s)} onBack=${nav.pop} />
    <div class="content">
      <${PartBar} tab=${tab} setTab=${setTab} />
      ${tab === "general" ? html`
        <${Section}>
          <${InputRow} label=${t("Subject")} value=${s.subject} onInput=${(v) => upd("sheets", s, { subject: v })} />
          ${!isFrame(s) ? html`<${InputRow} label=${t("Sheet number")} value=${s.sheetNumber} placeholder="—" onInput=${(v) => upd("sheets", s, { sheetNumber: v })} />` : null}
          <${Row} label=${t("Date")} value=${fmtDate(s.createdAt)} />
          ${isFrame(s) ? html`<${Row} label=${t("Roll")} value=${s.rollCode} onClick=${roll ? () => nav.push(RollDetail, { id: roll.id }) : undefined} />
            <${Row} label=${t("Frame")} value=${String(s.frameNumber)} />`
          : html`<${SelectRow} label=${t("Session")} value=${s.sessionId} options=${sessionOptions()} onChange=${(v) => upd("sheets", s, { sessionId: v })} />
            <${Row} label=${t("Holder")} value=${s.holderCode || "—"} />`}
          <${Row} label=${t("Format")} value=${html`<${Pill} text=${s.format} color=${formatColor(s.format)} />`} />
          <${Row} label=${t("Camera")} value=${s.cameraName || "—"} />
          <${Row} label=${t("Lens")} value=${s.lensName || "—"} />
          <${Row} label=${t("Film")} value=${s.filmName ? `${s.filmName}${s.filmISO ? " · ISO " + s.filmISO : ""}` : "—"} />
          ${s.latitude != null ? html`<${Row} label="GPS" value=${`${s.latitude.toFixed(5)}, ${s.longitude.toFixed(5)}`}
            onClick=${() => window.open(`https://maps.apple.com/?ll=${s.latitude},${s.longitude}&q=${encodeURIComponent(sheetTitle(s))}`, "_blank")} />` : null}
        <//>
        <${ImagesSection} ownerType="sheet" ownerId=${s.id} color=${C} nav=${nav} />
        <${Section} title=${t("Technical log")} icon=${Icon.doc} color=${C}>
          <${Row} label=${t("Metered")} value=${num(`${TimeFormat.display(s.meteredSeconds)} · f/${Fmt.trim(s.meteredAperture)}`)} />
          ${s.filterName ? html`<${Row} label=${t("Filters")} sub=${s.filterName} value=${stopsText(s.filterStops)} />` : null}
          ${s.bellowsExtensionMm ? html`<${Row} label=${t("Bellows")} value=${`${num(Fmt.trim(Math.round(s.bellowsExtensionMm)))} mm · ${stopsText(s.bellowsStops)}`} />` : null}
          <${Row} label=${t("Effective time")} value=${num(TimeFormat.display(s.effectiveSeconds))} />
          <${Row} label=${t("Reciprocity")} sub=${s.reciprocityModelLabel ? sourceLabel(s.reciprocitySource) : ""} value=${s.reciprocityModelLabel || t("None")} />
          <${Row} label=${t("Correct exposure")} value=${num(`${TimeFormat.display(s.finalSeconds)} · f/${Fmt.trim(s.finalAperture)}`)} />
          ${s.devAdjustmentPercent && Math.round(s.devAdjustmentPercent) !== 0 ? html`<${Row} label=${t("Reciprocity dev. adj.")} value=${Fmt.percent(s.devAdjustmentPercent)} />` : null}
          ${warnings.map((w) => html`<div class="row warn">⚠︎ ${warningMessage(w)}</div>`)}
        <//>
        ${hideButton("sheets", s, nav)}`
      : tab === "notes" ? html`
        <${Section} title=${t("Notes")}><${TextArea} value=${s.notes} placeholder=${t("Light, weather, movements, anything")} onInput=${(v) => upd("sheets", s, { notes: v })} /><//>
        <${Section} title=${t("After development")}><${TextArea} value=${s.developedNotes} placeholder=${t("Density, contrast, what to change next time")} onInput=${(v) => upd("sheets", s, { developedNotes: v })} /><//>`
      : isFrame(s) && roll ? html`<div class="section-foot" style="padding-top:20px">${t("A roll is developed as a whole, so development is set on the roll.")}</div>
        <div class="section"><${BigButton} tinted color=${C} onClick=${() => nav.push(RollDetail, { id: roll.id, tab: "dev" })}>${roll.code}<//></div>`
      : html`<${DevelopmentSection} rec=${s} table="sheets" note=${film?.type === "colorNegative" ? t("C-41: the lab's standard process; only push/pull and notes.") : ""} />
        <${IndexSection} rec=${s} table="sheets" />`}
    </div></div>`;
}

// MARK: Roll

export function RollDetail({ id, nav, tab: startTab }) {
  const [tab, setTab] = useState(startTab ?? "general");
  const r = byId("rolls", id);
  if (!r) return html`<div class="screen"><${NavBar} title="" onBack=${nav.pop} /></div>`;
  const frames = framesOf(r);
  return html`<div class="screen" style="--accent:${C}">
    <${NavBar} title=${r.code} onBack=${nav.pop} />
    <div class="content">
      <${PartBar} tab=${tab} setTab=${setTab} />
      ${tab === "general" ? html`
        <${Section} title=${t("Roll")} icon=${Icon.roll} color=${formatColor(r.format)}>
          <${InputRow} label=${t("Code")} value=${r.code} onInput=${(v) => upd("rolls", r, { code: v })} />
          <${Row} label=${t("Format")} value=${html`<${Pill} text=${r.format} color=${formatColor(r.format)} />`} />
          <${InputRow} label=${t("Film")} value=${r.filmName} onInput=${(v) => upd("rolls", r, { filmName: v })} />
          <${Row} label=${t("Camera")} value=${r.cameraName || "—"} />
          ${r.backName ? html`<${Row} label=${t("Back")} value=${r.backName} />` : null}
          <${Row} label=${t("Started")} value=${fmtDate(r.startedAt)} />
          <${SelectRow} label=${t("Session")} value=${r.sessionId} options=${sessionOptions()} onChange=${(v) => upd("rolls", r, { sessionId: v })} />
        <//>
        <${Section} title=${t("Frames")} icon=${Icon.film} color=${formatColor(r.format)} trailing=${String(frames.length)}>
          ${frames.length ? frames.map((s) => html`<${Row} onClick=${() => nav.push(SheetDetail, { id: s.id })} label=${`${s.frameNumber} · ${sheetTitle(s)}`}
            sub=${num(`${TimeFormat.display(s.finalSeconds)} · f/${Fmt.trim(s.finalAperture)} · ${fmtDate(s.createdAt)}`)} />`) : html`<div class="empty">${t("No entries yet.")}</div>`}
        <//>
        <${ImagesSection} ownerType="roll" ownerId=${r.id} color=${C} nav=${nav} />
        ${hideButton("rolls", r, nav)}`
      : tab === "notes" ? html`<${Section} title=${t("Notes for this roll")}><${TextArea} value=${r.notes} placeholder=${t("Anything about the roll")} onInput=${(v) => upd("rolls", r, { notes: v })} /><//>`
      : html`<${DevelopmentSection} rec=${r} table="rolls" note=${t("A roll is developed as a whole, so development is set on the roll.")} /><${IndexSection} rec=${r} table="rolls" />`}
    </div></div>`;
}

// MARK: Session

export function SessionDetail({ id, nav }) {
  const [tab, setTab] = useState("general");
  const x = byId("sessions", id);
  if (!x) return html`<div class="screen"><${NavBar} title="" onBack=${nav.pop} /></div>`;
  const sheets = sheetsOfSession(x).sort((a, b) => a.createdAt - b.createdAt), rolls = rollsOfSession(x);
  const u = (c) => upd("sessions", x, c);
  return html`<div class="screen" style="--accent:${C}">
    <${NavBar} title=${sessionTitle(x)} onBack=${nav.pop} />
    <div class="content">
      <div class="section"><${Segmented} items=${[{ value: "general", label: t("General") }, { value: "notes", label: t("Notes") }, { value: "index", label: t("Physical index") }]} selected=${tab} onSelect=${setTab} /></div>
      ${tab === "general" ? html`
        <${Section} title=${t("Session")} icon=${Icon.session} color="var(--f135)">
          <${InputRow} label=${t("Name")} value=${x.name} placeholder=${t("Name")} onInput=${(v) => u({ name: v })} autofocus=${!x.name} />
          <${InputRow} label=${t("Date")} type="date" value=${new Date(x.startedAt - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)}
            onInput=${(v) => v && u({ startedAt: new Date(v + "T12:00").getTime() })} />
          <${InputRow} label=${t("Place")} value=${x.place} onInput=${(v) => u({ place: v })} />
        <//>
        <${Section} title=${t("Sheets")} icon=${Icon.holder} color="var(--f4x5)" trailing=${String(sheets.length)}>
          ${sheets.map((s) => html`<${SheetRow} s=${s} nav=${nav} />`)}
          <${Row} onClick=${() => nav.push(AddToSession, { id: x.id })} label=${html`<span style="color:var(--accent)">${t("Add sheets or rolls")}</span>`} />
        <//>
        ${rolls.length ? html`<${Section} title=${t("Rolls")} icon=${Icon.roll} color="var(--f120)" trailing=${String(rolls.length)}>
          ${rolls.map((r) => html`<${Row} onClick=${() => nav.push(RollDetail, { id: r.id })} label=${r.code} sub=${[r.filmName, t("{0} frames", framesOf(r).length)].join(" · ")} />`)}<//>` : null}
        <${ImagesSection} ownerType="session" ownerId=${x.id} color=${C} nav=${nav} />
        ${hideButton("sessions", x, nav)}`
      : tab === "notes" ? html`<${Section} title=${t("Session notes")}><${TextArea} value=${x.notes} placeholder=${t("Idea, light, what to come back for")} onInput=${(v) => u({ notes: v })} /><//>`
      : html`<${Section} title=${t("Physical index")} icon=${Icon.folder} color="var(--f5x7)">
          <${InputRow} label=${t("Index code")} value=${x.indexCode} placeholder="S-2026-012" onInput=${(v) => u({ indexCode: v })} />
          <${InputRow} label=${t("Folder / binder")} value=${x.archiveFolder} onInput=${(v) => u({ archiveFolder: v })} />
          <${InputRow} label=${t("Where to find it")} value=${x.archiveLocation} placeholder=${t("Where to find it (shelf, box)")} onInput=${(v) => u({ archiveLocation: v })} />
          <${InputRow} label=${t("Scan tag")} value=${x.scanTag} onInput=${(v) => u({ scanTag: v })} />
        <//>`}
    </div></div>`;
}

function AddToSession({ id, nav }) {
  const x = byId("sessions", id);
  const [picked, setPicked] = useState(new Set());
  const sheets = S.data.sheets.filter((s) => !s.isHidden && !isFrame(s) && s.sessionId !== id).sort((a, b) => b.createdAt - a.createdAt);
  const rolls = S.data.rolls.filter((r) => !r.isHidden && r.sessionId !== id);
  const toggle = (k) => { const n = new Set(picked); n.has(k) ? n.delete(k) : n.add(k); setPicked(n); };
  const add = async () => {
    for (const k of picked) {
      const [table, rid] = k.split(":");
      await upd(table, byId(table, rid), { sessionId: id });
    }
    nav.pop();
  };
  const check = (k) => html`<span style="color:${picked.has(k) ? "var(--accent)" : "var(--text3)"};width:24px">${picked.has(k) ? Icon.check() : "○"}</span>`;
  return html`<div class="screen" style="--accent:${C}">
    <${NavBar} title=${t("Add to {0}", sessionTitle(x))} onBack=${nav.pop} right=${html`<button class="navbtn" style="font-weight:600" disabled=${!picked.size} onClick=${add}>${t("Add")}</button>`} />
    <div class="content">
      <${Section} title=${t("Sheets")}>${sheets.length ? sheets.map((s) => html`<${Row} onClick=${() => toggle("sheets:" + s.id)} chevron=${false} label=${`${sheetPosition(s)} · ${sheetTitle(s)}`} sub=${fmtDate(s.createdAt)}>${check("sheets:" + s.id)}<//>`) : html`<div class="empty">—</div>`}<//>
      <${Section} title=${t("Rolls")}>${rolls.length ? rolls.map((r) => html`<${Row} onClick=${() => toggle("rolls:" + r.id)} chevron=${false} label=${`${r.code} · ${r.filmName}`}>${check("rolls:" + r.id)}<//>`) : html`<div class="empty">—</div>`}<//>
    </div></div>`;
}

// MARK: Lab guides

const guideStatus = (s) => t(s === "sent" ? "Sent" : s === "returned" ? "Returned" : "Draft");

function LabList({ nav }) {
  const guides = [...S.data.labGuides].sort((a, b) => b.createdAt - a.createdAt);
  return html`
    <div class="section"><${BigButton} color="var(--field)" icon=${Icon.doc} onClick=${() => nav.push(NewGuide, {})}>${t("New lab guide (PDF)")}<//></div>
    <${Section} title=${t("Lab guides")} icon=${Icon.doc} color="var(--field)" trailing=${String(guides.length)}>
      ${guides.length ? guides.map((g) => html`<${Row} onClick=${() => nav.push(GuideDetail, { id: g.id })} label=${html`<b>${g.code}</b>${g.title && g.title !== g.code ? " · " + g.title : ""}`}
        sub=${[t("{0} items", g.items.length), g.versions.length ? `v${latestVersion(g).n}` : "", g.labName, fmtDate(g.createdAt, false)].filter(Boolean).join(" · ")}>
        <${Pill} text=${guideStatus(g.status)} color=${statusColor(g.status)} /><//>`) : html`<div class="empty">${t("No entries yet.")}</div>`}
    <//>`;
}

function ItemPicker({ picked, setPicked, exclude = new Set() }) {
  const sheets = S.data.sheets.filter((s) => !s.isHidden && !isFrame(s) && !exclude.has("s:" + s.id)).sort((a, b) => b.createdAt - a.createdAt);
  const rolls = S.data.rolls.filter((r) => !r.isHidden && !exclude.has("r:" + r.id)).sort((a, b) => b.startedAt - a.startedAt);
  const toggle = (k) => { const n = new Set(picked); n.has(k) ? n.delete(k) : n.add(k); setPicked(n); };
  const check = (k) => html`<span style="color:${picked.has(k) ? "var(--accent)" : "var(--text3)"};width:24px">${picked.has(k) ? Icon.check() : "○"}</span>`;
  const notDeveloped = (x) => x.location === "inHolder" || x.location === "awaitingLab";
  return html`
    <${Section} title=${t("Sheets")} trailing=${t("{0} selected", [...picked].filter((k) => k.startsWith("s:")).length)}>
      ${sheets.length ? sheets.map((s) => html`<${Row} onClick=${() => toggle("s:" + s.id)} chevron=${false} label=${`${sheetPosition(s)} · ${s.filmName}`}
        sub=${[sheetTitle(s), byId("sessions", s.sessionId)?.name, fmtDate(s.createdAt, false), notDeveloped(s) ? "" : locationLabel(s.location)].filter(Boolean).join(" · ")}>${check("s:" + s.id)}<//>`) : html`<div class="empty">—</div>`}
    <//>
    <${Section} title=${t("Rolls")}>
      ${rolls.length ? rolls.map((r) => html`<${Row} onClick=${() => toggle("r:" + r.id)} chevron=${false} label=${`${r.code} · ${r.filmName}`}
        sub=${[t("{0} frames", framesOf(r).length), byId("sessions", r.sessionId)?.name, notDeveloped(r) ? "" : locationLabel(r.location)].filter(Boolean).join(" · ")}>${check("r:" + r.id)}<//>`) : html`<div class="empty">—</div>`}
    <//>`;
}

const toItems = (picked) => [...picked].map((k) => ({ id: uid(), sheetId: k.startsWith("s:") ? k.slice(2) : "", rollId: k.startsWith("r:") ? k.slice(2) : "" }));

function NewGuide({ nav }) {
  const [picked, setPicked] = useState(new Set());
  const [lab, setLab] = useState(prefs.labName || "");
  const [title, setTitle] = useState("");
  const create = async () => {
    const code = nextGuideCode();
    const g = { id: uid(), code, title: title.trim(), labName: lab.trim(), createdAt: Date.now(), status: "draft", items: toItems(picked), versions: [] };
    await save("labGuides", g);
    await addGuideVersion(g, "");
    for (const i of g.items) {
      const table = i.sheetId ? "sheets" : "rolls", rec = byId(table, i.sheetId || i.rollId);
      if (rec && rec.location === "inHolder") await upd(table, rec, { location: "awaitingLab" });
    }
    nav.replace(GuideDetail, { id: g.id });
  };
  return html`<div class="screen" style="--accent:var(--field)">
    <${NavBar} title=${t("New lab guide (PDF)")} onBack=${nav.pop} right=${html`<button class="navbtn" style="font-weight:600" disabled=${!picked.size} onClick=${create}>${t("Create guide")}</button>`} />
    <div class="content">
      <${Section}>
        <${InputRow} label=${t("Lab name")} value=${lab} onInput=${setLab} />
        <${InputRow} label=${t("Title")} value=${title} placeholder=${t("Optional")} onInput=${setTitle} />
      <//>
      <${ItemPicker} picked=${picked} setPicked=${setPicked} />
      <div class="section"><${BigButton} color="var(--field)" disabled=${!picked.size} onClick=${create}>${t("Create guide")}<//></div>
    </div></div>`;
}

function GuideDetail({ id, nav }) {
  const g = byId("labGuides", id);
  const [note, setNote] = useState("");
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState(new Set());
  if (!g) return html`<div class="screen"><${NavBar} title="" onBack=${nav.pop} /></div>`;
  const rows = guideRows(g);
  const changes = guideChanges(g);
  const last = latestVersion(g);
  const openPDF = (v) => shareFile(labGuidePDF(g, v), guideFileName(g, v));
  if (adding) {
    const exclude = new Set(g.items.map((i) => (i.sheetId ? "s:" + i.sheetId : "r:" + i.rollId)));
    return html`<div class="screen" style="--accent:var(--field)">
      <${NavBar} title=${t("Add sheets or rolls")} onBack=${() => setAdding(false)} right=${html`<button class="navbtn" style="font-weight:600" disabled=${!picked.size}
        onClick=${async () => { await save("labGuides", { ...g, items: [...g.items, ...toItems(picked)] }); setPicked(new Set()); setAdding(false); }}>${t("Add")}</button>`} />
      <div class="content"><${ItemPicker} picked=${picked} setPicked=${setPicked} exclude=${exclude} /></div></div>`;
  }
  return html`<div class="screen" style="--accent:var(--field)">
    <${NavBar} title=${g.code} onBack=${nav.pop} />
    <div class="content">
      <${Section}>
        <${InputRow} label=${t("Title")} value=${g.title} placeholder=${t("Optional")} onInput=${(v) => upd("labGuides", g, { title: v })} />
        <${InputRow} label=${t("Lab name")} value=${g.labName} onInput=${(v) => upd("labGuides", g, { labName: v })} />
        <${SelectRow} label=${t("Status")} value=${g.status} options=${["draft", "sent", "returned"].map((s) => ({ value: s, label: guideStatus(s) }))} onChange=${(v) => upd("labGuides", g, { status: v })} />
      <//>
      <${Section} title=${t("Items")} icon=${Icon.list} color="var(--field)" trailing=${String(rows.length)} footer=${t("Tap an item to change its development (push/pull, notes) after reviewing.")}>
        ${rows.map((row) => {
          const item = g.items.find((i) => i.id === row.itemId);
          const open = item ? () => (item.rollId ? nav.push(RollDetail, { id: item.rollId, tab: "dev" }) : nav.push(SheetDetail, { id: item.sheetId })) : undefined;
          return html`<${Row} onClick=${open} label=${html`<b>${row.id}</b> · ${row.film}`} sub=${[row.process, row.dev, row.adj !== "—" ? "dev. adj. " + row.adj : "", row.notes].filter(Boolean).join(" · ")} />`;
        })}
        <${Row} onClick=${() => setAdding(true)} label=${html`<span style="color:var(--accent)">${t("Add sheets or rolls")}</span>`} />
      <//>
      ${g.items.length ? html`<${Section} title=${t("Remove")} >
        ${g.items.map((i) => { const rec = i.sheetId ? byId("sheets", i.sheetId) : byId("rolls", i.rollId); if (!rec) return null;
          return html`<${Row} chevron=${false} label=${i.sheetId ? sheetPosition(rec) : rec.code} sub=${rec.filmName}>
            <button class="navbtn" style="color:var(--danger)" onClick=${() => save("labGuides", { ...g, items: g.items.filter((x) => x.id !== i.id) })}>${t("Remove")}</button><//>`; })}
      <//>` : null}
      <${Section} title=${last ? (changes.length ? t("Changes since version {0}", last.n) : t("No changes since version {0}.", last.n)) : t("Versions")} icon=${Icon.swap} color="var(--warning)">
        ${changes.map((c) => html`<div class="row small">${c}</div>`)}
        <${InputRow} value=${note} placeholder=${t("What changed (optional)")} onInput=${setNote} />
        <div class="row"><div class="grow"><${BigButton} color="var(--field)" onClick=${async () => { await addGuideVersion(g, note.trim() || changes.join("; ")); setNote(""); toast(t("Saved.")); }}>${t("Make new version")}<//></div></div>
      <//>
      <${Section} title=${t("Versions")} icon=${Icon.doc} color="var(--field)">
        ${[...g.versions].sort((a, b) => b.n - a.n).map((v) => html`<${Row} onClick=${() => openPDF(v)} label=${html`<b>v${v.n}</b> · ${fmtDate(v.createdAt)}`} sub=${v.changeNote || ""} value=${t("Open PDF")} />`)}
      <//>
      <div class="section buttons">
        ${g.status === "draft" ? html`<${BigButton} tinted color="var(--field)" onClick=${() => upd("labGuides", g, { status: "sent" })}>${t("Mark sent")}<//>` : null}
        <${BigButton} tinted color="var(--done)" icon=${Icon.check} disabled=${g.status === "returned"} onClick=${() => markGuideReturned(g)}>${t("Back from the lab")}<//>
      </div>
      <div class="section"><${BigButton} tinted color="var(--danger)" icon=${Icon.trash} onClick=${async () => { if (confirm(t("Delete this entry?"))) { await remove("labGuides", g.id); nav.pop(); } }}>${t("Delete")}<//></div>
    </div></div>`;
}
