// Shared building blocks: the web version of Theme.swift's pieces
// (BlockHeader, Pill, ChipBar, BigButtonStyle, IconTile) plus form rows.
import { html, useState, useRef, useEffect } from "../vendor/preact-htm.js";
import { t } from "./i18n.js";

export { html, useState, useRef, useEffect };

export const TAB_COLORS = { field: "var(--field)", timer: "var(--timer)", datasheets: "var(--datasheets)", gear: "var(--gear)", settings: "var(--settings)" };
export const formatColor = (f) => ({ "135": "var(--f135)", "120": "var(--f120)", "4x5": "var(--f4x5)", "5x7": "var(--f5x7)", "8x10": "var(--f8x10)" }[f] ?? "var(--fother)");
export const statusColor = (s) => ({ loaded: "var(--loaded)", exposed: "var(--exposed)", done: "var(--done)", developed: "var(--done)", returned: "var(--done)" }[s] ?? "var(--text3)");

// MARK: icons (simple strokes, drawn to match SF Symbols in spirit)
const P = (d) => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const Icon = {
  aperture: () => P(html`<circle cx="12" cy="12" r="9"/><path d="M14.3 3.3 9 12.5M20.6 9.5 10 9.6M18.5 18.2 13 9M9.7 20.7 15 11.5M3.4 14.5 14 14.4M5.5 5.8 11 15"/>`),
  timer: () => P(html`<circle cx="12" cy="13" r="8"/><path d="M12 13 15 9M10 2h4M12 2v3"/>`),
  list: () => P(html`<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 9h10M7 12.5h10M7 16h6"/>`),
  gear: () => P(html`<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>`),
  film: () => P(html`<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4"/>`),
  bellows: () => P(html`<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>`),
  filter: () => P(html`<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>`),
  sun: () => P(html`<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>`),
  depth: () => P(html`<path d="M3 18 12 6l9 12M7 18h10"/>`),
  plus: () => P(html`<path d="M12 5v14M5 12h14"/>`),
  chev: () => P(html`<path d="M9 5l7 7-7 7"/>`),
  back: () => P(html`<path d="M15 5l-7 7 7 7"/>`),
  updown: () => P(html`<path d="M8 9l4-4 4 4M8 15l4 4 4-4"/>`),
  edit: () => P(html`<path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/>`),
  camera: () => P(html`<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>`),
  lens: () => P(html`<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/>`),
  box: () => P(html`<path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/>`),
  holder: () => P(html`<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M5 12h14"/>`),
  meter: () => P(html`<rect x="6" y="3" width="12" height="18" rx="3"/><circle cx="12" cy="9" r="3"/><path d="M9 16h6"/>`),
  star: () => P(html`<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>`),
  wrench: () => P(html`<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z"/>`),
  swap: () => P(html`<path d="M4 9h13l-3-3M20 15H7l3 3"/>`),
  check: () => P(html`<path d="M5 12l5 5 9-10"/>`),
  share: () => P(html`<path d="M12 3v13M7 8l5-5 5 5M5 13v7h14v-7"/>`),
  doc: () => P(html`<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>`),
  photo: () => P(html`<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 8"/>`),
  pin: () => P(html`<path d="M12 21s7-6.1 7-12a7 7 0 0 0-14 0c0 5.9 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>`),
  play: () => P(html`<path d="M7 4l13 8-13 8z" fill="currentColor"/>`),
  pause: () => P(html`<path d="M7 4h3v16H7zM14 4h3v16h-3z" fill="currentColor"/>`),
  reset: () => P(html`<path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4"/>`),
  folder: () => P(html`<path d="M3 6h6l2 2h10v11H3z"/>`),
  roll: () => P(html`<circle cx="9" cy="12" r="6"/><circle cx="9" cy="12" r="2"/><path d="M15 9h6v6h-6"/>`),
  session: () => P(html`<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>`),
  trash: () => P(html`<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>`),
  bag: () => P(html`<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2"/>`),
};

// MARK: layout

