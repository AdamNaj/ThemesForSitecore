// The accessibility aids runner (engine.js) and its aids, on a fixture page that runs the engine with a fake host.
const { test, expect } = require("@playwright/test");
const { fixtureServer } = require("./helpers");

const PORT = 4930;
const URL = `http://localhost:${PORT}/sitecore/shell/aids.html`;
let server;
test.beforeAll(async () => (server = await fixtureServer(PORT)));
test.afterAll(() => server.close());

const titles = (page) => page.evaluate(() => [...document.querySelectorAll("iframe")].map((f) => f.getAttribute("title")));
const NAMED = ["Content Editor", "Mine", null, "Sitecore: Bar"];
const UNNAMED = [null, "Mine", null, null];
const ALL_OFF = Object.keys(require("../../extension/lib/settings.js").AIDS).map((id) => `-${id}`).join(",");
// a setting change, as the host reports it
const change = (page, kind, set) => page.evaluate(([k, s]) => (Object.assign(fake, s), fake.fire(k)), [kind, set]);
const ready = (page, surface = "shell") => page.waitForFunction((s) => window.SCT?.engine && document.documentElement.dataset.sctSurface === s && document.readyState === "complete", surface);

test("an always-on aid names frames under Native and every theme; switched off it stays off", async ({ page }) => {
  await page.goto(URL);
  await ready(page);
  await expect.poll(() => titles(page)).toEqual(NAMED);
  await change(page, "theme", { theme: "fjord" });
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.sctTheme)).toBe("fjord");
  expect(await titles(page)).toEqual(NAMED);
  await change(page, "accessibility", { site: { accessibility: { aids: { "frame-titles": false } } } });
  await expect.poll(() => titles(page)).toEqual(UNNAMED);
  await change(page, "theme", { theme: "native" });
  await page.waitForTimeout(100);
  expect(await titles(page)).toEqual(UNNAMED);
});

test("running again changes nothing; stopping restores the page exactly", async ({ page }) => {
  await page.goto(`${URL}?aids=${ALL_OFF}`);
  await ready(page);
  const before = await page.evaluate(() => document.body.innerHTML);
  await change(page, "accessibility", { site: {} });
  await expect.poll(() => titles(page)).toEqual(NAMED);
  await change(page, "accessibility", {});
  const once = await page.evaluate(() => document.body.innerHTML);
  await change(page, "accessibility", {});
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => document.body.innerHTML)).toBe(once);
  await page.evaluate(() => SCT.engine.unload());
  expect(await page.evaluate(() => document.body.innerHTML)).toBe(before);
});

test("a frame added later is named on the next pass", async ({ page }) => {
  await page.goto(`${URL}?theme=fjord`);
  await ready(page);
  await page.evaluate(() => {
    const f = document.createElement("iframe");
    f.id = "late";
    f.src = "/sitecore/shell/Controls/Rich%20Text%20Editor/Preview.aspx?id=1";
    document.body.append(f);
  });
  await expect.poll(() => page.evaluate(() => document.getElementById("late").title)).toBe("Rich text preview");
});

test("a theme switch keeps the aids' changes, and the theme's", async ({ page }) => {
  await page.goto(`${URL}?theme=fjord`);
  await ready(page);
  await expect.poll(() => titles(page)).toEqual(NAMED);
  await change(page, "theme", { theme: "chicago" });
  await expect.poll(() => page.evaluate(() => !!document.getElementById("sct-chicago-clock"))).toBe(true);
  expect(await titles(page)).toEqual(NAMED);
});

test("an aid that throws is switched off alone", async ({ page }) => {
  const warnings = [];
  page.on("console", (m) => m.type() === "warning" && warnings.push(m.text()));
  await page.goto(`${URL}?boom&theme=fjord`);
  await ready(page);
  await expect.poll(() => titles(page)).toEqual(NAMED);
  expect(await page.evaluate(() => document.body.hasAttribute("data-boom"))).toBe(false);
  expect(warnings.filter((w) => w.includes("boom"))).toHaveLength(1);
});

// adds an iframe with this src and returns its title once the aids have had a pass
const addFrame = async (page, src) => {
  const id = await page.evaluate((s) => {
    const f = document.createElement("iframe");
    f.id = `f${Math.random().toString(36).slice(2)}`;
    f.setAttribute("src", s);
    document.body.append(f);
    return f.id;
  }, src);
  await page.waitForTimeout(150);
  return page.evaluate((i) => document.getElementById(i).getAttribute("title"), id);
};

test("a frame whose src changes is renamed", async ({ page }) => {
  await page.goto(`${URL}?theme=fjord`);
  await ready(page);
  await expect.poll(() => titles(page)).toEqual(NAMED);
  await page.evaluate(() => document.querySelector("iframe").setAttribute("src", "/sitecore/shell/Controls/Rich%20Text%20Editor/Preview.aspx"));
  await expect.poll(async () => (await titles(page))[0]).toBe("Rich text preview");
});

test("frames outside Sitecore's own pages are left alone", async ({ page }) => {
  await page.goto(`${URL}?theme=fjord`);
  await ready(page);
  expect(await addFrame(page, "https://www.youtube.com/embed/abc123")).toBe(null);
  expect(await addFrame(page, "/en/products/page")).toBe(null);
  expect(await addFrame(page, "javascript:0")).toBe(null);
});

test("a Sheer UI dialog is named after its control", async ({ page }) => {
  await page.goto(`${URL}?theme=fjord`);
  await ready(page);
  expect(await addFrame(page, "/sitecore/shell/default.aspx?xmlcontrol=RichText.InsertLink&la=en")).toBe("Sitecore: Insert Link");
});

test("frames come back named after Sitecore replaces the markup", async ({ page }) => {
  await page.goto(`${URL}?theme=fjord`);
  await ready(page);
  await page.evaluate(() => {
    const box = document.createElement("div");
    box.id = "box";
    document.body.append(box);
    box.innerHTML = '<iframe src="/sitecore/shell/Applications/Content%20Editor.aspx"></iframe>';
  });
  await expect.poll(() => page.evaluate(() => document.querySelector("#box iframe").title)).toBe("Content Editor");
  await page.evaluate(() => (document.getElementById("box").innerHTML = '<iframe src="/sitecore/shell/Controls/JqueryModalDialogs.html"></iframe>'));
  await expect.poll(() => page.evaluate(() => document.querySelector("#box iframe").title)).toBe("Dialog");
});

test("a CSS-only aid's rules are in the page while it runs, and gone after", async ({ page }) => {
  await page.goto(`${URL}?css&theme=fjord`);
  await ready(page);
  const css = () => page.evaluate(() => document.querySelector("style[data-sct-aids]")?.textContent || null);
  await expect.poll(css).toContain("body{outline:3px solid red}");
  expect(await css()).toMatch(/^@layer sct-accessibility\{/);
  await change(page, "accessibility", { site: { accessibility: { aids: { paint: false } } } });
  await expect.poll(css).not.toContain("body{outline:3px solid red}");
});

test("rows the aids add above the view leave the editor's scroll offset where Sitecore put it", async ({ page }) => {
  await page.goto(URL);
  await ready(page);
  await expect.poll(() => titles(page)).toEqual(NAMED);
  const top = await page.evaluate(() => {
    const panel = document.createElement("div");
    panel.className = "scEditorPanel";
    panel.style.cssText = "height:200px;overflow:auto";
    panel.innerHTML = "<p style='height:150px;margin:0'></p>".repeat(20);
    document.body.append(panel);
    panel.scrollTop = 1000;
    const row = document.createElement("div");
    row.style.height = "80px";
    panel.prepend(row);
    return panel.scrollTop;
  });
  expect(top).toBe(1000);
});

// One aid fixture, the way every aid is held to the spec's section 5: themed, check() holds; another pass changes
// nothing; after rerender() (Sitecore replacing the markup) check() holds again; unloading the engine leaves the
// body exactly as it was.
async function aidCase(page, url, { surface = "shell", check, rerender }) {
  await page.goto(`${url}${url.includes("?") ? "&" : "?"}theme=fjord`);
  await ready(page, surface);
  const before = await page.evaluate(() => window.pristine);
  await expect.poll(check).toBe(true);
  const once = await page.evaluate(() => document.body.innerHTML);
  await change(page, "accessibility", {});
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => document.body.innerHTML)).toBe(once);
  if (rerender) {
    await page.evaluate(rerender);
    await expect.poll(check).toBe(true);
    await page.evaluate(() => SCT.engine.unload());
    return;
  }
  await page.evaluate(() => SCT.engine.unload());
  expect(await page.evaluate(() => document.body.innerHTML)).toBe(before);
}

const CE = `http://localhost:${PORT}/sitecore/shell/Applications/ce-aids.html`;
// a tree of nodes as Sitecore renders them after an expand: the same shape, new elements
const EXPANDED = () => {
  const tree = document.querySelector(".scContentTree");
  tree.innerHTML = tree.innerHTML.replace('aria-expanded="false"', 'aria-expanded="true"').replace(/role="treeitem"/g, 'role="group"').replace(/ role="group"(?=>)/g, "");
};

test("aria-repair: tree items, the ribbon's tablist and labelled images", async ({ page }) => {
  await aidCase(page, CE, {
    check: () => page.evaluate(() => {
      const $ = (s) => document.querySelector(s);
      const items = [...document.querySelectorAll(".scContentTree a")];
      return items.length === 5 && items.every((a) => a.getAttribute("role") === "treeitem")
        && $("#Tree_Node_1 + div").getAttribute("role") === "group"
        && $("#Gutter1").getAttribute("role") === null
        && $(".scRibbon").getAttribute("role") === "region" && $(".scRibbon").getAttribute("aria-label") === "The content editor ribbon"
        && $(".scRibbonNavigatorButtonsGroupButtons").getAttribute("role") === "tablist"
        && $(".scRibbonNavigatorButtonsGroupButtons").getAttribute("aria-label") === "Ribbon tabs"
        && $("#Section_Data_Glyph").alt === "Data";
    }),
    rerender: EXPANDED,
  });
});

const LAUNCHPAD = `http://localhost:${PORT}/sitecore/client/Applications/Launchpad-aids.html`;
const ADMIN = `http://localhost:${PORT}/sitecore/admin/aids.html`;
// every image has an alt (a name or "" for decoration), and every control a name
const allNamed = () => [...document.querySelectorAll("img")].every((i) => i.hasAttribute("alt") || i.hasAttribute("aria-labelledby"))
  && [...document.querySelectorAll("a, button, [role=button], [role=tab], select, input:not([type=hidden])")].every((el) =>
    (el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.labels?.length || (el.tagName === "IMG" && el.alt) || el.textContent.trim() || el.title || [...el.querySelectorAll("img")].some((i) => i.alt)));

test("names: images, icon buttons and clickable parts in the Content Editor", async ({ page }) => {
  await aidCase(page, CE, {
    check: () => page.evaluate((all) => {
      const $ = (s) => document.querySelector(s);
      return eval(all)() && $("#FieldMarker1 img").alt === "" && $("#Titled").alt === "Lock state"
        && $(".scRibbonPanelUp").alt === "Scroll up" && $(".scRibbonPanelOpen").alt === "More options"
        && $(".scComboboxDropDown").alt === "Show options" && $("#BTAddNewSearch").getAttribute("aria-label") === "New search"
        && $(".bucketSearch").getAttribute("aria-label") === "Search"
        && $("#FIELD2_unselected").getAttribute("aria-label") === "Available items" && $("#FIELD2_selected").getAttribute("aria-label") === "Selected items"
        && $("#CopyId").getAttribute("role") === "button" && $("#CopyId").tabIndex === 0
        && $(".scRibbonPanelUp").getAttribute("role") === "button"
        && $("#Section_Data").getAttribute("role") === null && $("#RibbonPanel").getAttribute("role") === null; // they hold a control already
    }, `(${allNamed})`),
    rerender: () => (document.querySelector("#Section_Data_controls td").innerHTML += ""),
  });
});

