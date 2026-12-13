// Settings (Gear › gear button): language, appearance, account, exposure steps,
// units, circle of confusion, sheet numbering, data (export / restore), film library.
import { html, useState, useEffect, NavBar, Section, Row, SelectRow, InputRow, TextArea, ToggleRow, Segmented, Stepper, BigButton, Icon, Pill, TAB_COLORS, toast } from "../ui.js";
import { prefs, setPref, S, notify } from "../store.js";
import { DepthOfField, Fmt, TimeScale, noCorrectionLimit } from "../core.js";
import { F } from "../fieldSession.js";
import { formatNumber } from "../records.js";
import { exportEverything, restoreFrom, shareFile, importGear, exportGear } from "../export.js";
import { t, num } from "../i18n.js";
import { sourceLabel } from "../fieldSession.js";

const C = TAB_COLORS.settings;
export const APP_VERSION = "1.1.0-web";

export function SettingsView({ nav }) {
  const [persisted, setPersisted] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { navigator.storage?.persisted?.().then(setPersisted); }, []);
  const p = prefs;
  const step = (v) => { setPref("stopIncrement", v); F.meteredSeconds = TimeScale.nearest(F.meteredSeconds, v); F.persist(); notify(); };
  const doExport = async () => { setBusy(true); try { const { blob, name } = await exportEverything(); await shareFile(blob, name); } finally { setBusy(false); } };
  const doRestore = async (file) => {
    if (!confirm(t("Restore replaces everything on this device with the backup. Continue?"))) return;
    try { await restoreFrom(file); toast(t("Restored.")); } catch { alert(t("This file is not an Analog Companion backup.")); }
  };
  const doImportGear = async (file) => {
    try { const n = await importGear(file); toast(t("{0} items added to Gear.", n)); } catch { alert(t("This file is not an Analog Companion gear file.")); }
  };
  return html`<div class="screen" style="--accent:${C}">
    <${NavBar} title=${t("Settings")} onBack=${nav.pop} />
    <div class="content">
      <${Section} title=${t("Language")}>
        <div class="row"><${Segmented} items=${[{ value: "auto", label: t("Automatic") }, { value: "pt", label: "Português" }, { value: "en", label: "English" }]} selected=${p.lang} onSelect=${(v) => setPref("lang", v)} /></div>
      <//>
      <${Section} title=${t("Appearance")} footer=${t("Night (red) keeps your eyes adapted to the dark in the field.")}>
        <div class="row"><${Segmented} items=${[{ value: "auto", label: t("Automatic") }, { value: "light", label: t("Light mode") }, { value: "dark", label: t("Dark mode") }, { value: "night", label: t("Night (red)") }]} selected=${p.theme} onSelect=${(v) => setPref("theme", v)} /></div>
      <//>
      <${Section} title=${t("Account")} footer=${t("Google sign-in is not in the web app: the data lives only on this device, so no account is needed.")}>
        <${InputRow} label=${t("Name")} value=${p.photographer} placeholder=${t("On the lab PDF")} onInput=${(v) => setPref("photographer", v)} />
        <${InputRow} label=${t("Email")} type="email" value=${p.email} onInput=${(v) => setPref("email", v)} />
        <${InputRow} label=${t("Usual lab")} value=${p.labName} onInput=${(v) => setPref("labName", v)} />
      <//>
      <${Section} title=${t("Exposure steps")} footer=${t("Steps of the Time picker on the Field.")}>
        <div class="row"><${Segmented} items=${[{ value: "whole", label: t("Whole stops") }, { value: "half", label: t("Half stops") }, { value: "third", label: t("Third stops") }]} selected=${p.stopIncrement} onSelect=${step} /></div>
      <//>
      <${Section} title=${t("Units")}>
        <div class="row"><span class="label">${t("Bellows extension")}</span><div style="width:130px"><${Segmented} items=${[{ value: false, label: "mm" }, { value: true, label: "in" }]} selected=${p.bellowsInches} onSelect=${(v) => setPref("bellowsInches", v)} /></div></div>
        <div class="row"><span class="label">${t("Distances")}</span><div style="width:130px"><${Segmented} items=${[{ value: false, label: "m" }, { value: true, label: "ft" }]} selected=${p.imperialDistances} onSelect=${(v) => setPref("imperialDistances", v)} /></div></div>
      <//>
      <${Section} title=${t("Circle of confusion")} footer=${t("Used by the depth of field. Empty = the usual value for the format.")}>
        ${["135", "120", "4x5", "5x7", "8x10"].map((f) => html`<${InputRow} label=${`${f} (mm)`} value=${p.coc?.[f] || ""} inputmode="decimal" placeholder=${num(Fmt.trim(DepthOfField.circleOfConfusion(f)))}
          onInput=${(v) => setPref("coc", { ...p.coc, [f]: Fmt.number(v) ?? 0 })} />`)}
      <//>
      <${Section} title=${t("Sheet numbering")} footer=${t("4x5 and 8x10 sheets get the next number when logged; numbers already used are skipped. Roll frames use roll and frame. You can change a number on the sheet.")}>
        <${ToggleRow} label=${t("Number new sheets")} checked=${p.autoNumber} onChange=${(v) => setPref("autoNumber", v)} />
        ${p.autoNumber ? html`
          <${InputRow} label=${t("Prefix")} value=${p.numberPrefix} placeholder=${t("e.g. 4X5-")} onInput=${(v) => setPref("numberPrefix", v)} />
          <div class="row"><span class="label">${t("Digits")}: ${p.numberDigits}</span><${Stepper} value=${p.numberDigits} min=${1} max=${8} onChange=${(v) => setPref("numberDigits", v)} /></div>
          <${InputRow} label=${t("Next number")} value=${p.nextNumber} inputmode="numeric" onInput=${(v) => setPref("nextNumber", parseInt(v, 10) || 1)} />
          <${Row} label=${t("Next sheet")} value=${formatNumber(p.nextNumber)} />` : null}
        <${TextArea} value=${p.archiveNotes} placeholder=${t("How your folders and numbers work (notes)")} onInput=${(v) => setPref("archiveNotes", v)} />
      <//>
      <${Section} title=${t("Data")} footer=${t("Data stays on this device (in Safari's storage). Export a backup to keep a copy on the Mac.")}>
        <${Row} label=${t("Storage")} value=${persisted === null ? "…" : persisted ? html`<${Pill} text=${t("Persistent")} color="var(--done)" />` : html`<${Pill} text=${t("Not persistent")} color="var(--warning)" />`} />
        ${persisted === false ? html`<div class="row small">${t("Not persistent: add the app to the Home Screen and export a backup now and then.")}</div>` : null}
        <div class="row"><div class="grow"><${BigButton} color=${C} icon=${Icon.share} disabled=${busy} onClick=${doExport}>${t("Export everything (.zip)")}<//></div></div>
        <div class="row"><div class="grow"><${FilePick} onFile=${doRestore} accept=".zip,application/zip" label=${t("Restore from a backup (.zip)")} /></div></div>
      <//>
      <${Section} title=${t("Gear file")} footer=${t("A gear file has only cameras, lenses, accessories and holders. Importing adds what is missing and keeps everything else.")}>
        <div class="row"><div class="grow"><${FilePick} onFile=${doImportGear} accept=".json,application/json" label=${t("Import gear (.json)")} /></div></div>
        <div class="row"><div class="grow"><${BigButton} tinted color=${C} icon=${Icon.share} onClick=${() => { const { blob, name } = exportGear(); shareFile(blob, name); }}>${t("Export gear (.json)")}<//></div></div>
      <//>
      <${Section}>
        <${Row} label=${t("Film library")} onClick=${() => nav.push(FilmLibrary, {})} />
      <//>
      <${Section} title=${t("About")} footer=${t("In Safari: Share › Add to Home Screen. The app then opens full screen and works without internet.")}>
        <${Row} label=${t("Version")} value=${APP_VERSION} />
        <${Row} label=${t("Works offline")} value=${navigator.serviceWorker?.controller ? t("Ready offline") : "…"} />
      <//>
    </div></div>`;
}

