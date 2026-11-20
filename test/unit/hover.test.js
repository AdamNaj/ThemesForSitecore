// A hand-tuned rule that repaints a box must repaint its hovered, focused and pressed states too. The generated map
// carries Sitecore's own `X:hover` beside `X`, and `:hover` adds specificity: a hand rule on `X` alone loses to it,
// so the box jumps back to the map's colour under the mouse (the Experience Editor's info bar turned Guardrail's
// red on hover, 2026-11-20).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const postcss = require("postcss");

const EXT = path.join(__dirname, "..", "..", "extension");
const SURFACES = path.join(EXT, "surfaces");
const THEMES = path.join(EXT, "themes");
const STATE = /:(hover|focus|active)$/;
const PROPS = new Set(["background", "background-color", "background-image", "border-color"]);

// Misses the themes had when this check arrived. Fix them and take them out; the list may only shrink.
const KNOWN = new Set([
  "themes/beacon/login.css: .btn-primary:active { background-color }",
  "themes/beacon/login.css: .btn-primary:focus { background-color }",
  "themes/beacon/shell.css: .filters .filter:hover { background-color }",
  "themes/beacon/shell.css: .filters .filter:hover { border-color }",
  "themes/blueprint/shell.css: .filters .filter:hover { background-color }",
  "themes/blueprint/shell.css: .filters .filter:hover { border-color }",
  "themes/blueprint/shell.css: a.scRibbonEditorTabNormal:hover { background-color }",
  "themes/blueprint/speak.css: .btn-default:active { background-color }",
  "themes/blueprint/speak.css: .btn-default:focus { background-color }",
  "themes/bridge/login.css: .btn-primary:active { background-color }",
  "themes/bridge/shell.css: .filters .filter:hover { background-color }",
  "themes/bridge/shell.css: .filters .filter:hover { border-color }",
  "themes/chicago/shell.css: .scButton:active { border-color }",
  "themes/chicago/shell.css: .scButton:hover { border-color }",
  "themes/chicago/shell.css: input[type=\"submit\"]:active { border-color }",
  "themes/chicago/shell.css: input[type=\"submit\"]:hover { border-color }",
  "themes/debrightify/shell.css: .filters .filter:hover { background-color }",
  "themes/debrightify/shell.css: .filters .filter:hover { border-color }",
  "themes/fjord/shell.css: .filters .filter:hover { background-color }",
  "themes/fjord/shell.css: .filters .filter:hover { border-color }",
  "themes/focus/shell.css: .filters .filter:hover { background-color }",
  "themes/focus/shell.css: .filters .filter:hover { border-color }",
  "themes/longhorn/shell.css: .scButtonPrimary:active { border-color }",
  "themes/longhorn/shell.css: .scButtonPrimary:hover { border-color }",
  "themes/longhorn/shell.css: select:focus { border-color }",
  "themes/menlo/shell.css: select:focus { border-color }",
  "themes/meridian/login.css: .btn-primary:active { background-color }",
  "themes/meridian/login.css: .btn-primary:active { border-color }",
  "themes/meridian/login.css: .btn-primary:focus { background-color }",
  "themes/meridian/login.css: .btn-primary:focus { border-color }",
  "themes/meridian/shell.css: .filters .filter:hover { background-color }",
  "themes/meridian/shell.css: .filters .filter:hover { border-color }",
  "themes/metalsteel/shell.css: .scButton:active { border-color }",
  "themes/metalsteel/shell.css: .scButton:hover { border-color }",
  "themes/metalsteel/shell.css: input[type=\"submit\"]:active { border-color }",
  "themes/metalsteel/shell.css: input[type=\"submit\"]:hover { border-color }",
  "themes/metalsteel/shell.css: select:focus { border-color }",
  "themes/miami/login.css: .btn-primary:active { background-color }",
  "themes/miami/login.css: .btn-primary:active { border-color }",
  "themes/miami/shell.css: .filters .filter:hover { background-color }",
  "themes/miami/shell.css: .filters .filter:hover { border-color }",
  "themes/phosphor/login.css: .btn-primary:active { background-color }",
  "themes/phosphor/shell.css: .filters .filter:hover { background-color }",
  "themes/phosphor/shell.css: .filters .filter:hover { border-color }",
  "themes/santaclara/shell.css: .filters .filter:hover { border-color }",
  "themes/santaclara/shell.css: .scButton:active { border-color }",
  "themes/santaclara/shell.css: .scButton:hover { border-color }",
  "themes/santaclara/shell.css: a#BTAddNewSearch:active { border-color }",
  "themes/santaclara/shell.css: input[type=\"submit\"]:active { border-color }",
  "themes/santaclara/shell.css: input[type=\"submit\"]:hover { border-color }",
  "themes/santaclara/shell.css: select:focus { border-color }",
  "themes/sitecore104/shell.css: .Row:hover { background-color }",
  "themes/sitecore104/shell.css: .filters .filter:hover { background-color }",
  "themes/sitecore104/shell.css: .scListControl > tbody:first-child > tr:first-child:hover { background-color }",
  "themes/sitecore104/shell.css: .scListControl > thead:hover { background-color }",
  "themes/sitecore104/shell.css: .scListControlHead:hover { background-color }",
  "themes/sitecore105/shell.css: .Row:hover { background-color }",
  "themes/sitecore105/shell.css: .filters .filter:hover { background-color }",
  "themes/sitecore105/shell.css: .scListControl > tbody:first-child > tr:first-child:hover { background-color }",
  "themes/sitecore105/shell.css: .scListControl > thead:hover { background-color }",
  "themes/sitecore105/shell.css: .scListControlHead:hover { background-color }",
  "themes/sitecore6/shell.css: .Row:hover { background-color }",
  "themes/sitecore6/shell.css: a.scEditorHeaderButton:hover { background-color }",
  "themes/solar/shell.css: .filters .filter:hover { background-color }",
  "themes/solar/shell.css: .filters .filter:hover { border-color }",
  "themes/sonata/launchpad.css: ::-webkit-scrollbar-thumb:hover { background-color }",
  "themes/sonata/shell.css: ::-webkit-scrollbar-thumb:hover { background-color }",
  "themes/sonata/speak.css: ::-webkit-scrollbar-thumb:hover { background-color }",
  "themes/warp/shell.css: .filters .filter:hover { border-color }",
  "themes/warp/shell.css: .scButton:active { border-color }",
  "themes/warp/shell.css: .scButton:hover { border-color }",
  "themes/warp/shell.css: a#BTAddNewSearch:active { border-color }",
  "themes/warp/shell.css: input[type=\"submit\"]:active { border-color }",
  "themes/warp/shell.css: input[type=\"submit\"]:hover { border-color }",
  "themes/warp/shell.css: select:focus { border-color }",
]);

