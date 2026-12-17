// Works out which theme a Sitecore host gets.
(function (root) {
  const SCT = (root.SCT = root.SCT || {});
  const builtIns = () => SCT.themes || (typeof require === "function" ? require("../themes/themes.js") : []);

  const DEFAULTS = { overrides: {} };

  const catalog = () => builtIns();

  // The Sitecore UI a version serves, which themes are written for: 10.0 to 10.3 serve 10.4's, less its
  // keyboard-focus rules and with older SPEAK stylesheets (the generated maps cover them under data-sct-legacy).
  // SitecoreAI numbers its own releases (sitecore.version.xml says 1.12 since its 2026 base image) and serves 10.5's.
  const legacy = (version) => /^10\.[0-3]$/.test(version || "");
  function uiVersion(version) {
    if (legacy(version)) return "10.4";
    if (/^1\.\d+$/.test(version || "")) return "10.5";
    return version || null;
  }

  // A site without a theme of its own gets Native.
  function resolve(settings, origin, version, cat) {
    const s = settings || DEFAULTS;
    const v = uiVersion(version) || "10.5";
    const theme = cat.find((t) => t.id === (s.overrides || {})[origin]);
    return theme && theme.versions.includes(v) ? theme.id : "native";
  }

  // Settings saved before themes were per site only: the old default becomes each enabled site's own theme.
  function migrate(settings, origins) {
    const overrides = { ...(settings.overrides || {}) };
    if (settings.defaultTheme && settings.defaultTheme !== "native") {
      for (const o of origins) overrides[o] ??= settings.defaultTheme;
    }
    return overrides;
  }

  // The page's title with the site's postfix, swapping out the postfix added before (applied).
  function withPostfix(title, postfix, applied) {
    let base = title;
    if (applied && title === applied) base = "";
    else if (applied && title.endsWith(" " + applied)) base = title.slice(0, -applied.length - 1);
    return [base, postfix].filter(Boolean).join(" ");
  }

  // The favicon's tint: none (off), the theme's accent ("theme"), or a colour of the site's own.
  // ponytail: the accent is the theme's second preview swatch
  function tintColor(setting, theme) {
    if (setting === "theme") return (theme && theme.preview && theme.preview[1]) || null;
    return /^#[0-9a-f]{6}$/i.test(setting || "") ? setting : null;
  }

  // A site's environment, per site in storage.sync `envs`; themes such as Guardrail draw it from data-sct-env.
  const ENVS = ["prod", "staging", "qa", "dev", "sandbox", "local", "beta"];

  // A site's time of day for Meridian, per site in storage.sync `phases`; none follows the clock.
  const PHASES = ["dawn", "day", "dusk", "night"];

  // A site's colour scheme, per site in storage.sync `schemes`; none is the theme's own. Every id any theme draws
  // (theme.json `schemes` says which, and labels them): Whistler's XP Blue, Olive Green and Silver, The Tavern's
  // blue and red substyles.
  const SCHEMES = ["blue", "olive", "silver", "red"];

  // A site's hue, per site and theme in storage.sync `hues` ({ fjord: 40 }), for themes that offer one (themes.js
  // `hue`): degrees round the colour wheel, 1 to 359. Anything else, 0 included, keeps the theme's own colours.
  // A bare number (saved before hues were per theme, or the Sitecore module's) applies to every theme.
  function hue(value, theme) {
    const v = value && typeof value === "object" ? value[theme] : value;
    return Number.isInteger(v) && v > 0 && v < 360 ? v : null;
  }

  // The hues with one theme's set (0 removes it); a bare number saved before is dropped.
  function withHue(hues, theme, value) {
    const next = hues && typeof hues === "object" ? { ...hues } : {};
    if (value) next[theme] = value;
    else delete next[theme];
    return next;
  }

  // Softlight was Fjord's light palette turned half way round the colour wheel. Its sites become Fjord in Light
  // mode at that hue, plus any hue the site had given Softlight. Null when no site used it.
  const SOFTLIGHT_HUE = 180;
  function migrateSoftlight({ overrides = {}, modes = {}, hues = {} }) {
    const sites = Object.keys(overrides).filter((o) => overrides[o] === "softlight");
    if (!sites.length) return null;
    const next = { overrides: { ...overrides }, modes: { ...modes }, hues: { ...hues } };
    for (const o of sites) {
      next.overrides[o] = "fjord";
      next.modes[o] = "light";
      const turned = (SOFTLIGHT_HUE + (hue(hues[o], "softlight") || 0)) % 360;
      next.hues[o] = withHue(withHue(hues[o], "softlight", 0), "fjord", turned);
    }
    return next;
  }

  // Spectrum was Sitecore's layout in colour-blind safe colours, its states drawn as shapes. Its sites become Native
  // with the Colour vision need ticked, which draws the same shapes (Errors in shapes) and words. Null when no site
  // used it.
  function migrateSpectrum({ overrides = {}, accessibility = {} }) {
    const sites = Object.keys(overrides).filter((o) => overrides[o] === "spectrum");
    if (!sites.length) return null;
    const next = { overrides: { ...overrides }, accessibility: { ...accessibility } };
    for (const o of sites) {
      delete next.overrides[o];
      const a = accessibility[o] || {};
      const needs = Array.isArray(a.needs) ? a.needs : [];
      next.accessibility[o] = { ...a, needs: needs.includes("colour-vision") ? needs : [...needs, "colour-vision"] };
    }
    return next;
  }

  // A site's accessibility aids, per site in storage.sync `accessibility` ({ font, spacing, vision, strength }), under
  // every theme and Native: a font drawn for readers with low vision or dyslexia (extension/fonts, SIL OFL), wider
  // letter and word spacing, and a colour filter for a colour vision deficiency at a strength of 1 to 100.
  const FONTS = {
    hyperlegible: { name: "Atkinson Hyperlegible", files: ["AtkinsonHyperlegible-Regular.ttf", "AtkinsonHyperlegible-Bold.ttf"],
      hint: "Made by the Braille Institute for low vision: letters that cannot be mistaken for one another." },
    // one variable file for every weight
    lexend: { name: "Lexend", files: ["Lexend.woff2"], hint: "Wide, evenly spaced letters that many people find less tiring to read." },
    opendyslexic: { name: "OpenDyslexic", files: ["OpenDyslexic-Regular.woff2", "OpenDyslexic-Bold.woff2"],
      hint: "Heavy baselines that help some dyslexic readers keep letters the right way up." },
  };

  // Daltonization (Fidaner, Lin and Ozguven): what a viewer loses (the colour less its simulation) is moved into the
  // channels they still see. Simulations from Machado, Oliveira and Fernandes 2009 at full severity, in linear RGB,
  // where feColorMatrix works by default. Each is one fixed matrix, so the whole filter is one matrix too.
  const VISIONS = {
    protanopia: { sim: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]], shift: "redgreen" },
    deuteranopia: { sim: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]], shift: "redgreen" },
    tritanopia: { sim: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]], shift: "blue" },
  };
  // where the lost difference goes: red-green losses into green and blue, blue-yellow losses into red and green
  const SHIFTS = { redgreen: [[0, 0, 0], [0.7, 1, 0], [0.7, 0, 1]], blue: [[1, 0, 0.7], [0, 1, 0.7], [0, 0, 0]] };

  // The needs a site's user picked (`needs`), in the popup's order: each wakes the aids that serve it.
  const NEEDS = { "screen-reader": "Screen reader", keyboard: "Keyboard", "low-vision": "Low vision", "colour-vision": "Colour vision", reading: "Reading and focus", motion: "Motion" };
  // what ticking a need picks in the font and spacing rows, while they are on their plain choice
  const NEED_PRESETS = { "low-vision": { font: "hyperlegible" }, reading: { font: "opendyslexic", spacing: "wide" } };
  // The aids that switch on and off (`aids`: { id: true|false }, the user's own choice over the needs'), each one
  // extension/lib/aids/<id>.js. always: on by default, under every theme and Native, like the font and spacing.
  // surfaces: detect.js's names it runs on, null for all.
  // ui: a UI improvement, for everyone rather than for a need, and its group in UI_GROUPS: no needs, its own tab in
  // the settings.
  const UI_GROUPS = { editor: "In the Content Editor", return: "Back where you left off", keys: "Keys", desktop: "On the Desktop" };
  const AIDS = {
    "frame-titles": { needs: ["screen-reader"], always: true, surfaces: null, name: "Frame names", hint: "Names each frame, so a screen reader says what it holds" },
    "aria-repair": { needs: ["screen-reader"], always: true, surfaces: ["shell"], name: "Role repair", hint: "Fixes the roles Sitecore gets wrong, so a screen reader reads the tree and the ribbon right" },
    names: { needs: ["screen-reader", "keyboard"], always: true, surfaces: ["shell", "speak", "launchpad", "admin", "login"], name: "Names", hint: "Gives images, icon buttons and clickable parts a name, and lets you press them from the keyboard" },
    landmarks: { needs: ["screen-reader"], always: true, surfaces: ["shell", "speak", "launchpad", "admin"], name: "Landmarks", hint: "Marks the main parts of each page, so a screen reader can jump between them" },
    lang: { needs: ["screen-reader"], always: true, surfaces: ["shell", "speak", "launchpad", "admin", "login"], name: "Page language", hint: "Tells a screen reader which language to speak, from Sitecore's own" },
    "forced-colors": { needs: ["low-vision"], always: true, surfaces: null, name: "High Contrast", hint: "Keeps selections, active tabs and icons visible with Windows High Contrast on" },
    "focus-ring": { needs: ["keyboard", "low-vision"], always: false, surfaces: null, name: "Focus ring", hint: "Draws a clear outline round whatever has keyboard focus" },
    "ribbon-toolbar": { needs: ["keyboard"], always: false, surfaces: ["shell"], name: "Ribbon toolbar", hint: "Makes the ribbon's buttons one Tab stop, with the arrow keys inside" },
    "tree-keys": { ui: "editor", needs: [], always: true, surfaces: ["shell"], name: "Type to search", hint: "Type in the content tree to search its items by name or template, or in the editor to search its fields by name or type; Tab or the arrows move between the matches. A magnifier over the tree and one in the editor's tab bar open a filter box that keeps its part narrowed to the phrase in it; Down and Up there move between the matches, and Enter opens the item or goes to the field" },
    menus: { needs: ["keyboard", "screen-reader"], always: false, surfaces: ["shell"], name: "Menu focus", hint: "Puts focus in a menu when it opens, Start's too, and back where it was when it closes; the arrows move in it, Escape closes it" },
    dialogs: { needs: ["keyboard", "screen-reader"], always: false, surfaces: ["shell"], name: "Dialogs", hint: "Names each dialog, and gives focus back to where it was when one closes" },
    "tab-stops": { needs: ["keyboard", "screen-reader"], always: false, surfaces: ["shell"], name: "Tab stops", hint: "Tab stops only on what you act on: one stop per checkbox and drop-down, none on field labels, the tree's gutter or hidden frames; Enter on the Content tab goes to the first field" },
    regions: { needs: ["keyboard"], always: false, surfaces: ["shell", "speak", "launchpad", "admin"], name: "Skip links and F6", hint: "Skip links at the top of each page, and F6 to move between the top bar, ribbon, tree and editor" },
    targets: { needs: ["keyboard", "low-vision"], always: false, surfaces: ["shell"], name: "Bigger targets", hint: "Makes Sitecore's small icons easier to hit, without moving anything" },
    announcer: { needs: ["screen-reader"], always: false, surfaces: ["shell"], name: "Announcements", hint: "Says which item opened, its warnings and validation, and that it saved" },
    fields: { needs: ["screen-reader"], always: false, surfaces: ["shell"], name: "Field help and errors", hint: "Reads each field's help, and its validation message while Sitecore shows one" },
    "where-am-i": { ui: "editor", needs: [], always: true, surfaces: ["shell"], name: "Where am I", hint: "Shows the item's path, language and version under its name" },
    "not-just-colour": { needs: ["colour-vision"], always: false, surfaces: ["shell"], name: "Errors in words", hint: "Says Error or Warning beside a field Sitecore marks only in red or yellow" },
    "state-shapes": { needs: ["colour-vision"], always: false, surfaces: ["shell"], name: "Errors in shapes", hint: "Gives each validation state a shape as well as a colour: crosses or a wave beside the field, a solid or dashed outline, and a triangle, ring or tick for Sitecore's coloured squares" },
    "reduced-motion": { needs: ["motion"], always: false, surfaces: null, name: "Reduced motion", hint: "Stops Sitecore's and the theme's animations and transitions" },
    "focus-mode": { needs: ["reading"], always: false, surfaces: ["shell"], name: "Focus mode", hint: "Fades the other fields, the tree and the ribbon while you edit a field" },
    "sticky-header": { ui: "editor", needs: [], always: true, surfaces: ["shell"], name: "Sticky item header", hint: "Keeps the item's name and icon in view while its fields scroll under them" },
    "item-info": { ui: "editor", needs: [], always: true, surfaces: ["shell"], name: "Item info", hint: "Shows when the item was modified and by whom, whether it is published and, with the Sitecore module, whether it is stored in the database or the resource files, with menus to copy its name, path or ID and to open its templates or its page on the website" },
    "field-menu": { ui: "editor", needs: [], always: true, surfaces: ["shell"], name: "Field menu", hint: "A menu on each field's label, or Shift+F10 in the field: copy the field's name or its type, open the field or the template that defines it, and reset it to its standard value" },
    "list-items": { ui: "editor", needs: [], always: true, surfaces: ["shell"], name: "Listed items", hint: "In a Treelist, Multilist or Droplink field: each listed item's path after its name, a little faded, and an arrow beside the item under the pointer that opens it, scrolled into view in the content tree" },
    "content-tab": { ui: "editor", needs: [], always: true, surfaces: ["shell"], name: "Content tab first", hint: "Opens every item on its Content tab, not on a Folder or other editor tab" },
    "ce-state": { ui: "return", needs: [], always: true, surfaces: ["shell"], name: "Remember Content Editor state", hint: "Opens the Content Editor on the item you last had open, with Quick Info open or closed as you left it" },
    "ee-state": { ui: "return", needs: [], always: true, surfaces: ["ee"], name: "Remember Experience Editor state", hint: "Opens the Experience Editor on the page you last had open, unless you open it on a page of your choosing" },
    "section-toggle": { ui: "editor", needs: [], always: true, surfaces: ["shell"], name: "Back, forward, expand and collapse", hint: "Buttons beside the editor tabs: Back and Forward through the items you opened, and open or close every section of the item's fields. The mouse's back and forward buttons go through the items too, instead of leaving the page" },
    "field-sizes": { ui: "editor", needs: [], always: true, surfaces: ["shell"], name: "Field sizes", hint: "Drag a Rich Text, Multi-Line Text, Multilist, Treelist or Checklist field taller or shorter by its bottom-right corner, every field of its type with it, or give one a height of its own by clicking its corner" },
    "image-preview": { ui: "editor", needs: [], always: true, surfaces: ["shell"], name: "Image preview", hint: "Drag an Image field's preview taller or shorter, and show the image at its own size, filling the preview or fitted in it" },
    "field-length": { ui: "editor", needs: [], always: true, surfaces: ["shell"], name: "Character limits", hint: "Shows how many characters each text field holds, against the limit its validation rules set where there is one, and how many are left or too many" },
    "locked-fields": { ui: "editor", needs: [], always: true, surfaces: ["shell"], name: "Locked fields", hint: "Marks a field you cannot edit with a padlock and a faint hatch, and the warning over a locked item with the same hatch" },
    "section-issues": { ui: "editor", needs: [], always: true, surfaces: ["shell"], name: "Section errors and warnings", hint: "Shows on each section's title bar how many of its fields have validation errors and warnings, collapsed sections too" },
    "reading-guide": { needs: ["reading"], always: false, surfaces: ["shell", "speak", "launchpad", "admin", "login"], name: "Reading guide", hint: "A soft band across the line you are reading" },
    "quiet-ribbon": { ui: "editor", needs: [], always: true, surfaces: ["shell"], name: "Quiet ribbon", hint: "Lets you hide the ribbon groups you never use" },
    "command-palette": { ui: "keys", needs: [], always: true, surfaces: ["shell", "speak", "launchpad"], name: "Command palette", hint: "Ctrl+Shift+Space: type a ribbon command, or an item path or ID, and press Enter" },
    "window-snap": { ui: "desktop", needs: [], always: true, surfaces: ["shell"], name: "Window snap", hint: "Snaps a Desktop window to the left or right half, as Windows does: Ctrl+Alt+Left or Right, a drag to the Desktop's side, or the layouts that open over its Maximize button. A drag to the top or Ctrl+Alt+Up maximizes it; Ctrl+Alt+Down, or dragging it off its half, gives it back its size" },
    "shortcuts-help": { ui: "keys", needs: [], always: true, surfaces: ["shell", "speak", "launchpad", "admin"], name: "Shortcuts help", hint: "F1 lists the page's keyboard shortcuts, Sitecore's and ours, and what each aid and improvement that is on does" },
  };

  // what ticking a need changes, in a sentence or two for its chip's tooltip
  function needEffects(need) {
    const names = Object.values(AIDS).filter((a) => a.needs.includes(need)).map((a) => a.name);
    const out = names.length ? [`Switches on ${names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]}.`] : [];
    const p = NEED_PRESETS[need] || {};
    const picks = [p.font && `the ${FONTS[p.font].name} font`, p.spacing && `${p.spacing} spacing`].filter(Boolean);
    if (picks.length) out.push(`Picks ${picks.join(" and ")}, unless you chose your own.`);
    return out.join(" ") || "Nothing yet: the aids for it are still to come.";
  }

  // null when everything is off
  function accessibility(value) {
    const v = value && typeof value === "object" ? value : {};
    const font = Object.hasOwn(FONTS, v.font) ? v.font : null;
    const spacing = v.spacing === "wide" ? "wide" : null;
    const vision = Object.hasOwn(VISIONS, v.vision) ? v.vision : null;
    const strength = vision ? (Number.isInteger(v.strength) && v.strength > 0 && v.strength <= 100 ? v.strength : 100) : null;
    const needs = Array.isArray(v.needs) ? Object.keys(NEEDS).filter((n) => v.needs.includes(n)) : [];
    const aids = {};
    if (v.aids && typeof v.aids === "object") for (const id of Object.keys(AIDS)) if (typeof v.aids[id] === "boolean") aids[id] = v.aids[id];
    return font || spacing || vision || needs.length || Object.keys(aids).length ? { font, spacing, vision, strength, needs, aids } : null;
  }

  // Why an aid is on or off for accessibility() a: "own" (the user's choice), the need that wakes it, "always", or null.
  function aidReason(a, id) {
    const aid = AIDS[id];
    if (a && Object.hasOwn(a.aids, id)) return "own";
    const need = a && aid.needs.find((n) => a.needs.includes(n));
    return need || (aid.always ? "always" : null);
  }

  // The aids that run in a frame, in AIDS order, under every theme and Native; surface null: any.
  function enabledAids(a, { surface }) {
    return Object.keys(AIDS).filter((id) => {
      const aid = AIDS[id];
      if (surface && aid.surfaces && !aid.surfaces.includes(surface)) return false;
      const reason = aidReason(a, id);
      if (reason === "own") return a.aids[id];
      return !!reason;
    });
  }

  // The 3x3 correction for a vision at a strength (1 to 100): I + s * shift * (I - sim).
  function visionMatrix(vision, strength) {
    const { sim, shift } = VISIONS[vision];
    const m = SHIFTS[shift];
    const s = strength / 100;
    return [0, 1, 2].map((r) => [0, 1, 2].map((c) =>
      (r === c ? 1 : 0) + s * [0, 1, 2].reduce((sum, k) => sum + m[r][k] * ((k === c ? 1 : 0) - sim[k][c]), 0)));
  }
  // as feColorMatrix's values: four rows of five, alpha untouched
  const visionValues = (vision, strength) =>
    [...visionMatrix(vision, strength).map((row) => [...row.map((x) => +x.toFixed(5)), 0, 0]), [0, 0, 0, 1, 0]].flat().join(" ");

  // A site's tuning, per site in storage.sync `tunings`, under every token theme: [lowest, highest, plain] for each, in
  // percent but the hue shift's degrees. It turns the theme's own colours (engine.js applyTone), never icons, images
  // or the item's content.
  const TUNING = { brightness: [50, 150, 100], contrast: [50, 150, 100], gamma: [50, 200, 100], saturation: [0, 200, 100], hueShift: [-180, 180, 0] };
  // the settings that are off their plain value, null when none is
  function tuning(value) {
    const v = value && typeof value === "object" ? value : {};
    const out = {};
    for (const [k, [min, max, plain]] of Object.entries(TUNING)) {
      if (Number.isInteger(v[k]) && v[k] >= min && v[k] <= max && v[k] !== plain) out[k] = v[k];
    }
    return Object.keys(out).length ? out : null;
  }
  // tuning() t as factors: brightness and gamma per sRGB channel as a monitor's (brightness * in ^ (1 / gamma)),
  // contrast round mid-grey, then saturation and hue in OKLCH, where they leave lightness alone
  const tone = (t) => t && {
    amplitude: (t.brightness ?? 100) / 100,
    exponent: +(100 / (t.gamma ?? 100)).toFixed(4),
    contrast: (t.contrast ?? 100) / 100,
    saturation: (t.saturation ?? 100) / 100,
    hue: t.hueShift ?? 0,
  };
  // a CSS colour turned by tone() f: relative colour syntax, so any colour a token holds (oklch(from ...), a
  // color-mix(), a named colour) takes it, its alpha kept; only the steps that change anything. Relative colours
  // are not clamped, and Chrome draws a channel past 255 under alpha wrongly (a pale bar at 80% turned yellow), so
  // every step ends in sRGB's range.
  function toneColor(value, f) {
    let c = value;
    if (f.amplitude !== 1 || f.exponent !== 1 || f.contrast !== 1) {
      const ch = (x) => `clamp(0, (${f.amplitude} * pow(${x} / 255, ${f.exponent}) - 0.5) * ${+(f.contrast * 255).toFixed(3)} + 127.5, 255)`;
      c = `rgb(from ${c} ${ch("r")} ${ch("g")} ${ch("b")} / alpha)`;
    }
    if (f.saturation !== 1 || f.hue) {
      c = `oklch(from ${c} l calc(c * ${f.saturation}) calc(h + ${f.hue}) / alpha)`;
      c = `rgb(from ${c} clamp(0, r, 255) clamp(0, g, 255) clamp(0, b, 255) / alpha)`;
    }
    return c;
  }
  // css with every hex colour turned by tone() f (an aid's CSS, which names its status colours outright); as it is
  // when f is null. An aid's selectors hold no #id that reads as hex (build.test.js checks).
  const toneHex = (css, f) => (f ? css.replace(/#[0-9a-f]{3,8}\b(?![\w-])/gi, (hex) => toneColor(hex, f)) : css);

  // Icon fonts and code editors keep their own: Sitecore's .si and .sic and Glyphicons draw icons, Ace (SPE's ISE)
  // and jQuery Terminal (SPE's Console, the ISE's results and the script runner) measure their monospace characters.
  // #ScriptResult is the ISE's results pane: SPE sets the user's font on it inline, and the terminal inside inherits it.
  // .spe-completion-menu is the terminal's completion list, on <body>, in the terminal's font.
  const KEEP = ".si,.sic,.glyphicon,.ace_editor,.ace_editor *,.terminal,.terminal *,#ScriptResult,#ScriptResult *,.spe-completion-menu,.spe-completion-menu *,pre,code,kbd,samp";
  // A frame's CSS for accessibility(), url(path) giving a packaged file's address; the colour filter is the SVG filter
  // #sct-vision the engine adds beside it. In a layer, its !important wins over every unlayered !important of the
  // page's and the theme's, whatever their specificity.
  // ponytail: no line-height; Sitecore's rows and ribbons have fixed heights that taller lines would clip
  function accessibilityCss(a, url) {
    if (!a || !(a.font || a.spacing || a.vision)) return "";
    const font = a.font && FONTS[a.font];
    const family = font && `"SCT ${font.name}"`;
    return [
      ...(font ? font.files.map((f, i) => `@font-face{font-family:${family};src:url("${url(`fonts/${f}`)}");font-weight:${i ? "600 900" : font.files.length > 1 ? "100 599" : "100 900"}}`) : []),
      "@layer sct-accessibility{",
      ...(font ? [`:root[data-sct-font] :not(${KEEP}){font-family:${family},sans-serif!important}`] : []),
      // spacing inherits: what keeps its own gets normal spacing back, which any spacing the page sets on it wins over
      ...(a.spacing ? [`:root[data-sct-spacing] :not(${KEEP}){letter-spacing:.06em!important;word-spacing:.16em!important}`,
        `:root[data-sct-spacing] :is(${KEEP}){letter-spacing:normal;word-spacing:normal}`] : []),
      ...(a.vision ? [":root[data-sct-vision]{filter:url(#sct-vision)!important}"] : []),
      "}",
    ].join("\n");
  }

  SCT.settings = {
    DEFAULTS, ENVS, PHASES, SCHEMES, FONTS, VISIONS, catalog, legacy, uiVersion, resolve, migrate, withPostfix, tintColor, hue, withHue, migrateSoftlight, migrateSpectrum,
    accessibility, accessibilityCss, visionMatrix, visionValues, TUNING, tuning, tone, toneColor, toneHex, NEEDS, NEED_PRESETS, needEffects, AIDS, UI_GROUPS, aidReason, enabledAids,
  };
  if (typeof module !== "undefined") module.exports = SCT.settings;
})(globalThis);
