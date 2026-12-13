// Field tab: format → film → camera → lens → holder/roll → bellows → filters →
// exposure → how it adds up → depth of field; final exposure always visible below.
import { html, Section, Row, SelectRow, InputRow, ToggleRow, Toggle, ChipBar, Segmented, Pill, BigButton, Stepper, Icon, NavBar, formatColor, TAB_COLORS } from "../ui.js";
import { F, FIELD_FORMATS, CUSTOM, CUSTOM_APERTURE, warningMessage, sourceLabel, stopsText } from "../fieldSession.js";
import { TimeScale, TimeFormat, ApertureScale, Fmt, DepthOfField, Stops } from "../core.js";
import { S, prefs } from "../store.js";
import { t, num } from "../i18n.js";

const stepLabel = { whole: "Whole stops", half: "Half stops", third: "Third stops" };

export function FieldView({ openLog, goTimer }) {
  const set = (c) => F.set(c);
  const film = F.film;
  const r = F.exposure;
  const dist = (mm) => num(DepthOfField.distance(mm, prefs.imperialDistances));
  const frames = F.isRoll
    ? S.data.sheets.filter((s) => !s.isHidden && s.format === F.format && s.rollCode === F.rollCode).map((s) => s.frameNumber).sort((a, b) => a - b)
    : [];
  const nextRollCode = () => {
    const ns = S.data.sheets.filter((s) => s.rollCode).map((s) => parseInt(s.rollCode.replace(/\D/g, ""), 10)).filter((n) => n > 0);
    return "R" + String((ns.length ? Math.max(...ns) : 0) + 1).padStart(3, "0");
  };
  const lastInHolder = !F.isRoll && F.holderCode
    ? S.data.sheets.filter((s) => !s.isHidden && s.format === F.format && s.holderCode === F.holderCode).sort((a, b) => b.createdAt - a.createdAt)[0]
    : null;
  const side = F.holderCode ? F.sideOf(F.holderCode) : null;

  // MARK: options
  const { made, other } = F.filmsForFormat;
  const filmOptions = [{ value: "", label: t("None") }, { group: t("Made in {0}", F.format), options: made.map((f) => ({ value: f.id, label: f.name })) },
    ...(other.length ? [{ group: t("Other formats"), options: other.map((f) => ({ value: f.id, label: f.name })) }] : [])];
  const cameraOptions = [{ value: "", label: t("None") }, ...F.camerasForFormat.map((c) => ({ value: c.id, label: c.name }))];
  const lensOptions = [{ value: "", label: t("None") }, ...F.lensesForFormat.map((l) => ({ value: l.id, label: l.name })), { value: CUSTOM, label: t("Other lens") }];
  const holderOptions = [{ value: "", label: t("Choose…") }, ...F.holderCodes.map((c) => ({ value: c, label: F.holderLabel(c) }))];
  const timeOptions = F.timeValues.map((v) => ({ value: String(v), label: num(TimeScale.label(v)) }));
  const apOptions = [...ApertureScale.labels.map((l, i) => ({ value: String(i), label: "f/" + num(l) })), { value: String(CUSTOM_APERTURE), label: t("Other (decimal)") }];
  const models = film?.reciprocityModels ?? [];
  const modelOptions = [{ value: "", label: t("None") }, ...models.map((m) => ({ value: m.id, label: `${m.label} · ${sourceLabel(m.source)}` }))];
  const filterOptions = [{ value: "", label: t("Add filter") }, ...F.filterGroups.map(([g, list]) => ({ group: g, options: list.map((f) => ({ value: f.id, label: f.name })) }))];

  const addFilter = (id) => {
    const spec = S.seeds.filters.find((f) => f.id === id);
    if (spec) set({ filters: [...F.filters, { id: spec.id + "-" + Date.now(), name: spec.name, daylightFactor: spec.daylightFactor, tungstenFactor: spec.tungstenFactor, source: spec.source }] });
  };
  const filterStops = F.filtersFactor ? Stops.fromFactor(F.filtersFactor) : null;

  let exposureFooter = t("Time and f-stop as metered (time in {0}, set in Gear).", t(stepLabel[F.timeStep]).toLowerCase());
  if (film) {
    exposureFooter += " " + F.manufacturerLimitText;
    if (F.reciprocityNeeded && !F.chosenModel) exposureFooter += t(" This time is past the limit: choose a compensation.");
  }

  let rollInfo = null;
  if (frames.length) {
    rollInfo = t("Logged on {0}: frames ", F.rollCode) + frames.join(", ") + ".";
    if (frames.includes(F.frameNumber)) rollInfo += F.frameNumber >= F.framesPerRoll ? t(" The roll is full: tap New roll.") : t(" Frame {0} is already logged.", F.frameNumber);
  }

  const canLog = !!r && F.hasFilmPosition;
  return html`<div class="screen with-bar" style="--accent:${TAB_COLORS.field}">
    <${NavBar} title=${t("Field")} />
    <div class="content">

      <${Section} title=${t("Film and camera")} icon=${Icon.film} color=${formatColor(F.format)} trailing=${t(F.isRoll ? "Roll" : "Sheet")}
        footer=${html`${film ? `ISO ${film.iso} · ${t(film.type === "bw" ? "B&W" : "Color")} · datasheet ${film.datasheet.code}` : ""}
          ${F.filmFormatNote ? html`<div class="warn">${F.filmFormatNote}</div>` : null}
          ${side && side.info.status === "loaded" ? html`<div>${t("{0} holds {1} (from Gear).", F.holderCode, side.info.filmName)}</div>` : null}
          ${side && side.info.status === "empty" ? html`<div>${t("{0} is empty in Gear. Load it in Gear › Holders to keep track of the film.", F.holderCode)}</div>` : null}
          ${side && side.info.status === "exposed" ? html`<div class="warn">${t("{0} is already exposed. Unload and reload it in Gear first.", F.holderCode)}</div>` : null}
          ${lastInHolder ? html`<div>${t("Last logged in {0}: {1} · {2}{3}. Make sure it was reloaded.", F.holderCode, new Date(lastInHolder.createdAt).toLocaleDateString(), lastInHolder.filmName, lastInHolder.subject ? " · " + lastInHolder.subject : "")}</div>` : null}
          ${rollInfo ? html`<div>${rollInfo}</div>` : null}`}>
        <div class="row"><${ChipBar} fill items=${FIELD_FORMATS.map((f) => ({ value: f, label: f, color: formatColor(f) }))} selected=${F.format} onSelect=${(v) => set({ format: v })} /></div>
        <${SelectRow} full label=${t("Film")} value=${F.filmId} options=${filmOptions} onChange=${(v) => set({ filmId: v })} />
        <${SelectRow} label=${t("Camera")} value=${F.cameraId} options=${cameraOptions} onChange=${(v) => set({ cameraId: v })} />
        <${SelectRow} label=${t("Lens")} value=${F.lensId} options=${lensOptions} onChange=${(v) => set({ lensId: v })} />
        ${F.lensId === CUSTOM ? html`<${InputRow} label=${t("Focal length (mm)")} value=${F.customFocalText} inputmode="decimal" placeholder="150" onInput=${(v) => set({ customFocalText: v })} />` : null}
        ${F.isRoll && F.backsForCamera.length ? html`<${SelectRow} label=${t("Back")} value=${F.backId} options=${F.backsForCamera.map((b) => ({ value: b.id, label: b.name }))} onChange=${(v) => set({ backId: v })} />` : null}
        ${F.isLargeFormat
          ? html`<${SelectRow} label=${t("Holder")} value=${F.holderCode} options=${holderOptions} onChange=${(v) => set({ holderCode: v })} />`
          : html`
            <div class="row"><span class="label" style="flex:none">${t("Roll")}</span>
              <input value=${F.rollCode} placeholder="R001" onInput=${(e) => set({ rollCode: e.target.value })} autocomplete="off" autocorrect="off" style="text-align:left;margin-left:12px" />
              <button class="chip" style="--c:${TAB_COLORS.field}" onClick=${() => set({ rollCode: nextRollCode(), frameNumber: 1 })}>${t("New roll")}</button></div>
            <div class="row"><span class="label">${t("Frame {0} of {1}", F.frameNumber, F.framesPerRoll)}</span>
              <${Stepper} value=${F.frameNumber} min=${1} max=${Math.max(1, F.framesPerRoll)} onChange=${(v) => set({ frameNumber: v })} /></div>`}
      <//>

      ${F.isLargeFormat ? html`
      <${Section} title=${t("Bellows")} icon=${Icon.bellows} color="#8A6A3A"
        trailing=${F.bellowsApplied ? stopsText(F.bellows.stops) : F.useBellows ? "" : t("Off")}
        footer=${t("Extension = lens to film. At infinity it equals the focal length; past it, less light reaches the film.")}>
        <div class="row"><span class="label" style="flex:none">${t("Extension")}</span>
          <input value=${F.extensionText} inputmode="decimal" placeholder=${F.useInches ? "12" : "300"} onInput=${(e) => set({ extensionText: e.target.value })} />
          <div style="width:96px;flex:none"><${Segmented} items=${[{ value: false, label: "mm" }, { value: true, label: "in" }]} selected=${F.useInches} onSelect=${(v) => set({ useInches: v })} /></div></div>
        <${ToggleRow} label=${t("Apply bellows")} checked=${F.useBellows} onChange=${(v) => set({ useBellows: v })} />
        ${F.bellows ? html`<${Row} label=${t("Factor")} value=${`${Fmt.factor(F.bellows.factor)} · ${stopsText(F.bellows.stops)} (${Fmt.thirds(F.bellows.stops)})`} />
          <${Row} label=${t("Magnification")} value=${`${num(Fmt.trim(Math.round(F.bellows.magnification * 100) / 100))}×`} />` : null}
        ${F.bellows?.extensionLooksWrong ? html`<div class="row warn">${warningMessage("bellowsShorterThanFocal")}</div>` : null}
      <//>` : null}

      <${Section} title=${t("Filters")} icon=${Icon.filter} color="#7A55B8" trailing=${F.filters.length ? (filterStops !== null ? stopsText(filterStops) : "—") : t("None")}>
        ${F.filters.map((f, i) => {
          const x = F.light === "daylight" ? f.daylightFactor : f.tungstenFactor;
          return html`<div class="row"><span class="label">${f.name}<div class="sub">${x ? `${Fmt.factor(x)} · ${stopsText(Stops.fromFactor(x))}` : "—"} · ${f.source}</div></span>
            <button class="navbtn" style="color:var(--danger)" onClick=${() => set({ filters: F.filters.filter((_, j) => j !== i) })}>${t("Remove")}</button></div>`;
        })}
        <${SelectRow} label="" value="" options=${filterOptions} placeholder=${t("Add filter")} onChange=${addFilter} />
        ${F.hasLightDependentFilter ? html`<div class="row"><span class="label">${t("Light")}</span><div style="width:200px"><${Segmented}
          items=${[{ value: "daylight", label: t("Daylight") }, { value: "tungsten", label: t("Tungsten") }]} selected=${F.light} onSelect=${(v) => set({ light: v })} /></div></div>` : null}
      <//>

      <${Section} title=${t("Exposure")} icon=${Icon.sun} color=${TAB_COLORS.field} footer=${exposureFooter}>
        <${SelectRow} label=${t("Time")} value=${String(F.meteredSeconds)} options=${timeOptions} onChange=${(v) => set({ meteredSeconds: Number(v) })} />
        <${SelectRow} label=${t("F-stop")} value=${String(F.apertureIndex)} options=${apOptions} onChange=${(v) => set({ apertureIndex: Number(v) })} />
        ${F.apertureIndex === CUSTOM_APERTURE ? html`<${InputRow} label=${t("F-number")} value=${F.customApertureText} inputmode="decimal" placeholder="6.8" onInput=${(v) => set({ customApertureText: v })} />` : null}
        ${film ? html`<${SelectRow} full label=${t("Reciprocity compensation")} value=${F.modelId} options=${modelOptions} onChange=${(v) => set({ modelId: v })} />` : null}
        ${film && models.length > 1 && F.effectiveSeconds && F.effectiveSeconds > 1 ? html`<div class="row stack"><span class="small">${t("Compare sources")}</span>
          ${models.map((m) => { const c = F.correctedWith(m); return html`<div style="display:flex;justify-content:space-between;font-size:15px;gap:8px">
            <span>${m.label} <span class="small">· ${sourceLabel(m.source)}</span></span><span class="num">${c ? num(TimeFormat.display(c)) : "—"}</span></div>`; })}
        </div>` : null}
      <//>

      <${Section} title=${t("How it adds up")} icon=${Icon.check} color="var(--done)">
        ${r ? html`
          <${Row} label=${t("Metered")} value=${num(`${TimeScale.label(r.input.meteredSeconds)} · ${F.apertureLabel}`)} />
          ${F.filters.length ? html`<${Row} label=${t("Filters")} value=${stopsText(r.filterStops)} />` : null}
          ${r.bellowsStops > 0.01 ? html`<${Row} label=${t("Bellows")} value=${`${stopsText(r.bellowsStops)} (${Fmt.thirds(r.bellowsStops)})`} />` : null}
          <${Row} label=${t("Effective time")} value=${num(TimeFormat.display(r.effectiveSeconds))} />
          ${F.reciprocityApplied ? html`<${Row} label=${t("Reciprocity")} value=${`${stopsText(r.reciprocity.extraStops)} · ${sourceLabel(F.activeModel.source)}`} />` : null}
          ${F.reciprocityApplied && r.devAdjustmentPercent && Math.round(r.devAdjustmentPercent) !== 0 ? html`<${Row} label=${t("Development")} value=${Fmt.percent(r.devAdjustmentPercent)} />` : null}
          ${F.warningCodes.map((c) => html`<div class="row warn">⚠︎ ${warningMessage(c)}</div>`)}`
        : html`<div class="row small">${F.exposureProblem ?? "—"}</div>`}
      <//>

      ${F.isLargeFormat && r ? html`
      <${Section} title=${t("Depth of field")} icon=${Icon.depth} color="var(--loaded)"
        footer=${t("From {0}, the bellows extension and {1}, lens tilt not counted. Circle of confusion {2} mm for {3}. Distances from the lens.", F.lensName || t("the lens"), F.apertureLabel, num(Fmt.trim(F.circleOfConfusionMm)), F.format)}>
        ${F.depthOfField ? html`
          <${Row} label=${t("Focused at")} value=${dist(F.depthOfField.focusMm)} />
          <${Row} label=${t("Sharp from")} value=${`${dist(F.depthOfField.nearMm)} ${t("to")} ${dist(F.depthOfField.farMm)}`} />
          <${Row} label=${t("Depth of field")} value=${F.depthOfField.totalMm !== null ? dist(F.depthOfField.totalMm) : t("to infinity")} />
          <${Row} label=${t("Hyperfocal")} value=${dist(F.depthOfField.hyperfocalMm)} />`
        : html`<div class="row small">${F.depthOfFieldHint ?? "—"}</div>`}
      <//>` : null}
    </div>

    <div class="resultbar"><div class="inner">
      <div class="top"><span class="cap">${t("Final exposure")}</span>${r ? html`<${Pill} text=${stopsText(r.totalStops)} color=${TAB_COLORS.field} />` : null}</div>
      <div class="big-result">${r ? num(`${TimeFormat.display(r.finalSeconds)} · ${F.apertureLabel}`) : "—"}</div>
      <div class="buttons">
        <${BigButton} tinted color=${TAB_COLORS.timer} icon=${Icon.timer} disabled=${!r} onClick=${goTimer}>${t("Timer")}<//>
        <${BigButton} color=${TAB_COLORS.field} icon=${Icon.edit} disabled=${!canLog} onClick=${openLog}>${t(F.isRoll ? "Log frame" : "Log sheet")}<//>
      </div>
      ${r && !F.hasFilmPosition ? html`<div class="hint">${t(F.isRoll ? "Type a roll code to log." : "Choose a holder above to log.")}</div>` : null}
    </div></div>
  </div>`;
}
