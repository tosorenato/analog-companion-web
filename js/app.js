// Root: four tabs (Field, Timer, Datasheets, Gear), each with its own page stack,
// the Log sheet over everything and a welcome screen the first time.
import { html, render, useState, useEffect } from "../vendor/preact-htm.js";
import { Icon, TAB_COLORS, BigButton, toast } from "./ui.js";
import { S, load, subscribe, prefs, setPref, notify } from "./store.js";
import { F } from "./fieldSession.js";
import { t } from "./i18n.js";
import { FieldView } from "./views/field.js";
import { TimerView, T, useFieldExposure } from "./views/timer.js";
import { DatasheetsView } from "./views/datasheets.js";
import { GearView } from "./views/gear.js";
import { LogSheet } from "./views/logSheet.js";

const TABS = [["field", "Field", Icon.aperture], ["timer", "Timer", Icon.timer], ["datasheets", "Datasheets", Icon.list], ["gear", "Gear", Icon.gear]];

function App() {
  const [, setVersion] = useState(0);
  const [tab, setTab] = useState(localStorage.getItem("tab") || "field");
  const [stacks, setStacks] = useState({ field: [], timer: [], datasheets: [], gear: [] });
  const [parts, setParts] = useState({ datasheets: "log", gear: "" });
  const [draft, setDraft] = useState(null);
  useEffect(() => subscribe(() => setVersion((v) => v + 1)), []);
  useEffect(() => { localStorage.setItem("tab", tab); }, [tab]);

  if (!S.ready) return html`<div class="empty" style="padding-top:40vh">…</div>`;
  if (!prefs.welcomeDone) return html`<${Welcome} />`;

  const nav = (name) => ({
    push: (C, props) => { setStacks((s) => ({ ...s, [name]: [...s[name], { C, props }] })); window.scrollTo(0, 0); },
    pop: () => setStacks((s) => ({ ...s, [name]: s[name].slice(0, -1) })),
    replace: (C, props) => setStacks((s) => ({ ...s, [name]: [...s[name].slice(0, -1), { C, props }] })),
  });
  const select = (name) => {
    if (name === "timer" && !T.running && !T.pausedLeft && !T.finishedAt) useFieldExposure();
    if (name === tab) setStacks((s) => ({ ...s, [name]: [] })); // tapping the tab again goes back to its first page
    setTab(name);
    window.scrollTo(0, 0);
  };
  const openLog = () => {
    const d = F.makeDraft();
    if (d) setDraft(d);
    else { setTab("field"); toast(t("Choose a holder or roll on the Field first.")); }
  };
  const goTimer = () => { useFieldExposure(); setTab("timer"); };

  const top = stacks[tab][stacks[tab].length - 1];
  const n = nav(tab);
  let page;
  if (top) page = html`<${top.C} ...${top.props} nav=${n} />`;
  else if (tab === "field") page = html`<${FieldView} openLog=${openLog} goTimer=${goTimer} />`;
  else if (tab === "timer") page = html`<${TimerView} />`;
  else if (tab === "datasheets") page = html`<${DatasheetsView} nav=${n} part=${parts.datasheets} setPart=${(p) => setParts({ ...parts, datasheets: p })} newLog=${openLog} />`;
  else page = html`<${GearView} nav=${n} part=${parts.gear} setPart=${(p) => setParts({ ...parts, gear: p })} />`;

  return html`
    ${page}
    <nav class="tabbar">${TABS.map(([name, label, icon]) => html`<button class=${tab === name ? "on" : ""} style=${`--c:${TAB_COLORS[name]}`} onClick=${() => select(name)}>
      ${icon()}<span>${t(label)}${name === "timer" && T.running ? " •" : ""}</span></button>`)}</nav>
    ${draft ? html`<${LogSheet} draft=${draft} onClose=${() => setDraft(null)} />` : null}`;
}

function Welcome() {
  return html`<div class="welcome">
    <img class="logo" src="icons/icon-192.png" alt="" />
    <h1>Analog Companion</h1>
    <p>${t("Analog Companion for the iPhone, as a web app: field calculators, the log of every sheet and roll, lab guides and your gear. Everything is saved on this iPhone and works offline.")}</p>
    <p class="small">${t("Each person's data stays on their own iPhone.")}</p>
    <p class="small">${t("In Safari: Share › Add to Home Screen. The app then opens full screen and works without internet.")}</p>
    <div style="margin-top:28px"><${BigButton} color=${TAB_COLORS.field} onClick=${() => setPref("welcomeDone", true)}>${t("Get started")}<//></div>
  </div>`;
}

async function start() {
  render(html`<${App} />`, document.getElementById("app"));
  await load();
  F.init();
  T.load();
  notify();
  navigator.storage?.persist?.();
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").then((reg) => {
      reg.addEventListener("updatefound", () => {
        const w = reg.installing;
        w?.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) toast(t("Updated. Reload to use the new version.")); });
      });
    });
  }
}
start();