export function NavBar({ title, onBack, backLabel, left, right }) {
  return html`<div class="navbar">
    <div class="left">${onBack ? html`<button class="navbtn" onClick=${onBack}>${Icon.back()}${backLabel ?? t("Back")}</button>` : left}</div>
    <div class="title">${title}</div>
    <div class="right">${right}</div>
  </div>`;
}

export function Section({ title, icon, color, trailing, footer, children, plain }) {
  return html`<div class="section">
    ${title || trailing ? html`<div class="section-head" style=${color ? `--c:${color}` : ""}>
      ${icon ? html`<span class="icon">${icon()}</span>` : null}
      <span class="htitle">${title}</span>
      ${trailing ? html`<span class="trailing">${trailing}</span>` : null}
    </div>` : null}
    ${plain ? children : html`<div class="card">${children}</div>`}
    ${footer ? html`<div class="section-foot">${footer}</div>` : null}
  </div>`;
}

export function Row({ label, value, onClick, chevron, accent, children, sub, cls = "" }) {
  const inner = html`
    ${label !== undefined ? html`<span class="label">${label}${sub ? html`<div class="sub">${sub}</div>` : null}</span>` : null}
    ${value !== undefined ? html`<span class=${"value" + (accent ? " accent" : "")}>${value}</span>` : null}
    ${children}
    ${chevron || (onClick && chevron !== false) ? html`<span class="chev">${Icon.chev()}</span>` : null}`;
  return onClick ? html`<button class=${"row " + cls} onClick=${onClick}>${inner}</button>` : html`<div class=${"row " + cls}>${inner}</div>`;
}

/** Native picker (iOS wheel) behind a colored value, like SwiftUI's menu Picker. */
export function Select({ value, options, onChange, placeholder }) {
  const flat = options.flatMap((o) => (o.group ? o.options : [o]));
  const shown = flat.find((o) => String(o.value) === String(value))?.label ?? placeholder ?? t("Choose…");
  return html`<span class="selectwrap"><span class="shown">${shown}</span><span class="updown">${Icon.updown()}</span>
    <select value=${value} onChange=${(e) => onChange(e.target.value)}>
      ${placeholder !== undefined && !flat.some((o) => String(o.value) === String(value)) ? html`<option value=${value}>${placeholder}</option>` : null}
      ${options.map((o) => (o.group
        ? html`<optgroup label=${o.group}>${o.options.map((x) => html`<option value=${x.value}>${x.label}</option>`)}</optgroup>`
        : html`<option value=${o.value}>${o.label}</option>`))}
    </select></span>`;
}

export const SelectRow = ({ label, full, ...rest }) =>
  full ? html`<div class="row stack full"><span class="label">${label}</span><${Select} ...${rest} /></div>`
    : html`<div class="row"><span class="label">${label}</span><${Select} ...${rest} /></div>`;

export function InputRow({ label, value, onInput, placeholder, type = "text", inputmode, left, autofocus, onBlur }) {
  return html`<label class="row">${label ? html`<span class="label" style="flex:none">${label}</span>` : null}
    <input type=${type} class=${left || !label ? "left" : ""} value=${value ?? ""} placeholder=${placeholder ?? ""} inputmode=${inputmode}
      autofocus=${autofocus} onInput=${(e) => onInput(e.target.value)} onBlur=${onBlur} autocomplete="off" autocorrect="off" /></label>`;
}

export const TextArea = ({ value, onInput, placeholder }) =>
  html`<div class="row"><textarea value=${value ?? ""} placeholder=${placeholder ?? ""} onInput=${(e) => onInput(e.target.value)}></textarea></div>`;

export const Toggle = ({ checked, onChange }) =>
  html`<span class="toggle"><input type="checkbox" checked=${checked} onChange=${(e) => onChange(e.target.checked)} /><span></span></span>`;

export const ToggleRow = ({ label, checked, onChange, sub }) =>
  html`<div class="row"><span class="label">${label}${sub ? html`<div class="sub">${sub}</div>` : null}</span><${Toggle} checked=${checked} onChange=${onChange} /></div>`;