test("names: a made button answers Enter and Space once, and never a key Sitecore handled", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord`);
  await ready(page);
  await expect.poll(() => page.evaluate(() => document.getElementById("CopyId").getAttribute("role"))).toBe("button");
  await page.focus("#CopyId");
  await page.keyboard.press("Enter");
  await page.keyboard.press(" ");
  expect(await page.evaluate(() => window.clicks)).toBe(2);
  await page.evaluate(() => document.getElementById("CopyId").addEventListener("keydown", (e) => e.preventDefault()));
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => window.clicks)).toBe(2);
});

test("names: Launchpad's logo, tiles and portrait", async ({ page }) => {
  await aidCase(page, LAUNCHPAD, {
    surface: "launchpad",
    check: () => page.evaluate((all) => eval(all)() && document.querySelector(".sc-global-logo").getAttribute("aria-label") === "Launchpad"
      && [...document.querySelectorAll(".sc-launchpad img")].every((i) => i.alt === "") && document.getElementById("globalHeaderUserPortrait").alt === "", `(${allNamed})`),
  });
});

test("names: the admin pages' icons beside their text", async ({ page }) => {
  await aidCase(page, ADMIN, {
    surface: "admin",
    check: () => page.evaluate((all) => eval(all)() && [...document.querySelectorAll(".tools img")].every((i) => i.alt === ""), `(${allNamed})`),
  });
});

const DESKTOP = `http://localhost:${PORT}/sitecore/shell/desktop-aids.html`;
const landmark = (s) => { const el = document.querySelector(s); return el && [el.getAttribute("role"), el.getAttribute("aria-label")].join(":"); };

test("landmarks: the tree, the editor, the Desktop and Launchpad", async ({ page }) => {
  await aidCase(page, CE, {
    check: () => page.evaluate((l) => (l = eval(l), l("#ContentTreePanel") === "navigation:Content tree" && l("#ContentEditor") === "main:Item editor"), `(${landmark})`),
  });
  await aidCase(page, DESKTOP, {
    check: () => page.evaluate((l) => (l = eval(l), l("#Desktop") === "main:Desktop" && l("#Startbar") === "region:Taskbar"), `(${landmark})`),
  });
  await aidCase(page, LAUNCHPAD, {
    surface: "launchpad",
    // one banner: the page has one already
    check: () => page.evaluate((l) => (l = eval(l), l(".sc-applicationHeader") === ":" && l(".sc-launchpad") === "main:Launchpad"), `(${landmark})`),
  });
  await aidCase(page, ADMIN, {
    surface: "admin",
    check: () => page.evaluate((l) => (l = eval(l), l("mat-toolbar") === "banner:"), `(${landmark})`),
  });
});

test("lang: Sitecore's UI language, never over the page's own", async ({ page }) => {
  const lang = () => page.evaluate(() => document.documentElement.getAttribute("lang"));
  await page.goto(`${DESKTOP}?theme=fjord`); // no cookie: the form's lang_da class
  await ready(page);
  await expect.poll(lang).toBe("da");
  await page.evaluate(() => (document.cookie = "shell#lang=de; path=/"));
  await page.goto(`${CE}?theme=fjord&sc_lang=fr`); // the cookie wins over the address and the form
  await ready(page);
  await expect.poll(lang).toBe("de");
  await page.evaluate(() => SCT.engine.unload());
  expect(await lang()).toBe(null);
  await page.goto(`${ADMIN}?theme=fjord`); // the page says en itself
  await ready(page, "admin");
  await page.waitForTimeout(200);
  expect(await lang()).toBe("en");
});

test("forced-colors: selections and the themes' glyphs stay visible with High Contrast on", async ({ page }) => {
  const look = () => page.evaluate(() => {
    const probe = document.createElement("i");
    probe.style.cssText = "background:Highlight;forced-color-adjust:none";
    document.body.append(probe);
    const highlight = getComputedStyle(probe).backgroundColor;
    probe.remove();
    const s = (q) => getComputedStyle(document.querySelector(q));
    return { tree: s("#Tree_Node_2").backgroundColor === highlight, tab: s("#RibbonX_Nav_Home").backgroundColor === highlight,
      editorTab: s("#BContent").backgroundColor === highlight, glyph: s(".sc-global-logo").forcedColorAdjust, text: s("#Section_Data").forcedColorAdjust };
  });
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto(`${CE}?theme=fjord`);
  await ready(page);
  await expect.poll(look).toEqual({ tree: true, tab: true, editorTab: true, glyph: "none", text: "auto" });
  await page.emulateMedia({ forcedColors: "none" });
  expect(await look()).toMatchObject({ tree: false, tab: false, editorTab: false });
});

test("focus-ring: a visible ring, thicker for low vision", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord`);
  await ready(page);
  const ring = async () => {
    await page.focus(".scRibbonToolbarLargeButton");
    return page.evaluate(() => { const s = getComputedStyle(document.activeElement); return `${s.outlineStyle} ${s.outlineWidth}`; });
  };
  const before = await ring();
  await change(page, "accessibility", { site: { accessibility: { needs: ["keyboard"] } } });
  await expect.poll(ring).toBe("solid 2px");
  expect(await page.evaluate(() => document.documentElement.dataset.sctNeeds)).toBe("keyboard");
  await change(page, "accessibility", { site: { accessibility: { needs: ["keyboard", "low-vision"] } } });
  await expect.poll(ring).toBe("solid 3px");
  await change(page, "accessibility", { site: {} });
  await expect.poll(ring).toBe(before);
  expect(await page.evaluate(() => document.documentElement.dataset.sctNeeds)).toBe(undefined);
});

// Sitecore 10.4 and 10.5 make each strip a tabpanel: the toolbar goes inside it, round the strip's groups
const toolbar = () => {
  const strip = document.getElementById("RibbonX_Strip_Home");
  const bar = strip.querySelector(':scope > [role="toolbar"]');
  return bar && [strip.getAttribute("role"), bar.getAttribute("aria-labelledby"), bar.querySelectorAll(":scope > .chunk").length].join();
};

test("ribbon-toolbar: a toolbar inside Sitecore's tabpanel, made again after a re-render, undone exactly", async ({ page }) => {
  const check = () => page.evaluate(toolbar).then((t) => t === "tabpanel,RibbonX_Nav_Home,2");
  await aidCase(page, `${CE}?needs=keyboard`, { check });
  await aidCase(page, `${CE}?needs=keyboard`, {
    check,
    rerender: () => { const s = document.getElementById("RibbonX_Strip_Home"); s.innerHTML = new DOMParser().parseFromString(window.pristine, "text/html").getElementById("RibbonX_Strip_Home").innerHTML; },
  });
});

test("ribbon-toolbar: one Tab stop, arrows inside, back where you left it", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord`);
  await ready(page);
  // Quiet ribbon off: its × on each group is a stop of its own
  await change(page, "accessibility", { site: { accessibility: { needs: ["keyboard"], aids: { "quiet-ribbon": false } } } });
  const at = () => page.evaluate(() => { const a = document.activeElement; return a.id || a.className || a.textContent.trim(); });
  await expect.poll(() => page.evaluate(toolbar)).toBe("tabpanel,RibbonX_Nav_Home,2");
  await page.focus("#RibbonX_Nav_Home");
  await page.keyboard.press("Tab");
  expect(await at()).toBe("scRibbonToolbarLargeButton");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  expect(await at()).toBe("scRibbonPanelOpen");
  await page.keyboard.press("End");
  expect(await at()).toBe("scRibbonToolbarSmallButton");
  await page.keyboard.press("ArrowRight"); // wraps
  expect(await at()).toBe("scRibbonToolbarLargeButton");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  expect(await at()).toBe("scRibbonPanelOpen");
  await page.keyboard.press("Tab"); // out in one press
  expect(await at()).toBe("TreeSearch");
  await page.keyboard.press("Shift+Tab"); // back in, where it was
  expect(await at()).toBe("scRibbonPanelOpen");
  await page.keyboard.press("Shift+Tab");
  expect(await at()).toBe("RibbonX_Nav_Home");
});

test("tree-keys: typing narrows the tree to the matches and their path; Tab moves, Backspace and Delete shorten", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord`);
  await ready(page);
  await change(page, "accessibility", { site: { accessibility: { needs: ["keyboard"], aids: { "tree-keys": true } } } });
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.sctNeeds)).toBe("keyboard");
  const at = () => page.evaluate(() => document.activeElement.textContent.trim());
  const panel = () => page.evaluate(() => { const p = document.querySelector("sct-tree-find"); return p.hidden ? null : p.textContent; });
  // the items on screen, and the ones kept only as a match's path
  const tree = () => page.evaluate(() => {
    const items = [...document.querySelectorAll('.scContentTree a[id^="Tree_Node_"]')].filter((a) => a.getClientRects().length);
    return items.map((a) => a.textContent.trim() + (a.hasAttribute("data-sct-find-path") ? " (path)" : ""));
  });
  // Sitecore deletes the item on Delete, in its handler on the tree
  await page.evaluate(() => document.getElementById("ContentTreeInnerPanel").addEventListener("keydown", (e) => e.key === "Delete" && (window.deleted = true)));
  await page.focus("#Tree_Node_1");
  await page.keyboard.type("m");
  expect(await at()).toBe("Media Library");
  expect(await panel()).toBe("m1 of 1 · Tab for the next · Enter to go there");
  expect(await tree()).toEqual(["sitecore (path)", "Media Library"]);
  await page.keyboard.press("Backspace"); // nothing left: everything back, where it is
  expect(await panel()).toBe(null);
  expect(await tree()).toEqual(["sitecore", "Content", "Layout", "Media Library"]);
  expect(await at()).toBe("Media Library");
  await page.keyboard.type("o"); // wraps; the hidden "Cobalt" never matches
  expect(await at()).toBe("sitecore");
  expect(await panel()).toContain("1 of 3");
  expect(await tree()).toEqual(["sitecore", "Content", "Layout"]);
  await page.keyboard.press("Tab");
  expect(await at()).toBe("Content");
  await page.keyboard.press("Shift+Tab");
  expect(await at()).toBe("sitecore");
  await page.keyboard.press("ArrowDown"); // the arrows move as Tab does
  expect(await at()).toBe("Content");
  await page.keyboard.press("ArrowUp");
  expect(await at()).toBe("sitecore");
  expect(await panel()).toContain("1 of 3");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  expect(await at()).toBe("Layout");
  await page.keyboard.type("u");
  expect(await at()).toBe("Layout");
  expect(await tree()).toEqual(["sitecore (path)", "Layout"]);
  await page.keyboard.type("x");
  expect(await panel()).toBe("ouxNo match");
  expect(await tree()).toEqual(["sitecore (path)", "Layout (path)"]); // the item with focus stays, faded
  await page.keyboard.press("Delete");
  expect(await panel()).toContain("ou1 of 1");
  expect(await page.evaluate(() => window.deleted)).toBeUndefined();
  await page.keyboard.press("Escape");
  expect(await panel()).toBe(null);
  expect(await tree()).toEqual(["sitecore", "Content", "Layout", "Media Library"]);
  await page.keyboard.press("Control+l"); // a shortcut is not a letter
  expect(await panel()).toBe(null);
  await page.keyboard.press("Delete"); // no search: Sitecore's Delete
  expect(await page.evaluate(() => window.deleted)).toBe(true);
});

test("tree-keys: Enter on a tree match puts everything back and opens it in the middle of the tree", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=keyboard&aids=tree-keys`);
  await ready(page);
  await expect.poll(() => page.evaluate(() => !!document.querySelector("sct-tree-find"))).toBe(true);
  await page.evaluate(() => document.getElementById("Tree_Node_4").addEventListener("click", () => (window.opened = "Media Library")));
  await page.focus("#Tree_Node_1");
  await page.keyboard.type("med");
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => window.opened)).toBe("Media Library"); // the link's own Enter
  expect(await page.evaluate(() => document.querySelectorAll("[data-sct-find-hide], [data-sct-find-path]").length)).toBe(0);
});

