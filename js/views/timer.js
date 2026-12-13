// Timer tab: counts the Field's final exposure (or any time typed in).
// Wall-clock based, so it stays right if the screen locks; keeps the screen on
// (Wake Lock) and beeps at the end.
import { html, useState, useEffect, NavBar, Section, Row, InputRow, ToggleRow, BigButton, Pill, Icon, TAB_COLORS, toast } from "../ui.js";
import { F } from "../fieldSession.js";
import { TimeFormat } from "../core.js";
import { prefs, setPref, notify } from "../store.js";
import { t, num } from "../i18n.js";

export const T = {
  duration: 0, endAt: 0, pausedLeft: 0, running: false, finishedAt: 0, caption: "",
  load() { Object.assign(this, JSON.parse(localStorage.getItem("timer") || "{}")); },
  persist() { localStorage.setItem("timer", JSON.stringify({ duration: this.duration, endAt: this.endAt, pausedLeft: this.pausedLeft, running: this.running, finishedAt: this.finishedAt, caption: this.caption })); },
  remaining(now = Date.now()) {
    if (this.running) return Math.max(0, (this.endAt - now) / 1000);
    return this.pausedLeft || (this.finishedAt ? 0 : this.duration);
  },
  setDuration(s, caption = "") { this.duration = s; this.pausedLeft = 0; this.running = false; this.finishedAt = 0; this.caption = caption; this.persist(); notify(); },
  start() {
    unlockAudio();
    const left = this.pausedLeft || this.duration;
    if (!(left > 0)) return;
    this.endAt = Date.now() + left * 1000; this.running = true; this.finishedAt = 0; this.pausedLeft = 0;
    this.persist(); wake(true); tick(); notify();
  },
  pause() { this.pausedLeft = this.remaining(); this.running = false; this.persist(); wake(false); notify(); },
  reset() { this.running = false; this.pausedLeft = 0; this.finishedAt = 0; this.persist(); wake(false); notify(); },
};

let raf = 0;
function tick() {
  cancelAnimationFrame(raf);
  if (!T.running) return;
  if (T.remaining() <= 0) {
    T.running = false; T.finishedAt = Date.now(); T.pausedLeft = 0; T.persist(); wake(false);
    if (prefs.timerSound) beep();
    navigator.vibrate?.([300, 150, 300]);
    notify();
    return;
  }
  notify();
  raf = requestAnimationFrame(() => setTimeout(tick, 200));
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && T.running) { wake(true); tick(); } });

let lock = null;
async function wake(on) {
  try {
    if (on && prefs.timerWake && "wakeLock" in navigator) lock = await navigator.wakeLock.request("screen");
    else if (!on && lock) { await lock.release(); lock = null; }
  } catch { /* not allowed: ignore */ }
}

let audio = null;
function unlockAudio() {
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === "suspended") audio.resume(); } catch { /* no audio */ }
}
function beep() {
  if (!audio) return;
  const t0 = audio.currentTime;
  [0, 0.35, 0.7].forEach((d) => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
    g.gain.setValueAtTime(0.0001, t0 + d); g.gain.exponentialRampToValueAtTime(0.4, t0 + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.25);
    o.start(t0 + d); o.stop(t0 + d + 0.3);
  });
}

export function useFieldExposure() {
  const r = F.exposure;
  if (r) T.setDuration(r.finalSeconds, F.timerCaption);
}

export function TimerView() {
  const [typed, setTyped] = useState("");
  useEffect(() => { if (T.running) tick(); }, []);
  const left = T.remaining();
  const total = T.duration || 1;
  const frac = T.running || T.pausedLeft ? left / total : T.finishedAt ? 0 : 1;
  const status = T.finishedAt ? "Finished" : T.running ? "Running" : T.pausedLeft ? "Paused" : "Ready";
  const C = 2 * Math.PI * 46;
  const r = F.exposure;
  const differs = r && Math.abs(r.finalSeconds - T.duration) > 0.01;
  return html`<div class="screen" style="--accent:${TAB_COLORS.timer}">
    <${NavBar} title=${t("Timer")} />
    <div class="content">
      <div class="hint" style="font-size:15px">${T.caption || (r ? F.timerCaption : t("Set an exposure on the Field."))}</div>
      <div class="ring">
        <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" stroke="var(--hairline)" stroke-width="4" fill="none"/>
          <circle cx="50" cy="50" r="46" stroke=${T.finishedAt ? "var(--done)" : "var(--timer)"} stroke-width="4" fill="none" stroke-linecap="round"
            stroke-dasharray=${C} stroke-dashoffset=${C * (1 - frac)} style="transition: stroke-dashoffset .2s linear"/></svg>
        <div class="face"><div class="clock">${TimeFormat.clock(left)}</div>
          <${Pill} text=${t(status)} color=${T.finishedAt ? "var(--done)" : TAB_COLORS.timer} filled=${!!T.finishedAt} /></div>
      </div>
      <div class="buttons" style="margin-top:16px">
        ${T.running
          ? html`<${BigButton} color=${TAB_COLORS.timer} icon=${Icon.pause} onClick=${() => T.pause()}>${t("Pause")}<//>`
          : html`<${BigButton} color=${TAB_COLORS.timer} icon=${Icon.play} disabled=${!(T.duration > 0)} onClick=${() => T.start()}>${t(T.pausedLeft ? "Resume" : "Start")}<//>`}
        <${BigButton} tinted color=${TAB_COLORS.timer} icon=${Icon.reset} onClick=${() => T.reset()}>${t("Reset")}<//>
      </div>
      ${differs && !T.running ? html`<div class="section"><${BigButton} tinted color=${TAB_COLORS.field} icon=${Icon.aperture} onClick=${useFieldExposure}>
        ${t("Use Field exposure")} · ${num(TimeFormat.display(r.finalSeconds))}<//></div>` : null}
      <${Section} title=${t("Set time")} footer=${t("Examples: 45, 1:30, 2m30s, 1/2.")}>
        <div class="row"><input class="left" value=${typed} placeholder="1:30" inputmode="text" onInput=${(e) => setTyped(e.target.value)} />
          <button class="chip" style="--c:${TAB_COLORS.timer}" onClick=${() => { const s = TimeFormat.parse(typed); if (s) { T.setDuration(s, ""); setTyped(""); } else toast(t("Could not read this time.")); }}>${t("Set timer")}</button></div>
      <//>
      <${Section}>
        <${ToggleRow} label=${t("Keep screen on")} checked=${prefs.timerWake} onChange=${(v) => setPref("timerWake", v)} />
        <${ToggleRow} label=${t("Sound at the end")} checked=${prefs.timerSound} onChange=${(v) => setPref("timerSound", v)} />
      <//>
    </div>
  </div>`;
}
