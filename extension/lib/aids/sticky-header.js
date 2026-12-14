// Sticky item header: the Content Editor's header (the item's icon and name, above its warnings and Quick Info) stays at
// the top of the editor while the fields scroll under it; it ends at a hard edge with a small shadow on the fields
// below. The editor panel (.scEditorPanel) is the element that scrolls. Under every theme the
// header reaches out over the panel's side padding (its own padding grows by as much), so it spans the whole editor.
// Where the theme's section titles stop short of the panel's edges, the part of the header past them fades out
// sideways, shadow included, so it does not end in a corner the sections do not have.
// The header is frosted, never see-through: the colours from it down to the first opaque one (else the theme's app
// background) flattened into one, as the header looked over the panel, laid at 80% over a blur of the fields under
// it. A theme that leaves it clear or translucent (Cupertino, Sun Valley, Tahoe's glass) gets its panel's colour.
// The colour is looked up again on every pass and whenever the panel scrolls; the engine runs a pass after every
// recolour (theme, mode, the OS turning light or dark, hue, scheme, tuning: engine.js applyTone). A lookup kept from
// before one of those left a dark header under dark text, then an untuned one.
// ponytail: colours only: a textured panel behind it shows flat
(function (root) {
  const SCT = (root.SCT = root.SCT || {});

  const HEADER = ".scEditorPanel>.scEditorHeader";
  const SHADOW = "0 3px 6px -2px rgb(0 0 0/.3)"; // below only: the negative spread keeps it off the sides
  const BG = "--sct-sticky-bg";
  // the header's height, on the panel: its scroll padding, so a field scrolled to (an add-on's field search, an anchor,
  // focus, find in page) stops below the header instead of under it
  const H = "--sct-sticky-h";
  const CAPTION = ".scEditorSectionCaptionExpanded,.scEditorSectionCaptionCollapsed";
  // the panel's left and right padding, the header's own plus those, then how much of each side fades out
  const STRETCH = ["--sct-sticky-x", "--sct-sticky-xr", "--sct-sticky-pl", "--sct-sticky-pr", "--sct-sticky-fl", "--sct-sticky-fr"];
  // no-clip: the mask's own box would cut the shadow off; repeated down, the same fade falls on the shadow
  const FADE = `mask-image:linear-gradient(to right,transparent,#000 var(${STRETCH[4]}),#000 calc(100% - var(${STRETCH[5]})),transparent);mask-clip:no-clip`;
  let watched = new WeakSet(); // documents listening for scrolls
  const filled = new Map(); // headers given a colour or stretched, and their panels a scroll padding, to take it back -> whether it had a style attribute

  // A computed colour's alpha: rgba(r, g, b, a), color(srgb r g b / a), transparent; anything else is opaque.
  const alpha = (c) => {
    if (c === "transparent") return 0;
    const m = /rgba\(.*,\s*([\d.]+%?)\s*\)$|\/\s*([\d.]+%?)\s*\)$/.exec(c);
    const a = m ? m[1] || m[2] : "1";
    return a.endsWith("%") ? parseFloat(a) / 100 : parseFloat(a);
  };

  function fill(h) {
    const win = h.ownerDocument.defaultView;
    if (!filled.has(h)) filled.set(h, h.hasAttribute("style"));
    for (const p of [BG, ...STRETCH]) h.style.removeProperty(p); // the theme's own colours and padding, not ours
    const own = win.getComputedStyle(h), box = h.parentElement, panel = win.getComputedStyle(box);
    // out over the panel's padding, the header's content where it was
    const [l, r] = [panel.paddingLeft, panel.paddingRight];
    // the padding the section titles leave bare is where the header fades
    const cap = [...box.querySelectorAll(CAPTION)].find((c) => c.getClientRects().length);
    const pr = box.getBoundingClientRect(), cr = cap && cap.getBoundingClientRect();
    const left = pr.left + box.clientLeft; // the panel's padding box, scrollbar left out
    const fade = (pad, gap) => `${cr ? Math.max(0, Math.min(parseFloat(pad), gap)) : 0}px`;
    const vals = [l, r, `${parseFloat(own.paddingLeft) + parseFloat(l)}px`, `${parseFloat(own.paddingRight) + parseFloat(r)}px`,
      fade(l, cr && cr.left - left), fade(r, cr && left + box.clientWidth - cr.right)];
    STRETCH.forEach((p, i) => h.style.setProperty(p, vals[i]));
    if (!filled.has(box)) filled.set(box, box.hasAttribute("style"));
    box.style.setProperty(H, `${h.offsetHeight}px`);
    if (own.backgroundImage !== "none") return;
    // translucent colours from the header down, top first, then the first opaque one
    const layers = [];
    let bg = null;
    for (let e = h; e && !bg; e = e.parentElement) {
      const c = win.getComputedStyle(e).backgroundColor;
      const a = alpha(c);
      if (a >= 1) bg = c;
      else if (a > 0) layers.push([c, a]);
    }
    // each layer mixed over the ones below at its own alpha: one opaque colour
    let mix = bg || "var(--sct-app-bg, Canvas)";
    for (const [c, a] of layers.reverse()) mix = `color-mix(in srgb,rgb(from ${c} r g b / 1) ${Math.round(a * 1000) / 10}%,${mix})`;
    h.style.setProperty(BG, mix);
  }

  SCT.registerAid("sticky-header", {
    // no transition: fill() reads the header's padding and colour without ours, and one still running (Reduced
    // motion's .01ms counts) reports ours, which the next scroll added to again. z-index over Sitecore's own in the
    // fields: a Treelist's selected list (.scContentControlSelectedList) is 5, and showed and took clicks over the header
    css: SCT.important(`${HEADER}{position:sticky;top:0;z-index:6;transition:none;box-shadow:${SHADOW}}
${HEADER}[style*="${BG}"]{background-color:color-mix(in srgb,var(${BG}) 80%,transparent);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.scEditorPanel[style*="${H}"]{scroll-padding-top:var(${H})}
${HEADER}[style*="${STRETCH[0]}"]{margin-left:calc(-1*var(${STRETCH[0]}));margin-right:calc(-1*var(${STRETCH[1]}));padding-left:var(${STRETCH[2]});padding-right:var(${STRETCH[3]});${FADE}}`),
    apply(ctx) {
      const doc = ctx.doc;
      for (const h of filled.keys()) if (!h.isConnected) filled.delete(h);
      if (!watched.has(doc)) {
        watched.add(doc);
        let frame = 0;
        ctx.listen(doc, "scroll", (e) => {
          const h = e.target.nodeType === 1 && e.target.matches(".scEditorPanel") && e.target.querySelector(":scope>.scEditorHeader");
          if (h && !frame) frame = doc.defaultView.requestAnimationFrame(() => ((frame = 0), fill(h)));
        }, true);
      }
      doc.querySelectorAll(HEADER).forEach(fill);
    },
    revert() {
      for (const [h, had] of filled) {
        for (const p of [BG, H, ...STRETCH]) h.style.removeProperty(p);
        if (!had && !h.getAttribute("style")) h.removeAttribute("style");
      }
      filled.clear();
      watched = new WeakSet();
    },
  });
})(globalThis);