test("tree-keys: a click on a tree match opens that item, the tree back around it", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=keyboard&aids=tree-keys`);
  await ready(page);
  await expect.poll(() => page.evaluate(() => !!document.querySelector("sct-tree-find"))).toBe(true);
  await page.evaluate(() => document.getElementById("ContentTreeInnerPanel").addEventListener("click", (e) => (window.clicked = e.target.closest("a")?.textContent.trim())));
  await page.focus("#Tree_Node_1");
  await page.keyboard.type("l"); // Content hides, so Layout sits where Content was
  await page.click("text=Layout");
  // the click lands on Layout, not on Content coming back under the pointer
  expect(await page.evaluate(() => window.clicked)).toBe("Layout");
  await expect.poll(() => page.evaluate(() => document.querySelector("sct-tree-find").hidden)).toBe(true);
  expect(await page.evaluate(() => document.querySelectorAll("[data-sct-find-hide]").length)).toBe(0);
});

test("tree-keys: the match comes into view, even one that already had focus", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord`);
  await ready(page);
  await change(page, "accessibility", { site: { accessibility: { needs: ["keyboard"], aids: { "tree-keys": true } } } });
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.sctNeeds)).toBe("keyboard");
  // a tree too short for its items, scrolled away from the focused one
  const inView = () => page.evaluate(() => {
    const tree = document.getElementById("ContentTreeInnerPanel");
    const a = document.activeElement.getBoundingClientRect(), t = tree.getBoundingClientRect();
    return a.top >= t.top - 1 && a.bottom <= t.bottom + 1;
  });
  await page.evaluate(() => Object.assign(document.getElementById("ContentTreeInnerPanel").style, { height: "24px", overflow: "auto" }));
  await page.focus("#Tree_Node_1");
  await page.evaluate(() => (document.getElementById("ContentTreeInnerPanel").scrollTop = 1000));
  expect(await inView()).toBe(false);
  await page.keyboard.type("s"); // "sitecore" matches: focus stays, and the tree scrolls back to it
  expect(await page.evaluate(() => document.activeElement.id)).toBe("Tree_Node_1");
  expect(await inView()).toBe(true);
});

test("tree-keys: after a click on the tree's empty space, typing searches the tree", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=keyboard&aids=tree-keys`);
  await ready(page);
  await expect.poll(() => page.evaluate(() => !!document.querySelector("sct-tree-find"))).toBe(true);
  const box = await page.locator("#ContentTreeInnerPanel").boundingBox();
  await page.mouse.click(box.x + box.width - 4, box.y + box.height - 4);
  await page.keyboard.type("lay");
  expect(await page.evaluate(() => document.activeElement.textContent.trim())).toBe("Layout");
  expect(await page.evaluate(() => document.querySelector("sct-tree-find").textContent)).toBe("lay1 of 2 · Tab for the next · Enter to go there");
  await page.keyboard.press("Tab"); // the letters in order, not together: Media LibrArY
  expect(await page.evaluate(() => document.activeElement.textContent.trim())).toBe("Media Library");
});

test("tree-keys: after a click in the editor, typing narrows it to the matching fields; Enter goes into one", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=keyboard&aids=tree-keys`);
  await ready(page);
  await expect.poll(() => page.evaluate(() => !!document.querySelector("sct-tree-find"))).toBe(true);
  // a second field, and a closed section with two more, which opens on a click as Sitecore's does
  await page.evaluate(() => {
    const field = (id, name) => `<table class="scEditorFieldMarker" id="${id}"><tr><td class="scEditorFieldMarkerBarCell"></td><td class="scEditorFieldMarkerInputCell"><div class="scEditorFieldLabel">${name}<a href="#">[Go to field]</a></div><input id="${id}_input" class="scContentControl" type="text"></td></tr></table>`;
    document.querySelector(".scEditorFieldMarker").insertAdjacentHTML("afterend", field("Other", "Text - The page's body:"));
    document.getElementById("EditorPanel1").insertAdjacentHTML("beforeend", `<div id="Section_Closed" class="scEditorSectionCaptionCollapsed" onclick="this.className='scEditorSectionCaptionExpanded'; this.nextElementSibling.style.display=''">Closed</div><table id="Section_Closed_controls" class="scEditorSectionPanel" style="display:none"><tr><td>${field("Texture", "Texture")}${field("Width", "Width")}</td></tr></table>`);
  });
  const panel = () => page.evaluate(() => { const p = document.querySelector("sct-tree-find"); return p.hidden ? null : p.textContent; });
  const onScreen = () => page.evaluate(() => [...document.querySelectorAll(".scEditorFieldMarker, .scEditorSectionCaptionExpanded, .scEditorSectionCaptionCollapsed")].filter((e) => e.getClientRects().length).map((e) => (e.querySelector(".scEditorFieldLabel")?.firstChild || e).textContent.trim()));
  await page.click(".scEditorHeaderTitleHelp"); // nothing there takes focus
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  expect(await onScreen()).toEqual(["Data", "Title - Please enter title of the item here:", "Text - The page's body:", "Closed"]);
  await page.keyboard.type("tex");
  expect(await panel()).toBe("texText · 1 of 2 · Tab for the next · Enter to go there");
  // Data keeps only Text; the closed section opens, with only Texture
  expect(await onScreen()).toEqual(["Data", "Text - The page's body:", "Closed", "Texture"]);
  expect(await page.evaluate(() => [...document.querySelectorAll("[data-sct-find-at]")].map((e) => e.id))).toEqual(["Other"]);
  await page.keyboard.type("tu"); // "Go to field" is the add-on's link, not the label: "textu" is Texture alone
  expect(await panel()).toBe("textuTexture · 1 of 1 · Tab for the next · Enter to go there");
  expect(await onScreen()).toEqual(["Closed", "Texture"]); // a section with no match hides
  await page.keyboard.press("Enter");
  expect(await panel()).toBe(null);
  // everything back, the section opened as Sitecore opens it, the cursor in the field
  await expect.poll(() => page.evaluate(() => document.activeElement.id)).toBe("Texture_input");
  expect(await page.evaluate(() => document.getElementById("Section_Closed").className)).toBe("scEditorSectionCaptionExpanded");
  expect(await page.evaluate(() => document.querySelectorAll("[data-sct-find-hide], [data-sct-find-open], [data-sct-find-at]").length)).toBe(0);
  expect(await onScreen()).toContain("Width");
  await page.keyboard.type("xy"); // in a field, typing types
  expect(await page.inputValue("#Texture_input")).toBe("xy");
  expect(await panel()).toBe(null);
});

// Sitecore's dialogs the search asks: Change Template names an item's template, the Template Builder and the
// Inheritance tab the template's field types
async function dialogs(page, pages) {
  await page.route("**/sitecore/shell/default.aspx?xmlcontrol=*", (route) => {
    const q = new globalThis.URL(route.request().url()).searchParams;
    const body = pages[`${q.get("xmlcontrol")} ${q.get("id")}`];
    return body ? route.fulfill({ contentType: "text/html", body }) : route.fulfill({ status: 404, body: "" });
  });
}
const changeTemplate = (path, id) => `<html><body><span id="OldTemplateName">${path} - ${id}</span></body></html>`;

test("tree-keys: the tree also matches each item's template name", async ({ page }) => {
  await dialogs(page, {
    "ChangeTemplate 1": changeTemplate("System/Root", "{00000000-0000-0000-0000-000000000001}"),
    "ChangeTemplate 2": changeTemplate("System/Main section", "{00000000-0000-0000-0000-000000000002}"),
    "ChangeTemplate 3": changeTemplate("System/Main section", "{00000000-0000-0000-0000-000000000002}"),
    "ChangeTemplate 4": changeTemplate("System/Media/Media folder", "{00000000-0000-0000-0000-000000000004}"),
  });
  await page.goto(`${CE}?theme=fjord&needs=keyboard&aids=tree-keys`);
  await ready(page);
  await expect.poll(() => page.evaluate(() => !!document.querySelector("sct-tree-find"))).toBe(true);
  const panel = () => page.evaluate(() => { const p = document.querySelector("sct-tree-find"); return p.hidden ? null : p.textContent; });
  await page.focus("#Tree_Node_1");
  await page.keyboard.type("folder"); // no item's name has it: Media Library's template does, once its answer lands
  await expect.poll(panel).toBe("folderMedia folder · 1 of 1 · Tab for the next · Enter to go there");
  expect(await page.evaluate(() => document.activeElement.textContent.trim())).toBe("Media Library");
  await page.keyboard.press("Escape");
  await page.keyboard.type("main"); // Content and Layout, by template
  await expect.poll(panel).toContain("1 of 2");
});

test("tree-keys: the editor also matches each field's type, by the field's ID or else its name", async ({ page }) => {
  const F = (n) => `{00000000-0000-0000-0000-00000000000${n}}`;
  await dialogs(page, {
    [`ChangeTemplate ${F(9)}`]: changeTemplate("Sample/Sample Item", F(8)),
    // its own fields: Title, a Single-Line Text
    [`TemplateBuilder ${F(8)}`]: `<html><body><input id="R1_field_name" value="Title"><input id="R1_field_id" type="hidden" value="${F(1)}"><select id="R1_field_type"><option value="Rich Text">Rich Text</option><option value="Single-Line Text" selected>Single-Line Text</option></select></body></html>`,
    // a base's: __Body, a Rich Text
    [`TemplateInheritance ${F(8)}`]: `<html><body><div id="TemplateList"><a class="scTemplate">Base</a><div class="scFields"><a href="#" class="scField" onclick='javascript:scForm.invoke("Load(\\"${F(2)}\\")"); return false;'>__Body - Rich Text</a></div></div></body></html>`,
  });
  await page.goto(`${CE}?theme=fjord&needs=keyboard&aids=tree-keys`);
  await ready(page);
  await expect.poll(() => page.evaluate(() => !!document.querySelector("sct-tree-find"))).toBe(true);
  await page.evaluate((F) => {
    document.body.insertAdjacentHTML("beforeend", `<input type="hidden" id="__CurrentItem" value="sitecore://master/${F[9]}?lang=en&ver=1">`);
    // Title's control names its field; Body's (a date or a tree list, say) does not, and goes by its name
    document.getElementById("FIELD1").setAttribute("onfocus", `javascript:return scContent.activate(this,event,'sitecore://master/${F[9]}?lang=en&ver=1&fld=${F[1]}&ctl=FIELD1')`);
    document.querySelector(".scEditorFieldMarker").insertAdjacentHTML("afterend", `<table class="scEditorFieldMarker" id="Body"><tr><td class="scEditorFieldMarkerInputCell"><div class="scEditorFieldLabel">Body<span class="scEditorFieldLabelAdministrator"> [shared]</span>:</div><input class="scContentControl" type="text"></td></tr></table>`);
  }, Object.fromEntries([1, 2, 8, 9].map((n) => [n, F(n)])));
  const panel = () => page.evaluate(() => { const p = document.querySelector("sct-tree-find"); return p.hidden ? null : p.textContent; });
  await page.click(".scEditorHeaderTitleHelp");
  await page.keyboard.type("rich");
  await expect.poll(panel).toBe("richBody · Rich Text · 1 of 1 · Tab for the next · Enter to go there");
  await page.keyboard.press("Escape");
  await page.keyboard.type("single");
  await expect.poll(panel).toBe("singleTitle · Single-Line Text · 1 of 1 · Tab for the next · Enter to go there");
});