export function Stepper({ value, onChange, min = -Infinity, max = Infinity, step = 1 }) {
  const set = (v) => onChange(Math.min(max, Math.max(min, Math.round(v * 1000) / 1000)));
  return html`<span class="stepper"><button onClick=${() => set(value - step)} disabled=${value <= min}>−</button><button onClick=${() => set(value + step)} disabled=${value >= max}>+</button></span>`;
}

export function ChipBar({ items, selected, onSelect, fill, compact }) {
  return html`<div class=${"chips" + (fill ? " fill" : "") + (compact ? " compact" : "")}>
    ${items.map((i) => html`<button class=${"chip" + (i.value === selected ? " on" : "")} style=${`--c:${i.color}`} onClick=${() => onSelect(i.value)}>${i.label}</button>`)}
  </div>`;
}

export function Segmented({ items, selected, onSelect }) {
  return html`<div class="seg">${items.map((i) => html`<button class=${i.value === selected ? "on" : ""} onClick=${() => onSelect(i.value)}>${i.label}</button>`)}</div>`;
}

export const Pill = ({ text, color, filled }) => html`<span class=${"pill" + (filled ? " filled" : "")} style=${`--c:${color}`}>${text}</span>`;
export const Badge = ({ text, color }) => html`<span class="badge" style=${`--c:${color}`}>${text}</span>`;
export const Tile = ({ icon, color }) => html`<span class="tile" style=${`--c:${color}`}>${icon()}</span>`;

export const BigButton = ({ color, tinted, onClick, disabled, icon, children, type }) =>
  html`<button type=${type ?? "button"} class=${"big" + (tinted ? " tinted" : "")} style=${color ? `--c:${color}` : ""} onClick=${onClick} disabled=${disabled}>${icon ? icon() : null}${children}</button>`;

/** Full-height sheet over the current tab (Log sheet, editors). */
export function Modal({ title, onClose, right, closeLabel, children }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);
  return html`<div class="modal-back" onClick=${(e) => e.target === e.currentTarget && onClose()}>
    <div class="modal"><${NavBar} title=${title} left=${html`<button class="navbtn" onClick=${onClose}>${closeLabel ?? t("Cancel")}</button>`} right=${right} />
      <div class="content">${children}</div></div></div>`;
}

/** Text field with suggestions (Gear autocomplete). Words in any order: "summi 50". */
export function AutoInput({ label, value, onInput, suggestions, onPick, placeholder, render }) {
  const [focus, setFocus] = useState(false);
  const words = (value || "").toLowerCase().split(/\s+/).filter(Boolean);
  const list = focus && words.length
    ? suggestions.filter((s) => { const n = (s.name ?? s).toLowerCase(); return words.every((w) => n.includes(w)) && n !== (value || "").toLowerCase(); }).slice(0, 8)
    : [];
  return html`<div>
    <label class="row">${label ? html`<span class="label" style="flex:none">${label}</span>` : null}
      <input class=${label ? "" : "left"} value=${value ?? ""} placeholder=${placeholder ?? ""} onInput=${(e) => onInput(e.target.value)}
        onFocus=${() => setFocus(true)} onBlur=${() => setTimeout(() => setFocus(false), 200)} autocomplete="off" autocorrect="off" /></label>
    ${list.length ? html`<div class="suggest">${list.map((s) => html`<button onMouseDown=${(e) => e.preventDefault()} onClick=${() => { onPick(s); setFocus(false); }}>
      ${s.name ?? s}${render ? html` <span class="meta">${render(s)}</span>` : null}</button>`)}</div>` : null}
  </div>`;
}

/** Hidden file input opened by a button (camera or library on iPhone). */
export function PhotoButton({ onFile, label, color, capture }) {
  const ref = useRef();
  return html`<span>
    <input ref=${ref} type="file" accept="image/*" capture=${capture ? "environment" : undefined} style="display:none"
      onChange=${(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
    <${BigButton} tinted color=${color} icon=${Icon.photo} onClick=${() => ref.current.click()}>${label}<//>
  </span>`;
}

let toastTimer;
export function toast(msg) {
  let el = document.querySelector(".toast");
  if (!el) { el = document.createElement("div"); el.className = "toast"; document.body.appendChild(el); }
  el.textContent = msg;
  el.style.display = "block";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.display = "none"; }, 2200);
}
