// Window snap: the Desktop's windows (iframes in #Desktop, moved by Sitecore's scWindowManager) snap to the left or
// right half as Windows' do: Ctrl+Alt+Left or Right, a drag to the Desktop's side (to its top maximizes), or the
// layouts that open over a window's Maximize button. Ctrl+Alt+Up maximizes, Ctrl+Alt+Down takes a snapped window back
// to its size before, and so does dragging it away. A snapped window has a width of 50% and the bounds it had before
// (data-sct-snap-from); Sitecore writes pixels on every move and resize, so the 50% says it is still snapped, and it
// stays a half when the browser window resizes.
(function (root) {
  const SCT = (root.SCT = root.SCT || {});

  const EDGE = 6; // px from the Desktop's side that snaps a dragged window
  const HALF = { left: { left: "0px", top: "0px", width: "50%", height: "100%" }, right: { left: "50%", top: "0px", width: "50%", height: "100%" } };
  const MAXIMIZE = '[onclick*="scWin.maximizeWindow"]';
  const wired = new WeakSet();
  let drag = null; // { frame, wasSnapped, from, zone } while Sitecore drags a window
  let grabbed = false; // the button went down on this frame's title bar, not on its resize border

  function desktopOf(view) {
    try {
      return view.top.document.getElementById("Desktop");
    } catch {
      return null; // a cross-origin top
    }
  }
  const windows = (desk) => [...desk.children].filter((f) => f.tagName === "IFRAME" && f.style.display !== "none");
  // the active window: Sitecore keeps the front one at the highest z-index
  const front = (desk) => windows(desk).sort((a, b) => (+b.style.zIndex || 0) - (+a.style.zIndex || 0))[0] || null;
  const maximized = (f) => f.style.width === "100%" && f.style.height === "100%";
  const bounds = (f) => [f.style.left, f.style.top, f.style.width, f.style.height].join(" ");
  const snapped = (f) => !!f.dataset.sctSnapFrom && f.style.width === "50%";

  // the Desktop window this frame is in
  function windowOf(view) {
    try {
      for (let w = view; w !== w.top; w = w.parent) if (w.frameElement && w.frameElement.parentElement?.id === "Desktop") return w.frameElement;
    } catch {
      // a cross-origin parent
    }
    return null;
  }

  // Sitecore's own scManager, in the page: a content script cannot call it, an inline click handler can
  function manager(frame, call) {
    const doc = frame.ownerDocument;
    const a = doc.createElement("a");
    a.setAttribute("onclick", `scManager.${call}(${JSON.stringify(frame.id)});return false`);
    a.hidden = true;
    doc.body.append(a);
    a.click();
    a.remove();
  }

  function restore(frame) {
    if (snapped(frame)) {
      const [left, top, width, height] = frame.dataset.sctSnapFrom.split(" ");
      Object.assign(frame.style, { left, top, width, height });
    } else if (maximized(frame)) manager(frame, "restore");
    delete frame.dataset.sctSnapFrom;
  }

  // side: left, right, max (Sitecore's maximize) or restore; from: the bounds to go back to, when not the current ones
  function snap(frame, side, from) {
    if (!frame) return;
    if (side === "restore") return restore(frame);
    if (side === "max") {
      if (!maximized(frame)) manager(frame, "maximize");
      return;
    }
    // Sitecore's restore first, so its own idea of the window (maximized, its bounds) stays right
    if (maximized(frame)) manager(frame, "restore");
    if (!snapped(frame)) frame.dataset.sctSnapFrom = from || bounds(frame);
    Object.assign(frame.style, HALF[side]);
    manager(frame, "bringToFront");
  }

  function onKey(e) {
    if (!e.ctrlKey || !e.altKey || e.shiftKey || e.metaKey || e.defaultPrevented) return;
    const side = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "max", ArrowDown: "restore" }[e.key];
    const desk = side && desktopOf(e.view || e.target.ownerDocument.defaultView);
    if (!desk) return;
    e.preventDefault();
    e.stopPropagation();
    snap(front(desk), side);
  }

  // The pointer in the Desktop's document: Chromium sends a drag's events to the frame it started in, wherever the
  // pointer goes, so they are added up through the frames
  function pointer(e) {
    let x = e.clientX, y = e.clientY;
    for (let w = e.view; w && w !== w.top; w = w.parent) {
      const r = w.frameElement.getBoundingClientRect();
      x += r.left;
      y += r.top;
    }
    return { x, y };
  }

  function preview(desk, zone) {
    let p = desk.querySelector(":scope > sct-snap-preview");
    if (!zone) return p?.remove();
    if (!p) {
      p = desk.ownerDocument.createElement("sct-snap-preview");
      p.setAttribute("data-sct-owned", "");
      desk.append(p);
    }
    Object.assign(p.style, zone === "max" ? { left: "0px", width: "100%" } : HALF[zone]);
  }

  // Sitecore's outline shows for a resize too: as its hitTest, the 4px round the window resize it, the title bar drags
  function onDown(e) {
    const b = e.target.ownerDocument.body;
    const x = e.clientX, y = e.clientY;
    grabbed = !!e.target.closest?.(".scWindowHandle") && x >= 4 && y >= 4 && x < b.offsetWidth - 4 && y < b.offsetHeight - 4;
  }

  function onMove(e) {
    const desk = desktopOf(e.view);
    if (!desk) return;
    const outline = desk.ownerDocument.getElementById("__outline");
    if (!grabbed || !(e.buttons & 1) || !outline || outline.style.display === "none") {
      if (drag) preview(desk, (drag = null));
      return;
    }
    if (!drag) {
      const frame = front(desk);
      // from: where it was before this drag, or before its snap when it is snapped
      drag = { frame, wasSnapped: !!frame && snapped(frame), from: frame && (snapped(frame) ? frame.dataset.sctSnapFrom : bounds(frame)), zone: null };
    }
    const { x, y } = pointer(e);
    const d = desk.getBoundingClientRect();
    drag.zone = x <= d.left + EDGE ? "left" : x >= d.right - EDGE ? "right" : y <= d.top + EDGE ? "max" : null;
    preview(desk, drag.zone);
  }

  function onUp(e) {
    if (!drag) return;
    const { frame, wasSnapped, from, zone } = drag;
    drag = null;
    const desk = desktopOf(e.view);
    if (desk) preview(desk, null);
    if (!frame) return;
    // after Sitecore's own mouseup has put the window where the outline was
    frame.ownerDocument.defaultView.setTimeout(() => {
      if (zone) snap(frame, zone, from);
      else if (wasSnapped) {
        // dragged off its half: its size from before, where it was dropped
        const [, , width, height] = from.split(" ");
        Object.assign(frame.style, { width, height });
        delete frame.dataset.sctSnapFrom;
      }
    });
  }

  // The layouts over a window's Maximize button, after a moment's hover, as Windows 11 shows them
  let hoverTimer = 0;
  let hideTimer = 0;
  function onOver(e) {
    const doc = e.target.ownerDocument;
    const view = doc.defaultView;
    const button = e.target.closest?.(MAXIMIZE);
    const menu = doc.querySelector("sct-snap-menu");
    if (button || (menu && menu.contains(e.target))) {
      view.clearTimeout(hideTimer);
      if (button && !menu) {
        view.clearTimeout(hoverTimer);
        hoverTimer = view.setTimeout(() => button.matches(":hover") && showMenu(button), 450);
      }
    } else if (menu) {
      view.clearTimeout(hideTimer);
      hideTimer = view.setTimeout(() => menu.remove(), 300);
    }
  }

  function showMenu(button) {
    const doc = button.ownerDocument;
    const frame = windowOf(doc.defaultView);
    if (!frame || doc.querySelector("sct-snap-menu")) return;
    const menu = doc.createElement("sct-snap-menu");
    menu.setAttribute("data-sct-owned", "");
    menu.setAttribute("role", "group");
    menu.setAttribute("aria-label", "Snap window");
    for (const [side, label] of [["left", "Snap to the left half"], ["right", "Snap to the right half"]]) {
      const b = doc.createElement("button");
      b.type = "button";
      b.title = label;
      b.setAttribute("aria-label", label);
      b.dataset.side = side;
      b.append(doc.createElement("span"), doc.createElement("span"));
      b.addEventListener("click", () => {
        menu.remove();
        snap(frame, side);
      });
      menu.append(b);
    }
    const r = button.getBoundingClientRect();
    const width = doc.documentElement.clientWidth;
    menu.style.top = `${r.bottom + 4}px`;
    doc.body.append(menu);
    // under the button, opening away from the window's nearer side (themes put the buttons left or right), kept in the frame
    const w = menu.offsetWidth;
    const left = r.left + r.width / 2 < width / 2 ? r.left : r.right - w;
    menu.style.left = `${Math.max(4, Math.min(left, width - w - 4))}px`;
  }

  SCT.registerAid("window-snap", {
    css: SCT.important(`sct-snap-preview{position:absolute;top:0;height:100%;box-sizing:border-box;z-index:999;pointer-events:none;border:2px solid var(--sct-accent,Highlight);border-radius:6px;background:color-mix(in srgb,var(--sct-accent,Highlight) 22%,transparent)}
sct-snap-menu{position:fixed;z-index:2147483647;display:flex;gap:8px;padding:8px;border:1px solid var(--sct-border,CanvasText);border-radius:8px;background:var(--sct-panel-bg,Canvas);box-shadow:0 8px 24px rgba(0,0,0,.3)}
sct-snap-menu button{display:flex;gap:3px;width:54px;height:36px;margin:0;padding:3px;box-sizing:border-box;border:1px solid var(--sct-border,CanvasText);border-radius:5px;background:transparent;cursor:pointer}
sct-snap-menu span{flex:1;border-radius:3px;background:color-mix(in srgb,var(--sct-panel-fg,CanvasText) 25%,transparent)}
sct-snap-menu [data-side="left"] span:first-child,sct-snap-menu [data-side="right"] span:last-child{background:var(--sct-accent,Highlight)}
sct-snap-menu button:is(:hover,:focus-visible){background:color-mix(in srgb,var(--sct-accent,Highlight) 18%,transparent);border-color:var(--sct-accent,Highlight)}`),
    apply(ctx) {
      const view = ctx.doc.defaultView;
      if (wired.has(ctx.doc) || !desktopOf(view)) return;
      wired.add(ctx.doc);
      ctx.listen(ctx.doc, "keydown", onKey, true);
      ctx.listen(view, "mousemove", onMove, true);
      ctx.listen(view, "mouseup", onUp, true);
      ctx.listen(view, "mousedown", onDown, true);
      if (windowOf(view)) ctx.listen(ctx.doc, "mouseover", onOver);
    },
    revert(ctx) {
      wired.delete(ctx.doc);
      for (const el of ctx.doc.querySelectorAll("sct-snap-menu, sct-snap-preview")) el.remove();
    },
  });
})(globalThis);