test("tree-keys: Escape puts the editor back, closed sections closed", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=keyboard&aids=tree-keys`);
  await ready(page);
  await expect.poll(() => page.evaluate(() => !!document.querySelector("sct-tree-find"))).toBe(true);
  await page.evaluate(() => document.getElementById("EditorPanel1").insertAdjacentHTML("beforeend", '<div id="Section_Closed" class="scEditorSectionCaptionCollapsed">Closed</div><table class="scEditorSectionPanel" style="display:none"><tr><td><table class="scEditorFieldMarker" id="Texture"><tr><td><div class="scEditorFieldLabel">Texture</div><input type="text"></td></tr></table></td></tr></table>'));
  await page.click(".scEditorHeaderTitleHelp");
  await page.keyboard.type("tex");
  expect(await page.evaluate(() => document.getElementById("Texture").getClientRects().length > 0)).toBe(true);
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => document.getElementById("Texture").getClientRects().length)).toBe(0);
  expect(await page.evaluate(() => document.getElementById("Section_Closed").className)).toBe("scEditorSectionCaptionCollapsed");
});

// a second field in Data, and a closed section with two more, which opens on a click as Sitecore's does
const moreFields = (page) => page.evaluate(() => {
  const field = (id, name) => `<table class="scEditorFieldMarker" id="${id}"><tr><td class="scEditorFieldMarkerInputCell"><div class="scEditorFieldLabel">${name}</div><input id="${id}_input" class="scContentControl" type="text"></td></tr></table>`;
  document.querySelector(".scEditorFieldMarker").insertAdjacentHTML("afterend", field("Other", "Text - The page's body:"));
  document.getElementById("EditorPanel1").insertAdjacentHTML("beforeend", `<div id="Section_Closed" class="scEditorSectionCaptionCollapsed" onclick="this.className='scEditorSectionCaptionExpanded'; this.nextElementSibling.style.display=''">Closed</div><table id="Section_Closed_controls" class="scEditorSectionPanel" style="display:none"><tr><td style="padding:20px">${field("Texture", "Texture")}${field("Width", "Width")}</td></tr></table>`);
});
const fieldsOnScreen = (page) => page.evaluate(() => [...document.querySelectorAll(".scEditorFieldMarker, .scEditorSectionCaptionExpanded, .scEditorSectionCaptionCollapsed")].filter((e) => e.getClientRects().length).map((e) => (e.querySelector(".scEditorFieldLabel")?.firstChild || e).textContent.trim()));
const findMarks = (page) => page.evaluate(() => document.querySelectorAll("[data-sct-find-hide], [data-sct-find-open], [data-sct-find-at], [data-sct-find-path]").length);
// the editor's tab bar, as Sitecore draws it with every item
const TAB_BAR = '<div class="scEditorTabControlsHolder"><div class="scEditorTabControls"><span><a id="ContentEditorNavigator" href="#" class="scEditorHeaderNavigator scEditorHeaderButton scButton">Go</a></span></div></div>';

test("tree-keys: a click on a field found, or beside it, picks it as Enter does: its section open, everything back", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=keyboard&aids=tree-keys`);
  await ready(page);
  await expect.poll(() => page.evaluate(() => !!document.querySelector("sct-tree-find"))).toBe(true);
  await moreFields(page);
  await page.click(".scEditorHeaderTitleHelp");
  await page.keyboard.type("textu");
  expect(await fieldsOnScreen(page)).toEqual(["Closed", "Texture"]);
  await page.click("#Texture_input"); // in the closed section the search shows
  await expect.poll(() => page.evaluate(() => document.getElementById("Section_Closed").className)).toBe("scEditorSectionCaptionExpanded");
  expect(await findMarks(page)).toBe(0);
  expect(await page.evaluate(() => document.querySelector("sct-tree-find").hidden)).toBe(true);
  expect(await fieldsOnScreen(page)).toEqual(["Data", "Title - Please enter title of the item here:", "Text - The page's body:", "Closed", "Texture", "Width"]);
  await page.waitForTimeout(250); // the click's own focus stays
  expect(await page.evaluate(() => document.activeElement.id)).toBe("Texture_input");
  // beside the field: the one the search shows, and the cursor goes into it
  await page.click(".scEditorHeaderTitleHelp");
  await page.keyboard.type("wid");
  const box = await page.locator("#Section_Closed_controls").boundingBox();
  await page.mouse.click(box.x + 6, box.y + 6);
  await expect.poll(() => page.evaluate(() => document.activeElement.id)).toBe("Width_input");
  expect(await findMarks(page)).toBe(0);
});

test("tree-keys: the magnifier in the tab bar opens a box whose phrase keeps the fields narrowed", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=keyboard&aids=tree-keys`);
  await ready(page);
  await expect.poll(() => page.evaluate(() => !!document.querySelector("sct-tree-find"))).toBe(true);
  await moreFields(page);
  await page.evaluate((bar) => document.getElementById("EditorTabs").insertAdjacentHTML("beforeend", bar), TAB_BAR);
  const box = page.locator('sct-find[data-sct-find="fields"]');
  await expect(box).toHaveCount(1);
  await expect(box.locator("input")).toBeHidden();
  // before the bar's buttons, Back, forward, expand and collapse's four among them, once
  expect(await box.evaluate((el) => el === el.parentElement.firstElementChild)).toBe(true);
  expect(await page.evaluate(() => document.querySelectorAll(".scEditorTabControls a[data-sct-sections]").length)).toBe(4);
  await box.locator("button").first().click();
  await expect(box.locator("input")).toBeFocused();
  await page.keyboard.type("tex");
  expect(await fieldsOnScreen(page)).toEqual(["Data", "Text - The page's body:", "Closed", "Texture"]);
  // the first match is the one shown; Down and Up move it, round from the end, and focus stays in the box
  const shown = () => page.evaluate(() => [...document.querySelectorAll("[data-sct-find-at]")].map((e) => e.id).join());
  expect(await box.locator("span").textContent()).toBe("Text · 1 of 2");
  expect(await shown()).toBe("Other");
  await page.keyboard.press("ArrowDown");
  expect(await box.locator("span").textContent()).toBe("Texture · 2 of 2");
  expect(await shown()).toBe("Texture");
  await page.keyboard.press("ArrowDown");
  expect(await shown()).toBe("Other");
  await page.keyboard.press("ArrowUp");
  expect(await shown()).toBe("Texture");
  await expect(box.locator("input")).toBeFocused();
  // Enter picks it: its section open, the cursor in it, in the middle of the view; the phrase stays
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => document.activeElement.id)).toBe("Texture_input");
  expect(await page.evaluate(() => document.getElementById("Section_Closed").className)).toBe("scEditorSectionCaptionExpanded");
  expect(await shown()).toBe("");
  expect(await box.locator("input").inputValue()).toBe("tex");
  expect(await fieldsOnScreen(page)).toEqual(["Data", "Text - The page's body:", "Closed", "Texture"]);
  // a click in a field, and typing there, leave the fields narrowed
  await page.click("#Texture_input");
  await page.keyboard.type("xy");
  expect(await page.inputValue("#Texture_input")).toBe("xy");
  expect(await fieldsOnScreen(page)).toEqual(["Data", "Text - The page's body:", "Closed", "Texture"]);
  // another item: the tab bar drawn again, a new field; the box is back with its phrase, the new field narrowed
  await page.evaluate((bar) => {
    document.querySelector(".scEditorTabControlsHolder").remove();
    document.getElementById("EditorTabs").insertAdjacentHTML("beforeend", bar);
    document.getElementById("Other").insertAdjacentHTML("afterend", '<table class="scEditorFieldMarker" id="Textile"><tr><td><div class="scEditorFieldLabel">Textile</div><input type="text"></td></tr></table><table class="scEditorFieldMarker" id="Height"><tr><td><div class="scEditorFieldLabel">Height</div><input type="text"></td></tr></table>');
  }, TAB_BAR);
  await expect(box).toHaveCount(1);
  await expect.poll(() => fieldsOnScreen(page)).toEqual(["Data", "Text - The page's body:", "Textile", "Closed", "Texture"]);
  expect(await box.locator("input").inputValue()).toBe("tex");
  expect(await box.locator("span").textContent()).toBe("3 of 3");
  // a letter typed beside the fields joins the phrase
  await page.click(".scEditorHeaderTitleHelp");
  await page.keyboard.type("u");
  await expect(box.locator("input")).toBeFocused();
  expect(await box.locator("input").inputValue()).toBe("texu");
  expect(await fieldsOnScreen(page)).toEqual(["Closed", "Texture"]);
  expect(await page.evaluate(() => document.querySelector("sct-tree-find").hidden)).toBe(true);
  // X: the phrase gone, everything back, the field worked in picked: its section open, the cursor in it
  await box.locator("button").last().click();
  await expect.poll(() => page.evaluate(() => document.activeElement.id)).toBe("Texture_input");
  expect(await page.evaluate(() => document.getElementById("Section_Closed").className)).toBe("scEditorSectionCaptionExpanded");
  expect(await findMarks(page)).toBe(0);
  await expect(box.locator("input")).toBeHidden();
  expect(await fieldsOnScreen(page)).toContain("Height");
});

test("tree-keys: the magnifier over the tree opens a box whose phrase keeps the tree narrowed", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=keyboard&aids=tree-keys`);
  await ready(page);
  const box = page.locator('sct-find[data-sct-find="tree"]');
  await expect(box).toHaveCount(1);
  const tree = () => page.evaluate(() => {
    const items = [...document.querySelectorAll('.scContentTree a[id^="Tree_Node_"]')].filter((a) => a.getClientRects().length);
    return items.map((a) => a.textContent.trim() + (a.hasAttribute("data-sct-find-path") ? " (path)" : ""));
  });
  const at = () => page.evaluate(() => document.activeElement.textContent.trim());
  await box.locator("button").first().click();
  await expect(box.locator("input")).toBeFocused();
  await page.keyboard.type("lay"); // LAYout, and media LibrArY
  expect(await tree()).toEqual(["sitecore (path)", "Layout", "Media Library"]);
  expect(await box.locator("span").textContent()).toBe("Layout · 1 of 2");
  await page.click(".scContentTree >> text=Layout"); // a click on an item leaves the tree narrowed
  expect(await tree()).toEqual(["sitecore (path)", "Layout", "Media Library"]);
  // an item opened: its children are narrowed as they arrive
  await page.evaluate(() => document.getElementById("Tree_Node_4").parentElement.insertAdjacentHTML("beforeend", '<div><div class="scContentTreeNode"><a id="Tree_Node_6" href="#" class="scContentTreeNodeNormal"><span>Images</span></a></div><div class="scContentTreeNode"><a id="Tree_Node_7" href="#" class="scContentTreeNodeNormal"><span>Playlists</span></a></div></div>'));
  await expect.poll(tree).toEqual(["sitecore (path)", "Layout", "Media Library", "Playlists"]);
  // Down and Up in the box move the match shown, round from the end, and focus stays in the box
  const shown = () => page.evaluate(() => [...document.querySelectorAll("[data-sct-find-at]")].map((e) => e.textContent.trim()).join());
  await page.evaluate(() => {
    window.opened = [];
    document.querySelector(".scContentTree").addEventListener("click", (e) => { e.preventDefault(); window.opened.push(e.target.closest("a")?.textContent.trim()); });
  });
  await box.locator("input").focus();
  expect(await shown()).toBe("Layout");
  await page.keyboard.press("ArrowDown");
  expect(await shown()).toBe("Media Library");
  expect(await box.locator("span").textContent()).toBe("Media Library · 2 of 3");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  expect(await shown()).toBe("Layout");
  await page.keyboard.press("ArrowUp");
  expect(await shown()).toBe("Playlists");
  await expect(box.locator("input")).toBeFocused();
  // Enter opens it, as a click does, and focus goes to it; the tree stays narrowed
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => window.opened)).toEqual(["Playlists"]);
  expect(await at()).toBe("Playlists");
  expect(await shown()).toBe("");
  expect(await tree()).toEqual(["sitecore (path)", "Layout", "Media Library", "Playlists"]);
  // on an item, Down and Up go from match to match, past the faded path
  await page.keyboard.press("ArrowUp");
  expect(await at()).toBe("Media Library");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  expect(await at()).toBe("Playlists");
  await page.keyboard.press("ArrowDown");
  expect(await at()).toBe("Layout");
  // Backspace to nothing: everything back, the box still open
  await box.locator("input").focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("Backspace");
  expect(await tree()).toEqual(["sitecore", "Content", "Layout", "Media Library", "Images", "Playlists"]);
  await expect(box.locator("input")).toBeVisible();
  await page.keyboard.type("ima");
  expect(await tree()).toEqual(["sitecore (path)", "Media Library (path)", "Images"]);
  await page.keyboard.press("Escape"); // the phrase gone, the tree back around the open item
  expect(await tree()).toEqual(["sitecore", "Content", "Layout", "Media Library", "Images", "Playlists"]);
  await expect(box.locator("input")).toBeHidden();
  expect(await at()).toBe("Content");
  expect(await findMarks(page)).toBe(0);
});

