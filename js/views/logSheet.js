// "Log sheet" / "Log frame": everything from the Field, frozen, plus subject,
// session, date, notes, reference photo and GPS.
import { html, useState, useEffect, Modal, Section, Row, SelectRow, InputRow, TextArea, PhotoButton, BigButton, Icon, TAB_COLORS, toast } from "../ui.js";
import { S, addPhoto } from "../store.js";
import { saveLog, defaultSessionId, logProblem, sessionTitle } from "../records.js";
import { TimeFormat, Fmt } from "../core.js";
import { F, sourceLabel } from "../fieldSession.js";
import { t, num } from "../i18n.js";

const toLocalInput = (ms) => { const d = new Date(ms); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

export function LogSheet({ draft, onClose }) {
  const [subject, setSubject] = useState("");
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState(toLocalInput(draft.createdAt));
  const [sessionId, setSessionId] = useState(defaultSessionId());
  const [newSession, setNewSession] = useState("");
  const [photo, setPhoto] = useState(null);
  const [coords, setCoords] = useState(null);
  const [gps, setGps] = useState("wait");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!navigator.geolocation) { setGps("off"); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => { setCoords({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: p.coords.accuracy }); setGps("ok"); },
      () => setGps("off"), { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }, []);
  const photoURL = photo ? URL.createObjectURL(photo) : null;
  useEffect(() => () => photoURL && URL.revokeObjectURL(photoURL), [photo]);

  const problem = logProblem(draft);
  const r = draft.result;
  const isRoll = !!draft.rollCode;
  const sessions = S.data.sessions.filter((s) => !s.isHidden).sort((a, b) => b.startedAt - a.startedAt);

  async function save() {
    setBusy(true);
    try {
      const sheet = await saveLog(draft, { subject, notes, date: new Date(date).getTime() || Date.now(), sessionId, newSessionName: newSession, coords });
      if (photo) await addPhoto(photo, "sheet", sheet.id, "reference");
      F.didLog();
      toast(t("Saved.") + " " + (isRoll ? `${draft.rollCode} · ${draft.frameNumber}` : draft.holderCode));
      onClose();
    } catch (e) {
      setBusy(false);
      alert(t("Could not save: {0}", e.message));
    }
  }

  return html`<${Modal} title=${t(isRoll ? "Log frame" : "Log sheet")} onClose=${onClose}
    right=${html`<button class="navbtn" style="font-weight:600" disabled=${busy || !!problem} onClick=${save}>${t("Save")}</button>`}>
    ${problem ? html`<div class="section warn" style="padding:0 16px">${problem}</div>` : null}
    <${Section}>
      <${Row} label=${isRoll ? t("Roll") : t("Holder")} value=${isRoll ? `${draft.rollCode} · ${t("Frame")} ${draft.frameNumber}${draft.holderCode ? " · " + draft.holderCode : ""}` : draft.holderCode} />
      <${Row} label=${t("Exposure")} value=${num(`${TimeFormat.display(r.finalSeconds)} · f/${Fmt.trim(draft.meteredAperture)}`)} />
      <${Row} label=${t("Film")} value=${draft.filmName || "—"} />
      ${draft.model.id !== "none" ? html`<${Row} label=${t("Reciprocity")} value=${`${draft.model.label} · ${sourceLabel(draft.model.source)}`} />` : null}
    <//>
    <${Section} title=${t("Subject")}>
      <${InputRow} value=${subject} placeholder=${t("Subject")} onInput=${setSubject} />
      <${InputRow} label=${t("Date")} type="datetime-local" value=${date} onInput=${setDate} />
    <//>
    <${Section} title=${t("Session")} footer=${t("A session groups sheets and rolls of one body of work. Name it and add the physical index later in Datasheets › Sessions.")}>
      <${SelectRow} label=${t("Session")} value=${sessionId} options=${[{ value: "", label: t("None") }, ...sessions.map((s) => ({ value: s.id, label: sessionTitle(s) }))]} onChange=${setSessionId} />
      <${InputRow} value=${newSession} placeholder=${t("Or start a new session")} onInput=${setNewSession} />
    <//>
    <${Section} title=${t("Notes")}>
      <${TextArea} value=${notes} placeholder=${t("Light, weather, movements, anything")} onInput=${setNotes} />
    <//>
    <${Section} title=${t("Reference photo")}>
      ${photoURL ? html`<div style="padding:12px"><img class="photo-full" src=${photoURL} /></div>` : null}
      <div class="row"><div class="grow"><${PhotoButton} color=${TAB_COLORS.field} label=${t("Take or choose photo")} onFile=${setPhoto} /></div></div>
      ${photo ? html`<${Row} onClick=${() => setPhoto(null)} chevron=${false}><span class="danger">${t("Remove photo")}</span><//>` : null}
    <//>
    <${Section} title=${t("Location")}>
      <div class="row small">${gps === "wait" ? t("Getting location…") : gps === "ok" ? `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)} (±${Math.round(coords.accuracy)} m)` : t("Location not available.")}</div>
    <//>
    <div class="section"><${BigButton} color=${TAB_COLORS.field} disabled=${busy || !!problem} onClick=${save}>${t("Save")}<//></div>
  <//>`;
}