// "html[...] .a .b:is(:hover, :focus)" -> [".a .b:hover", ".a .b:focus"]; the map's ":is(X)" -> X
function normalise(sel) {
  const s = sel.replace(/^html(\[[^\]]*\]|:not\([^)]*\))*\s+/, "").replace(/^:is\((.*)\)$/, "$1").replace(/\s+/g, " ").trim();
  const m = /^(.*):is\(((?::[\w-]+\s*,?\s*)+)\)$/.exec(s);
  return m ? m[2].split(",").map((p) => m[1] + p.trim()) : [s];
}

function props(file) {
  const out = new Map();
  postcss.parse(fs.readFileSync(file, "utf8")).walkRules((rule) => {
    if (rule.parent.type === "atrule") return;
    const set = rule.nodes.filter((d) => d.type === "decl" && PROPS.has(d.prop)).map((d) => d.prop);
    if (!set.length) return;
    for (const sel of rule.selectors.flatMap(normalise)) {
      const p = out.get(sel) || new Set();
      set.forEach((x) => p.add(x));
      out.set(sel, p);
    }
  });
  return out;
}

const seen = new Set();
const areas = fs.readdirSync(SURFACES).filter((f) => f.endsWith(".gen.css")).map((f) => f.slice(0, -".gen.css".length));

for (const area of areas) {
  const generated = props(path.join(SURFACES, area + ".gen.css"));
  const hands = [path.join(SURFACES, area + ".css"), ...fs.readdirSync(THEMES).map((t) => path.join(THEMES, t, area + ".css"))].filter((f) => fs.existsSync(f));
  test(`${area}: hand-tuned fills hold under the map's :hover, :focus and :active`, () => {
    const misses = [];
    for (const file of hands) {
      const hand = props(file);
      for (const [sel, genProps] of generated) {
        if (!STATE.test(sel)) continue;
        const rest = hand.get(sel.replace(STATE, ""));
        if (!rest) continue;
        const state = hand.get(sel) || new Set();
        for (const p of genProps) if (rest.has(p) && !state.has(p)) misses.push(`${path.relative(EXT, file).split(path.sep).join("/")}: ${sel} { ${p} }`);
      }
    }
    for (const m of misses) seen.add(m);
    assert.deepEqual(misses.filter((m) => !KNOWN.has(m)), [], "restyle these states beside the resting rule");
  });
}

test("every known miss is still a miss (take fixed ones out of KNOWN)", () => {
  assert.deepEqual([...KNOWN].filter((m) => !seen.has(m)), []);
});

test("normalise expands a state list and unwraps the map's :is()", () => {
  assert.deepEqual(normalise('html[data-sct-tokens][data-sct-surface="speak"] .btn-primary:is(:hover, :focus)'), [".btn-primary:hover", ".btn-primary:focus"]);
  assert.deepEqual(normalise('html[data-sct-tokens][data-sct-surface="speak"] :is(.sc .alert.alert-info:hover)'), [".sc .alert.alert-info:hover"]);
});