test("menus: focus moves into a menu that opens, and back to its opener when it closes", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord`);
  await ready(page);
  await change(page, "accessibility", { site: { accessibility: { needs: ["keyboard"] } } });
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.sctNeeds)).toBe("keyboard");
  const at = () => page.evaluate(() => document.activeElement.id || document.activeElement.tagName);
  await page.focus("#OpenMenu");
  await page.keyboard.press("Enter");
  await expect.poll(at).toBe("MenuInsert");
  await page.keyboard.press("ArrowDown"); // past the hidden submenu Sitecore's handler stalls on
  expect(await at()).toBe("MenuDelete");
  await page.keyboard.press("ArrowUp");
  expect(await at()).toBe("MenuInsert");
  await page.keyboard.press("Escape");
  await expect.poll(() => page.evaluate(() => !!document.querySelector(".scPopup"))).toBe(false);
  await expect.poll(at).toBe("OpenMenu");
});

test("dialogs: named from their frame, and focus comes back to the opener when one closes", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=keyboard`);
  await ready(page);
  await page.focus("#OpenMenu"); // the opener, in the page under the dialog
  await page.evaluate(() => {
    const f = document.createElement("iframe");
    f.id = "jqueryModalDialogsFrame";
    f.src = "/sitecore/shell/aidhost/Controls/JqueryModalDialogs.html?theme=fjord&needs=keyboard";
    document.body.append(f);
  });
  const host = () => page.frames().find((f) => f.url().includes("/aidhost/"));
  await expect.poll(() => host()?.evaluate(() => document.getElementById("ui-id-1").getAttribute("aria-label")).catch(() => null)).toBe("Copy to");
  await host().focus("#DialogOk"); // focus moves into the dialog
  await host().evaluate(() => document.querySelector(".ui-dialog").remove()); // and the dialog closes
  await expect.poll(() => page.evaluate(() => document.activeElement.id)).toBe("OpenMenu");
});

test("regions: skip links first, and F6 moves between the page's parts", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=keyboard`);
  await ready(page);
  await expect.poll(() => page.evaluate(() => document.querySelectorAll("sct-skip button").length)).toBe(3);
  const at = () => page.evaluate(() => { const a = document.activeElement; return a.textContent.trim().slice(0, 40) || a.id || a.className; });
  const shown = () => page.evaluate(() => document.activeElement.getBoundingClientRect().width > 20);
  await page.keyboard.press("Tab");
  expect(await at()).toBe("Skip to the content editor ribbon");
  expect(await shown()).toBe(true); // hidden until focused
  await page.keyboard.press("Tab");
  expect(await at()).toBe("Skip to Content tree");
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => document.activeElement.getAttribute("role"))).toBe("tree");
  await page.keyboard.press("F6");
  expect(await page.evaluate(() => document.activeElement.id)).toBe("BContent"); // the editor's selected tab
  await page.keyboard.press("F6"); // round to the top bar
  expect(await page.evaluate(() => document.activeElement.className)).toBe("sc-global-logo");
  await page.keyboard.press("Shift+F6");
  expect(await page.evaluate(() => document.activeElement.id)).toBe("BContent");
  await page.keyboard.press("Shift+F6");
  await page.keyboard.press("Shift+F6");
  expect(await page.evaluate(() => document.activeElement.id)).toBe("RibbonX_Nav_Home"); // the ribbon, at its selected tab
});

test("targets: a near miss on a small icon reaches it, and no box changes", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord`);
  await ready(page);
  const boxes = () => page.evaluate(() => [...document.querySelectorAll(".scContentTree *, #Section_Data *, .scComboboxDropDown, #CopyId")].map((e) => {
    const r = e.getBoundingClientRect();
    return `${r.left},${r.top},${r.width},${r.height}`;
  }).join(" "));
  await page.evaluate(() => {
    document.querySelectorAll("img").forEach((i) => { i.style.width = "16px"; i.style.height = "16px"; });
    window.glyph = 0;
    document.getElementById("Tree_Glyph_1").addEventListener("click", () => window.glyph++);
  });
  const glyph = await page.locator("#Tree_Glyph_1").boundingBox();
  const before = await boxes();
  await page.mouse.click(glyph.x - 3, glyph.y + 8); // 3px left of the expander: the tree row's own background
  expect(await page.evaluate(() => window.glyph)).toBe(0);
  await change(page, "accessibility", { site: { accessibility: { needs: ["keyboard"] } } });
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.sctNeeds)).toBe("keyboard");
  expect(await boxes()).toBe(before); // a theme's margins and padding stay as they were
  await page.mouse.click(glyph.x - 3, glyph.y + 8);
  expect(await page.evaluate(() => window.glyph)).toBe(1);
  // a control of its own beside an icon keeps its click
  await page.evaluate(() => (window.clicks = 0));
  const copy = await page.locator("#CopyId").boundingBox();
  await page.mouse.click(copy.x + 2, copy.y + copy.height / 2);
  expect(await page.evaluate(() => window.clicks)).toBe(1);
});

test("announcer: says the item, its warnings and validation, and that it saved, once each", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=screen-reader`);
  await ready(page);
  const said = () => page.evaluate(() => document.querySelector("sct-announce")?.textContent);
  await expect.poll(() => page.evaluate(() => document.querySelectorAll("sct-announce[role=status][aria-live=polite]").length)).toBe(1);
  expect(await said()).toBe(""); // nothing on load
  // another item opens: Sitecore replaces the header
  await page.evaluate(() => (document.querySelector(".scEditorHeaderTitlePanel").innerHTML = '<a role="button" href="#" class="scEditorHeaderTitle">About</a>'));
  await expect.poll(said).toBe("About, English, version 1");
  await page.evaluate(() => (document.querySelector(".scEditorHeaderTitlePanel").innerHTML = '<a role="button" href="#" class="scEditorHeaderTitle">About</a>'));
  await page.waitForTimeout(150);
  expect(await said()).toBe("About, English, version 1"); // the same item again says nothing new
  // a warning, then validation
  await page.evaluate(() => document.getElementById("EditorPanel1").insertAdjacentHTML("afterbegin", '<div class="scEditorWarning"><div class="scEditorWarningTitle">The item is locked.</div><div class="scEditorWarningText">Ada has locked it.</div></div>'));
  await expect.poll(said).toBe("The item is locked. Ada has locked it.");
  await page.evaluate(() => (document.querySelector(".scValidationResult").innerHTML = '<img class="scValidationResultIcon" alt="The field Title must have a value.">'));
  await expect.poll(said).toBe("The field Title must have a value.");
  // Ctrl+S, then Sitecore renders the validator panel again
  await page.focus("#FIELD1");
  await page.keyboard.press("Control+s");
  await page.evaluate(() => (document.getElementById("ValidatorPanel1").outerHTML = '<div id="ValidatorPanel1" class="scValidatorPanel"><div class="scValidationResult"><img class="scValidationResultIcon" alt="Validation completed: No errors or warnings."></div></div>'));
  await expect.poll(said).toBe("Saved About");
  // a frame whose top has no region: nothing, no error
  expect(await page.evaluate(() => { const d = document.implementation.createHTMLDocument(""); SCT.announce(d, "x"); return "ok"; })).toBe("ok");
});

test("fields: described by their label, invalid while Sitecore marks them red", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=screen-reader`);
  await ready(page);
  const field = () => page.evaluate(() => {
    const input = document.getElementById("FIELD1");
    const ids = (input.getAttribute("aria-describedby") || "").split(" ").filter(Boolean);
    return { invalid: input.getAttribute("aria-invalid"), described: ids.map((id) => { const el = document.getElementById(id); return el.getAttribute("aria-label") || el.textContent.trim(); }) };
  });
  await expect.poll(field).toEqual({ invalid: null, described: ["Up to 80 characters.", "Title - Please enter title of the item here:"] });
  // Sitecore's updateFieldMarkers: the marker's class and title, after its validator panel is rendered again
  const mark = (cls, title) => page.evaluate(([c, t]) => {
    const m = document.getElementById("FieldMarkerFIELD1");
    m.className = c;
    m.title = t;
    const p = document.getElementById("ValidatorPanel1");
    p.replaceWith(p.cloneNode(true));
  }, [cls, title]);
  await mark("scEditorFieldMarkerBarCellRed", "Title must have a value.");
  await expect.poll(field).toEqual({ invalid: "true", described: ["Up to 80 characters.", "Title - Please enter title of the item here:", "Title must have a value."] });
  await mark("scEditorFieldMarkerBarCellYellow", "Title is long.");
  await expect.poll(field).toEqual({ invalid: null, described: ["Up to 80 characters.", "Title - Please enter title of the item here:", "Title is long."] });
  await mark("scEditorFieldMarkerBarCell", "");
  await expect.poll(field).toEqual({ invalid: null, described: ["Up to 80 characters.", "Title - Please enter title of the item here:"] });
});

test("where-am-i: the item's path, language and version on one line", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=low-vision&aids=where-am-i`);
  await ready(page);
  const where = () => page.evaluate(() => document.querySelector(".scEditorHeaderTitlePanel sct-where")?.textContent);
  await expect.poll(where).toBe("/sitecore/content/Home · English · version 1"); // Quick Info's path: names, not display names
  // Sitecore renders the header again for another item
  await page.evaluate(() => (document.querySelector(".scEditorHeaderTitlePanel").innerHTML = '<a role="button" href="#" class="scEditorHeaderTitle">Home</a>'));
  await expect.poll(where).toBe("/sitecore/content/Home · English · version 1");
  // without Quick Info, the tree's path
  await page.evaluate(() => document.querySelector(".scEditorQuickInfo").remove());
  await expect.poll(where).toBe("/sitecore/Content · English · version 1");
  // no active node (search results): the item's name
  await page.evaluate(() => document.querySelector(".scContentTreeNodeActive").classList.replace("scContentTreeNodeActive", "scContentTreeNodeNormal"));
  await page.evaluate(() => document.querySelector(".scEditorHeaderTitlePanel").append(document.createElement("i")));
  await expect.poll(where).toBe("Home · English · version 1");
  expect(await page.evaluate(() => getComputedStyle(document.querySelector("sct-where")).whiteSpace)).toBe("nowrap");
});

test("not-just-colour: a red or yellow field says Error or Warning in words", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=colour-vision`);
  await ready(page);
  const before = () => page.evaluate(() => getComputedStyle(document.querySelector(".scEditorFieldLabel"), "::before").content);
  const mark = (cls) => page.evaluate((c) => (document.getElementById("FieldMarkerFIELD1").className = c), cls);
  await expect.poll(() => page.evaluate(() => !!document.querySelector("style[data-sct-aids]"))).toBe(true);
  expect(await before()).toBe("none");
  await mark("scEditorFieldMarkerBarCellRed");
  expect(await before()).toBe('"Error: "');
  await mark("scEditorFieldMarkerBarCellYellow");
  expect(await before()).toBe('"Warning: "');
});