function FilePick({ onFile, label, accept }) {
  let input;
  return html`<span><input ref=${(el) => (input = el)} type="file" accept=${accept} style="display:none" onChange=${(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
    <${BigButton} tinted color=${C} onClick=${() => input.click()}>${label}<//></span>`;
}

function FilmLibrary({ nav }) {
  return html`<div class="screen" style="--accent:${C}">
    <${NavBar} title=${t("Film library")} onBack=${nav.pop} />
    <div class="content">
      ${S.seeds.films.map((f) => html`<${Section} title=${f.name} icon=${Icon.film} color=${f.type === "bw" ? "var(--text2)" : "var(--field)"}
          footer=${[f.notes, f.colorNote].filter(Boolean).join(" ")}>
        <${Row} label=${t("Datasheet")} value=${`${f.datasheet.code} (${f.datasheet.date})`} onClick=${() => window.open(f.datasheet.url, "_blank")} />
        <${Row} label="ISO" value=${`${f.iso} · ${t(f.type === "bw" ? "B&W" : "Color")} · ${f.formats.join(", ")}`} />
        ${f.reciprocityModels.map((m) => { const lim = noCorrectionLimit(m);
          return html`<${Row} label=${m.label} sub=${[sourceLabel(m.source), m.isDefault ? t("default") : "", lim ? t("no correction up to {0}", Fmt.limit(lim)) : "", m.notes].filter(Boolean).join(" · ")}
            onClick=${m.reference?.startsWith("http") ? () => window.open(m.reference, "_blank") : undefined} />`; })}
        ${f.developmentReference ? html`<div class="row small">${f.developmentReference.times.map((x) => `${x.developer} ${num(Fmt.trim(x.minutes))} min`).join(" · ")}<br/>${f.developmentReference.reference}</div>` : null}
      <//>`)}
    </div></div>`;
}