test("reduced-motion: animations and transitions end at once", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=motion`);
  await ready(page);
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.getElementById("Spinner")).animationIterationCount)).toBe("1");
  await expect.poll(() => page.evaluate(() => document.getElementById("Spinner").getAnimations().filter((a) => a.playState === "running").length)).toBe(0);
  expect(await page.evaluate(() => parseFloat(getComputedStyle(document.getElementById("Spinner")).transitionDuration))).toBeLessThan(0.001);
});

test("focus-mode: the field being edited stays bright, the rest fade", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=reading`);
  await ready(page);
  await expect.poll(() => page.evaluate(() => !!document.querySelector("style[data-sct-aids]"))).toBe(true);
  // a second field, to fade
  await page.evaluate(() => document.querySelector(".scEditorFieldMarker").insertAdjacentHTML("afterend", '<table class="scEditorFieldMarker" id="Other"><tr><td class="scEditorFieldMarkerBarCell"></td><td class="scEditorFieldMarkerInputCell"><div class="scEditorFieldLabel">Text</div><iframe id="FIELD2"></iframe></td></tr></table>'));
  // the field, the other field, a section caption, the ribbon, the search box, an item, the selected item
  const opacity = () => page.evaluate(() => [".scEditorFieldMarker", "#Other", "#Section_Data", "#RibbonPanel", "#SearchPanel", "#Tree_Node_1", ".scContentTreeNodeActive"].map((q) => getComputedStyle(document.querySelector(q)).opacity).join(" "));
  expect(await opacity()).toBe("1 1 1 1 1 1 1");
  await page.focus("#FIELD1");
  await expect.poll(opacity).toBe("1 0.35 0.35 0.35 0.35 0.35 1"); // the tree and the ribbon fade too, but not where you are
  await page.evaluate(() => document.getElementById("FIELD2").contentDocument.body.focus()); // a rich text field is a frame
  await page.evaluate(() => document.getElementById("FIELD2").focus());
  await expect.poll(opacity).toBe("0.35 1 0.35 0.35 0.35 0.35 1");
  await page.evaluate(() => document.activeElement.blur());
  await expect.poll(opacity).toBe("1 1 1 1 1 1 1");
  await page.focus("#TreeSearch"); // in the tree: nothing fades
  await page.waitForTimeout(100);
  expect(await opacity()).toBe("1 1 1 1 1 1 1");
  // no :has(:focus-within) over the page: an element added anywhere would restyle all of it
  expect(await page.evaluate(() => /:has\([^)]*:focus-within/.test(document.querySelector("style[data-sct-aids]").textContent))).toBe(false);
});

test("sticky-header: the item's header stays in view while the fields scroll, a shadow at its foot", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=reading&aids=sticky-header`);
  await ready(page);
  await page.evaluate(() => {
    const panel = document.querySelector(".scEditorPanel");
    panel.style.cssText = "height:200px;overflow:auto";
    panel.insertAdjacentHTML("beforeend", '<div style="height:1200px"></div>');
    panel.scrollTop = 500;
  });
  const top = () => page.evaluate(() => Math.round(document.querySelector(".scEditorHeader").getBoundingClientRect().top - document.querySelector(".scEditorPanel").getBoundingClientRect().top));
  await expect.poll(top).toBe(0);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector(".scEditorHeader")).boxShadow)).not.toBe("none");
  // a Treelist's selected list is position:absolute;z-index:5 in Sitecore's CSS: it passes under the header too
  expect(await page.evaluate(() => {
    const panel = document.querySelector(".scEditorPanel"), h = panel.querySelector(".scEditorHeader");
    panel.insertAdjacentHTML("beforeend", '<div style="position:relative;height:1px"><div id="sct-list" style="position:absolute;top:0;left:0;right:0;height:300px;z-index:5;background:red"></div></div>');
    const list = document.getElementById("sct-list"), r = h.getBoundingClientRect(), was = panel.scrollTop;
    panel.scrollTop += list.getBoundingClientRect().top - r.top; // the list's top behind the header's
    const hit = document.elementFromPoint(r.left + r.width / 2, r.bottom - 2);
    list.parentElement.remove();
    panel.scrollTop = was; // the scrolls below need room both ways
    return h.contains(hit);
  })).toBe(true);
  // edge to edge over the panel's padding, the title where the panel's padding put it; the padding the section titles
  // leave bare fades out sideways, and nothing fades once they run over it
  const span = () => page.evaluate(() => {
    const panel = document.querySelector(".scEditorPanel"), h = panel.querySelector(".scEditorHeader"), p = panel.getBoundingClientRect(), r = h.getBoundingClientRect();
    return { left: Math.round(r.left - p.left - panel.clientLeft), width: Math.round(r.width - panel.clientWidth), title: Math.round(h.querySelector(".scEditorHeaderTitle").getBoundingClientRect().left - p.left - panel.clientLeft) };
  });
  await page.evaluate(() => (document.querySelector(".scEditorPanel").style.padding = "0 14px 0 22px"));
  await page.evaluate(() => document.querySelector(".scEditorPanel").scrollBy(0, 10)); // the aid looks again on a scroll
  const fades = () => page.evaluate(() => { const h = document.querySelector(".scEditorHeader"), s = getComputedStyle(h); return [h.style.getPropertyValue("--sct-sticky-fl"), h.style.getPropertyValue("--sct-sticky-fr"), /to right/.test(s.maskImage), s.maskClip]; });
  await expect.poll(span).toEqual({ left: 0, width: 0, title: 22 });
  await expect.poll(fades).toEqual(["22px", "14px", true, "no-clip"]);
  await page.evaluate(() => (document.querySelector(".scEditorSectionCaptionExpanded").style.margin = "0 -14px 0 -22px"));
  await page.evaluate(() => document.querySelector(".scEditorPanel").scrollBy(0, 10));
  await expect.poll(fades).toEqual(["0px", "0px", true, "no-clip"]);
  await expect.poll(span).toEqual({ left: 0, width: 0, title: 22 });
  // a transition on the header (Reduced motion gives every element one) must not let each scroll add the padding again
  await page.evaluate(async () => {
    const panel = document.querySelector(".scEditorPanel");
    panel.querySelector(".scEditorHeader").style.transition = "padding 1s";
    for (let i = 0; i < 4; i++) { panel.scrollBy(0, 10); await new Promise((r) => setTimeout(r, 50)); }
  });
  await expect.poll(span).toEqual({ left: 0, width: 0, title: 22 });
  await change(page, "accessibility", { site: { accessibility: { aids: { "sticky-header": false } } } });
  await expect.poll(top).toBeLessThan(-400); // off: it scrolls away with the fields
});

test("sticky-header: a field scrolled to (an add-on's field search, focus) stops below the header, not under it", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=reading&aids=sticky-header`);
  await ready(page);
  const gap = () => page.evaluate(() => {
    const panel = document.querySelector(".scEditorPanel");
    if (!panel.querySelector("#sct-far")) {
      panel.style.height = "200px";
      panel.style.overflow = "auto";
      panel.insertAdjacentHTML("beforeend", '<div style="height:600px"></div><input id="sct-far"><div style="height:1200px"></div>');
    }
    const far = panel.querySelector("#sct-far");
    panel.scrollTop = 0;
    far.scrollIntoView({ block: "start" }); // as a field search jumps to a field
    return Math.round(far.getBoundingClientRect().top - panel.querySelector(".scEditorHeader").getBoundingClientRect().bottom);
  });
  await expect.poll(gap).toBeGreaterThanOrEqual(0);
  await change(page, "accessibility", { site: { accessibility: { aids: { "sticky-header": false } } } });
  await expect.poll(() => page.evaluate(() => document.querySelector(".scEditorPanel").style.getPropertyValue("--sct-sticky-h"))).toBe("");
});

test("sticky-header: the header's fill follows the panel from dark to light and back, so its title stays readable", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=reading`);
  await ready(page);
  // a theme that leaves the header clear over a glass panel, dark first (as before the light CSS lands)
  const paint = (bg, fg) => page.evaluate(([b, f]) => {
    let s = document.getElementById("look");
    if (!s) document.head.append((s = Object.assign(document.createElement("style"), { id: "look" })));
    s.textContent = `.scEditorPanel{background:${b}} .scEditorHeader{background:transparent} .scEditorHeaderTitle{color:${f}}`;
  }, [bg, fg]);
  await paint("rgba(20, 20, 24, 0.85)", "#f5f5f7");
  await page.evaluate(() => {
    const panel = document.querySelector(".scEditorPanel");
    panel.style.cssText = "height:200px;overflow:auto";
    panel.insertAdjacentHTML("beforeend", '<div style="height:1200px"></div>');
  });
  // the title against the header's fill over the panel (the fields under it are blurred into the panel's colour)
  const contrast = () => page.evaluate(() => {
    const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
    const px = (...cs) => {
      ctx.clearRect(0, 0, 1, 1);
      for (const c of ["#fff", ...cs]) (ctx.fillStyle = c), ctx.fillRect(0, 0, 1, 1);
      return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const lum = (rgb) => rgb.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    const css = (s) => getComputedStyle(document.querySelector(s));
    const bg = lum(px(css(".scEditorPanel").backgroundColor, css(".scEditorHeader").backgroundColor));
    const fg = lum(px(css(".scEditorHeaderTitle").color));
    return Math.round(((Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05)) * 10) / 10;
  });
  const scroll = (y) => page.evaluate((t) => (document.querySelector(".scEditorPanel").scrollTop = t), y);
  await scroll(300);
  await expect.poll(contrast).toBeGreaterThanOrEqual(4.5);
  // a theme switch with the item open and nothing scrolled: its CSS lands, then the host replies
  await paint("rgba(255, 255, 255, 0.84)", "#1d1d1f");
  await change(page, "theme", { theme: "native" });
  await expect.poll(contrast).toBeGreaterThanOrEqual(4.5);
  // the light CSS lands late (or the OS turns light) on the same header, and the fields scroll
  await paint("rgba(20, 20, 24, 0.85)", "#f5f5f7");
  await scroll(450);
  await expect.poll(contrast).toBeGreaterThanOrEqual(4.5);
  await paint("rgba(255, 255, 255, 0.84)", "#1d1d1f");
  await scroll(500);
  await expect.poll(contrast).toBeGreaterThanOrEqual(4.5);
  await paint("rgba(20, 20, 24, 0.85)", "#f5f5f7");
  await scroll(400);
  await expect.poll(contrast).toBeGreaterThanOrEqual(4.5);
});

test("content-tab: an item opens on Content, and a tab picked afterwards stays", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=reading&aids=content-tab`);
  await ready(page);
  const active = () => page.evaluate(() => document.querySelector("#EditorTabs > .scRibbonEditorTabActive")?.id);
  // a folder loads, on its Folder tab, as Sitecore renders it; clicking a tab makes it the active one
  await page.evaluate(() => {
    const pick = (e) => { for (const t of e.currentTarget.parentNode.children) t.className = t === e.currentTarget ? "scRibbonEditorTabActive" : "scRibbonEditorTabNormal"; };
    const tabs = document.getElementById("EditorTabs");
    tabs.innerHTML = '<a id="BT1_AB" class="scRibbonEditorTabActive">Folder</a><a id="BContentAB" class="scRibbonEditorTabNormal">Content</a><a id="BT2_CD" class="scRibbonEditorTabNormal">Other item</a>';
    for (const t of tabs.children) t.onclick = pick;
  });
  await expect.poll(active).toBe("BContentAB");
  await page.click("#BT1_AB");
  await page.waitForTimeout(200);
  expect(await active()).toBe("BT1_AB");
});

test("item-info: the chips fill in after the item, the menus copy and open templates, Navigate asks only when pressed", async ({ page }) => {
  const asked = [];
  // Sitecore's version list (one version in master, none in web) and a template's Inheritance tab
  await page.route(/xmlcontrol=Gallery\.Versions/, (route) => {
    const db = /[?&]db=(\w+)/.exec(route.request().url())[1];
    asked.push(`versions ${db}`);
    const rows = db === "web" ? "" : '<tr><td><div class="versionNumSelected">1.</div></td><td><div>Modified <b>4/19/2026 6:21 PM</b> by <b>sitecore\\jsmith</b>.</div></td></tr>';
    route.fulfill({ contentType: "text/html", body: `<form action="/sitecore/shell/default.aspx?xmlcontrol=Gallery.Versions"><table>${rows}</table></form>` });
  });
  await page.route(/xmlcontrol=TemplateInheritance/, (route) => {
    asked.push("inheritance");
    const t = (id, name, path, bases = "") => `<a href="#" class="scTemplate" onclick='javascript:scForm.invoke("Load(\\"${id}\\")"); return false;'><img src="x.png">${name}<span class="scTemplatePath"> - ${path}</span></a><div class="scFields"></div><div class="scBaseTemplates">${bases}</div>`;
    const std = t("{1930BBEB-7805-471A-A3BE-4858AC7CF696}", "Standard template", "/sitecore/Templates/System/Templates/Standard template");
    route.fulfill({ contentType: "text/html", body: `<div id="TemplateList">${t("{11111111-1111-1111-1111-111111111111}", "_Page Base", "/sitecore/Templates/Project/Base/_Page Base", t("{22222222-2222-2222-2222-222222222222}", "_SEO", "/sitecore/Templates/Feature/SEO/_SEO", std))}${std}</div>` });
  });
  await page.goto(`${CE}?theme=fjord`);
  await ready(page);
  // the item as Sitecore keeps it, Quick Info's template row, and the Sheer messages the page posts
  await page.evaluate(() => {
    window.posted = [];
    window.scForm = { postEvent: (el, e, message) => (posted.push(message), false) };
    document.body.insertAdjacentHTML("beforeend", '<input type="hidden" id="__CurrentItem" value="sitecore://master/{110D559F-DEA5-42EA-9C1C-8A5DF7E70EF9}?lang=en&ver=1">');
    document.querySelector(".scEditorQuickInfo tbody, .scEditorQuickInfo").insertAdjacentHTML("beforeend", '<tr><td>Template:</td><td><a href="#" onclick="javascript:scForm.postRequest(\'\',\'\',\'\',\'shell:edittemplate\');return false">/sitecore/templates/Project/Page</a> - <input class="scEditorHeaderQuickInfoInputID" readonly value="{76036F5E-CBCE-46D1-AF0A-4143F9B557AA}"></td></tr>');
  });
  await change(page, "accessibility", { site: { accessibility: { aids: { "item-info": true } } } });
  const chips = () => page.evaluate(() => [...document.querySelectorAll("sct-item-chip")].map((c) => c.textContent.trim()));
  await expect.poll(chips).toEqual([expect.stringMatching(/^\d+ \w+ ago · jsmith$/), "Not published"]);
  expect(await page.evaluate(() => document.querySelector("sct-item-chip").title)).toBe("Modified 4/19/2026 6:21 PM by sitecore\\jsmith");
  expect(asked.sort()).toEqual(["versions master", "versions web"]);

  // Copy, from the keyboard: the item's and the template's names, paths and IDs; Enter copies and closes
  const copy = page.getByRole("button", { name: "Copy" });
  await copy.focus();
  await page.keyboard.press("ArrowDown");
  const menu = page.getByRole("menu", { name: "Copy" });
  await expect(menu.getByRole("menuitem")).toHaveText(["NameHome", "Path/sitecore/content/Home", "ID{110D559F-DEA5-42EA-9C1C-8A5DF7E70EF9}", "NamePage", "Path/sitecore/templates/Project/Page", "ID{76036F5E-CBCE-46D1-AF0A-4143F9B557AA}"]);
  await expect(menu.getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("End");
  await expect(menu.getByRole("menuitem").last()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(copy).toBeFocused();
  expect(await copy.getAttribute("aria-expanded")).toBe("false");

  // Navigate: its template, then the bases that are not Sitecore's own, nested; a pick loads it
  expect(asked).not.toContain("inheritance");
  await page.getByRole("button", { name: "Navigate" }).click();
  const nav = page.getByRole("menu", { name: "Navigate" });
  await expect(nav.getByRole("menuitem")).toHaveText(["PageProject", "_Page BaseProject/Base", "_SEOFeature/SEO"]);
  expect(await nav.getByRole("menuitem").evaluateAll((b) => b.map((x) => x.querySelector("span").style.paddingInlineStart))).toEqual(["", "12px", "24px"]);
  await nav.getByRole("menuitem").nth(2).click();
  await expect(nav).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => posted)).toEqual(["item:load(id={22222222-2222-2222-2222-222222222222})"]);
  // asked once per template
  await page.getByRole("button", { name: "Navigate" }).click();
  await expect(nav.getByRole("menuitem")).toHaveCount(3);
  expect(asked.filter((a) => a === "inheritance")).toHaveLength(1);

  await change(page, "accessibility", { site: { accessibility: { aids: { "item-info": false } } } });
  await expect.poll(() => page.evaluate(() => document.querySelectorAll("sct-item-info, sct-item-menu").length)).toBe(0);
});

test("reading-guide: a band on the pointer's line or the focused one, never in the way", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=reading`);
  await ready(page);
  await expect.poll(() => page.evaluate(() => !!document.querySelector("sct-guide"))).toBe(true);
  const centre = () => page.evaluate(() => { const r = document.querySelector("sct-guide").getBoundingClientRect(); return Math.round(r.top + r.height / 2); });
  await page.mouse.move(400, 300);
  await expect.poll(centre).toBe(300);
  await page.focus("#FIELD1");
  const field = await page.evaluate(() => { const r = document.getElementById("FIELD1").getBoundingClientRect(); return Math.round(r.top + r.height / 2); });
  await expect.poll(centre).toBe(field);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector("sct-guide")).pointerEvents)).toBe("none");
});

test("quiet-ribbon: hide a group you never use, and bring it back", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=reading&aids=quiet-ribbon`);
  await ready(page);
  await page.evaluate(() => localStorage.removeItem("sct-quiet-ribbon"));
  const hide = page.getByRole("button", { name: "Hide the Write group" });
  await expect(hide).toHaveCount(1);
  const shown = () => page.evaluate(() => getComputedStyle(document.getElementById("ChunkWrite")).display !== "none");
  await hide.focus();
  await page.keyboard.press("Enter");
  await expect.poll(shown).toBe(false);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("sct-quiet-ribbon")))).toEqual(["ChunkWrite"]);
  // Sitecore renders the ribbon again: still quiet
  await page.evaluate(() => { const s = document.getElementById("RibbonX_Strip_Home"); s.innerHTML = s.innerHTML.replace(/ data-sct-quiet=""/g, ""); });
  await expect.poll(shown).toBe(false);
  // slim, as tall as the groups beside it, the count on it
  const more = page.getByRole("button", { name: "Show 1 hidden group" });
  const [box, group] = await page.evaluate(() => [document.querySelector("[data-sct-quiet-show]"), document.getElementById("ChunkOps")].map((e) => e.getBoundingClientRect()).map((r) => ({ w: r.width, h: r.height })));
  expect(box.w).toBeLessThanOrEqual(24);
  expect(Math.abs(box.h - (group.h - 8))).toBeLessThanOrEqual(1);
  await expect(more).toHaveText("»1");
  await more.click();
  await expect.poll(shown).toBe(true);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("sct-quiet-ribbon")))).toEqual([]);
  await expect(page.getByRole("button", { name: /Show \d hidden/ })).toHaveCount(0);
});

test("quiet-ribbon: without storage every group shows", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => { Storage.prototype.getItem = () => { throw new Error("blocked"); }; });
  await page.goto(`${CE}?theme=fjord&needs=reading&aids=quiet-ribbon`);
  await ready(page);
  await expect(page.getByRole("button", { name: "Hide the Write group" })).toHaveCount(1);
  expect(await page.evaluate(() => getComputedStyle(document.getElementById("ChunkWrite")).display)).not.toBe("none");
  expect(errors).toEqual([]);
});

test("image-preview: drag the preview taller, kept for every Image field, pick Fill or Fit; letting go of the handle opens no media browser", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord`);
  await ready(page);
  await page.evaluate(() => (localStorage.removeItem("sct-image-preview"), localStorage.removeItem("sct-field-sizes")));
  // an Image field as Sitecore renders it, with a picture in it
  await page.evaluate(() => document.getElementById("Section_Data_controls").insertAdjacentHTML("afterend", `<div><input id="FIELD9" class="scContentControlImage"><div id="FIELD9_pane" class="scContentControlImagePane"><div class="scContentControlImageImage" onclick="window.browsed = (window.browsed || 0) + 1"><iframe tabindex="-1" id="FIELD9_image" src="/sitecore/images/blank.gif?h=128&mw=640&thn=1" frameborder="0" width="100%" height="128"></iframe></div><div id="FIELD9_details" class="scContentControlImageDetails">Dimensions: 1 x 1</div></div></div>`));
  const box = page.locator("#FIELD9_pane .scContentControlImageImage");
  const fill = page.getByRole("button", { name: "Fill" });
  await expect(fill).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("button", { name: "Normal" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#FIELD9_image")).toBeHidden();
  expect(await box.evaluate((b) => b.clientHeight - parseFloat(getComputedStyle(b).paddingTop) - parseFloat(getComputedStyle(b).paddingBottom))).toBe(128);
  await fill.click();
  await expect(fill).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.querySelector("img[data-sct-preview]")).objectFit)).toBe("cover");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("sct-image-preview")).mode)).toBe("cover");
  // Fit centres the image in the preview
  await page.getByRole("button", { name: "Fit" }).click();
  await expect.poll(() => page.evaluate(() => { const s = getComputedStyle(document.querySelector("img[data-sct-preview]")); return `${s.objectFit} ${s.objectPosition}`; })).toBe("contain 50% 50%");
  await fill.click();
  // the handle, bottom right: 100px taller, kept for every Image field at once, and no media browser
  await box.scrollIntoViewIfNeeded();
  const r = await box.boundingBox();
  await page.mouse.move(r.x + r.width - 3, r.y + r.height - 3);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width - 3, r.y + r.height + 97, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("sct-field-sizes") || "{}").image?.height)).toBeGreaterThan(200);
  expect(await page.evaluate(() => window.browsed || 0)).toBe(0);
  await expect(page.getByRole("menu")).toHaveCount(0); // a field outside the Content Editor's field cells has no menu
  // a press on the handle that ends in a click, as a real one in Chrome sometimes does (Playwright's never do)
  await box.evaluate((b) => {
    const r = b.getBoundingClientRect();
    const at = { bubbles: true, cancelable: true, clientX: r.right - 4, clientY: r.bottom - 4 };
    b.dispatchEvent(new PointerEvent("pointerdown", at));
    b.dispatchEvent(new MouseEvent("click", at));
  });
  expect(await page.evaluate(() => window.browsed || 0)).toBe(0);
  // the image itself still opens it, as Sitecore's own click round it does
  await page.locator("img[data-sct-preview]").click({ position: { x: 20, y: 20 } });
  expect(await page.evaluate(() => window.browsed || 0)).toBe(1);
  await page.evaluate(() => (localStorage.removeItem("sct-image-preview"), localStorage.removeItem("sct-field-sizes")));
});

test("command-palette: type a command or a path, Enter runs it", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=keyboard&aids=command-palette`);
  await ready(page);
  await expect.poll(() => page.evaluate(() => !!document.querySelector("sct-skip"))).toBe(true);
  await page.focus("#FIELD1");
  const palette = page.getByRole("dialog", { name: "Commands" });
  const open = async () => {
    await page.keyboard.press("Control+Shift+Space");
    await expect(palette).toBeVisible();
  };
  await open();
  await page.keyboard.press("Control+Shift+Space"); // once more: still one
  await expect(palette).toHaveCount(1);
  const input = page.getByRole("combobox", { name: "Command or item path" });
  await expect(input).toBeFocused();
  // Sitecore marks the item changed when anything is typed in an input without this class, and then asks to save
  await expect(input).toHaveClass("scIgnoreModified");
  await page.keyboard.type("cop");
  await expect(page.getByRole("option").first()).toHaveText("Copy to · Operations");
  await expect(input).toHaveAttribute("aria-activedescendant", await page.getByRole("option").first().getAttribute("id"));
  await page.keyboard.press("Enter");
  await expect(palette).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.copied)).toBe(1);
  await expect(page.locator("#FIELD1")).toBeFocused(); // back where it was
  // a command on a closed tab, which Sitecore keeps as a comment: its tab opens, then it runs
  await open();
  await page.keyboard.type("publish");
  await expect(page.getByRole("option").first()).toHaveText("Publish");
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => window.published)).toBe(1);
  await expect(page.locator("#RibbonX_Strip_Review")).toBeVisible();
  // the item goes through Sitecore's item:load message, not the tree's search box
  await page.evaluate(() => {
    window.posted = [];
    window.scForm = { postEvent: (el, e, message) => (posted.push(message), false) };
    document.body.insertAdjacentHTML("beforeend", '<input type="hidden" id="__CurrentItem" value="sitecore://master/{110D559F-DEA5-42EA-9C1C-8A5DF7E70EF9}?lang=en&ver=1">');
  });
  await open();
  await page.keyboard.type("/sitecore/content");
  await expect(page.getByRole("option").first()).toHaveText("Go to /sitecore/content");
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => window.posted)).toEqual(["item:load(id=/sitecore/content)"]);
  expect(await page.evaluate(() => window.searched)).toBeUndefined();
  await open();
  await page.keyboard.press("Escape");
  await expect(palette).toHaveCount(0);
  // a page with no ribbon
  await page.goto(`${LAUNCHPAD}?theme=fjord&needs=keyboard&aids=command-palette`);
  await ready(page, "launchpad");
  await expect.poll(() => page.evaluate(() => !!document.querySelector("sct-skip"))).toBe(true);
  await open();
  await expect(palette).toContainText("No commands on this page");
});

test("shortcuts-help: F1 and Ctrl+/ list Sitecore's shortcuts, ours and the aids that are on", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=keyboard&aids=command-palette,tree-keys`);
  await ready(page);
  await expect.poll(() => page.evaluate(() => !!document.querySelector("sct-skip"))).toBe(true);
  const help = page.getByRole("dialog", { name: "Shortcuts and aids" });
  for (const key of ["F1", "Control+/"]) {
    await page.focus("#FIELD1");
    await page.keyboard.press(key);
    await expect(help).toBeVisible();
    const rows = await help.locator("tr").allInnerTexts();
    for (const row of ["Ctrl+S\tSave", "Alt+H\tHome tab", "Alt+F1\tShow the ribbon's key hints", "Ctrl+Shift+Space\tCommand palette", "F6\tNext part of the page", "Command palette\tCtrl+Shift+Space: type a ribbon command, or an item path or ID, and press Enter"]) expect(rows).toContain(row);
    expect(rows.join("\n")).not.toContain("???");
    await page.keyboard.press("Escape");
    await expect(help).toHaveCount(0);
    await expect(page.locator("#FIELD1")).toBeFocused();
  }
});

test("shortcuts-help: on under a theme with no need ticked, listing only what runs", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&aids=-command-palette`);
  await ready(page);
  await page.focus("#FIELD1");
  // F1 is not the browser's help
  const prevented = await page.evaluate(() => {
    const e = new KeyboardEvent("keydown", { key: "F1", bubbles: true, cancelable: true });
    document.activeElement.dispatchEvent(e);
    return e.defaultPrevented;
  });
  expect(prevented).toBe(true);
  const help = page.getByRole("dialog", { name: "Shortcuts and aids" });
  await expect(help).toBeVisible();
  const text = await help.innerText();
  expect(text).toContain("Frame names");
  expect(text).not.toContain("Command palette");
  expect(text).not.toContain("Next part of the page");
});

test("shortcuts-help: Ctrl+Minus on a layout where it sits at the US slash key still zooms", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=keyboard`);
  await ready(page);
  await expect.poll(() => page.evaluate(() => !!document.querySelector("sct-skip"))).toBe(true);
  // a German keyboard: the key in the US slash position types "-"
  const prevented = await page.evaluate(() => {
    const e = new KeyboardEvent("keydown", { key: "-", code: "Slash", ctrlKey: true, bubbles: true, cancelable: true });
    document.body.dispatchEvent(e);
    return e.defaultPrevented;
  });
  expect(prevented).toBe(false);
  await expect(page.getByRole("dialog", { name: "Shortcuts and aids" })).toHaveCount(0);
});

test("menus: focus inside an open submenu stays there", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=keyboard`);
  await ready(page);
  await page.focus("#OpenMenu");
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => document.activeElement.id)).toBe("MenuInsert");
  // Sitecore opens a submenu as a popup of its own beside the first, focus still on its parent item; the aid moves in
  await page.evaluate(() => {
    const sub = document.createElement("div");
    sub.className = "scPopup";
    sub.innerHTML = '<table class="scMenu" role="menu"><tbody><tr role="menuitem" id="SubItem"><td>Sample Item</td></tr></tbody></table>';
    document.forms[0].append(sub);
  });
  await expect.poll(() => page.evaluate(() => document.activeElement.id)).toBe("SubItem");
  // any later change to the page: focus does not move, not even to the parent menu and back (a screen reader says each)
  await page.evaluate(() => { window.moves = 0; document.addEventListener("focusin", () => window.moves++); document.body.append(document.createElement("i")); });
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => [document.activeElement.id, window.moves])).toEqual(["SubItem", 0]);
});

test("names and aria-repair never take turns on one image's alt", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord`);
  await ready(page);
  // a tab stop marked decorative inside a link that says the same: aria-repair names it, names must leave it
  await expect.poll(() => page.evaluate(() => document.getElementById("LockIcon").alt)).toBe("Lock");
  await page.evaluate(() => document.body.append(document.createElement("i")));
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => document.getElementById("LockIcon").alt)).toBe("Lock");
});

test("ribbon-toolbar: a click in the strip leaves focus where it clicked", async ({ page }) => {
  await page.goto(`${CE}?theme=fjord&needs=keyboard`);
  await ready(page);
  await expect.poll(() => page.evaluate(toolbar)).toBe("tabpanel,RibbonX_Nav_Home,2");
  await page.focus("#RibbonX_Nav_Home");
  await page.keyboard.press("Tab"); // Save
  await page.keyboard.press("Tab"); // out
  await page.click(".scRibbonToolbarSmallButton");
  expect(await page.evaluate(() => document.activeElement.textContent.trim())).toBe("Copy to");
});

test("menus: Enter on Start goes to its first entry; arrows, Right into a folder, Left and Escape back out", async ({ page }) => {
  await page.goto(`${DESKTOP}?theme=fjord&needs=screen-reader`);
  await ready(page);
  const at = () => page.evaluate(() => document.activeElement.id);
  await expect.poll(() => page.evaluate(() => document.querySelector(".sc-global-logo").getAttribute("aria-label"))).toBe("Launchpad");
  await page.focus("#StartButton");
  await page.keyboard.press("Enter"); // Sitecore's Start has no key handler of its own
  await expect.poll(at).toBe("OptionCE");
  expect(await page.evaluate(() => [document.querySelector(".scStartMenu").getAttribute("role"), document.getElementById("Folder").getAttribute("aria-haspopup")])).toEqual(["menu", "menu"]);
  await page.keyboard.press("ArrowDown");
  expect(await at()).toBe("OptionML");
  await page.keyboard.press("End");
  expect(await at()).toBe("Folder");
  await page.keyboard.press("ArrowRight");
  await expect.poll(at).toBe("SubItem");
  await page.keyboard.press("ArrowLeft"); // the submenu closes, Start stays open
  await expect.poll(at).toBe("Folder");
  expect(await page.evaluate(() => document.querySelectorAll(".scPopup").length)).toBe(1);
  await page.keyboard.press("Escape");
  await expect.poll(at).toBe("StartButton");
  expect(await page.evaluate(() => document.querySelectorAll(".scPopup").length)).toBe(0);
});

test("tab-stops: no stop on the idle dialog frame, the splitter, the gutter or a field's label; Enter on Content goes to the first field", async ({ page }) => {
  await page.goto(`${DESKTOP}?theme=fjord&needs=screen-reader,keyboard`);
  await ready(page);
  const frame = () => page.evaluate(() => { const f = document.getElementById("jqueryModalDialogsFrame"); return [f.getAttribute("tabindex"), f.getAttribute("aria-hidden")]; });
  await expect.poll(frame).toEqual(["-1", "true"]);
  await page.evaluate(() => (document.getElementById("jqueryModalDialogsFrame").style.zIndex = "1000")); // a dialog comes up
  await expect.poll(frame).toEqual([null, null]);
  expect(await page.evaluate(() => [...document.querySelectorAll("sct-skip button")].map((b) => b.textContent))).toEqual(["Skip to Taskbar"]); // the Desktop is empty

  await page.goto(`${CE}?theme=fjord`);
  await ready(page);
  await page.evaluate(() => {
    document.getElementById("ContentTreePanel").insertAdjacentHTML("afterend", '<div class="splitter-bar"><a accesskey="" tabindex="0" id="Splitter"></a></div>');
    document.getElementById("Gutter2").innerHTML = '<a href="#" id="GutterIcon" title="Workflow: Draft"><img src="/sitecore/images/blank.gif" alt="Workflow: Draft"></a>';
    document.querySelector(".scEditorFieldMarker").insertAdjacentHTML("afterend", '<table class="scEditorFieldMarker"><tr><td class="scEditorFieldMarkerInputCell"><div class="scEditorFieldLabel"><a href="#" class="scEditorFieldLabelLink" id="CheckLabel">Hidden - Hide the item</a></div><div class="scCheckBox"><input id="Check" type="checkbox" class="scContentControlCheckbox"></div></td></tr></table>'
      + '<table><tr><td><input role="combobox" id="Combo" class="scComboboxEdit" readonly></td><td><img src="/sitecore/images/blank.gif" id="ComboArrow" class="scComboboxDropDown" alt="Show options" role="button" tabindex="0" onclick="void 0"></td></tr></table>');
  });
  await change(page, "accessibility", { site: { accessibility: { needs: ["screen-reader"] } } });
  const out = () => page.evaluate(() => ["Splitter", "GutterIcon", "CheckLabel", "ComboArrow"].map((id) => document.getElementById(id).tabIndex));
  await expect.poll(out).toEqual([-1, -1, -1, -1]);
  await page.focus("#BContent");
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => document.activeElement.id)).toBe("FIELD1");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab"); // the checkbox, then the drop-down: one stop each
  expect(await page.evaluate(() => document.activeElement.id)).toBe("Combo");
  await change(page, "accessibility", { site: {} }); // the stops come back
  await expect.poll(out).toEqual([0, 0, 0, 0]);
});
