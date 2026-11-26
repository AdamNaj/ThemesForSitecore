// Type to search: typing in the Content Editor searches the part you are in, and narrows it to what matches. In the
// content tree (a tree item has focus, or you last clicked in the tree) it searches the items the tree has loaded:
// the ones that match stay, with the items above them, faded, as their path; the rest hide. In the editor (you last
// clicked there, or its tabs have focus) it searches the fields by their labels: a section with a match stays, opened
// if it was closed, with only its matching fields; the others hide. The tree also matches each item's template name,
// and the editor each field's type (Rich Text, Droplink), which Sitecore's dialogs give: the Change Template dialog
// names an item's template, the Template Builder and the Inheritance tab its fields' types. They are asked as a search
// starts, and the matches grow as the answers come. The letters typed match in that order, not necessarily together
// ("qagk" finds QA Automated GreeneKing). The typed text shows in a small panel, and the
// nearest match is shown: a tree item takes focus, a field is outlined. Tab and Shift+Tab, or Down and Up, move
// between the matches, more letters narrow it, Backspace or Delete shorten it. Enter picks the match: everything shows
// again, the match in the middle of the view, and the tree item opens (it is a link) or the cursor goes into the field,
// whose section Sitecore opens if it was closed; a click on a tree item opens it the same way, and a click on a field
// found, or beside it, picks that field as Enter does (a click into a rich text field's frame too). Escape, Left, Right
// or a click elsewhere put everything back. Typing in a field, a box or a rich text editor types there as always.
// Two filter boxes do the same search and keep it: a magnifier in the editor's tab bar, left of its buttons, and one
// over the tree's top right corner. A click opens it into a rounded box for a phrase, and its part stays narrowed to
// the phrase for as long as it is there: through clicks, edits, another item opened, tree items opened. The box
// outlines one match and says which it is of how many; Down and Up in the box move to the next and the previous one,
// and Enter picks it: the tree item opens and takes focus, the field comes to the middle of the view, its section
// open, the cursor in it; the phrase stays. With focus on an item of a narrowed tree, Down and Up go from match to
// match too. The box's X, or Escape, takes the phrase out and folds the box back, with the field worked in meanwhile
// in the middle of the view, its section open. Typing outside a box, in a part its phrase has narrowed, adds to it. Sitecore has no search of either; its tree already has the
// arrows, Home, End, Space and Delete, and Shift+F10 for its context menu. Nothing is removed or moved, only hidden.
// Templates and field types are kept for the page's life; a template changed meanwhile shows on reload.
(function (root) {
  const SCT = (root.SCT = root.SCT || {});

  const NODE = '.scContentTree a[id^="Tree_Node_"]';
  const ROW = ".scContentTreeNode";
  const TREE = "#ContentTreePanel";
  const EDITOR = "#ContentEditor";
  const FIELD = ".scEditorFieldMarker";
  const SECTION = ".scEditorSectionPanel";
  const CAPTION = ".scEditorSectionCaptionExpanded, .scEditorSectionCaptionCollapsed";
  const HIDE = "data-sct-find-hide"; // what the search leaves out
  const OPEN = "data-sct-find-open"; // a closed section shown for its matches, without telling Sitecore
  const PATH = "data-sct-find-path"; // a tree item above a match, kept as its path
  const AT = "data-sct-find-at"; // the match shown that keeps no focus: a field, or a box's tree item
  const SEARCHING = "data-sct-tree-search"; // on the tree, while a search of it runs
  const HOST = "data-sct-find-host"; // on the tree's container: a column, the tree's filter box above the tree
  const BOX = "sct-find"; // a filter box: its magnifier and, once open, the phrase, the count and the close button
  const MARKS = [HIDE, OPEN, PATH, AT];
  const MARKED = MARKS.map((m) => `[${m}]`).join();
  const LABELS = { tree: "Filter the tree", fields: "Filter the fields" };
  const icon = (d) => `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="${d}"/></svg>`;
  const FIND = icon("M7 2.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9zM10.3 10.3l3.2 3.2");
  const CLOSE = icon("M4.5 4.5l7 7M11.5 4.5l-7 7");
  const KEYS = /^(button|checkbox|radio|submit|reset|image|file|color|range)$/; // input types that take no text
  // document -> { mode, query, at, region, panel, tree, items: a search by typing; filters: the boxes' phrases;
  // cur: the match each box shows; picked: the field worked in while the fields' box narrows them; extra, asked,
  // queue, workers: what was learned }
  const searches = new WeakMap();
  const pages = new Map(); // a Sitecore dialog's address -> Promise of its page

  const shown = (el) => el.getClientRects().length > 0;
  const text = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
  // a field's label without the links add-ons put in it (the Sitecore Extensions add-on's [Go to field] [Reset Field])
  const label = (field) => {
    const el = field.querySelector(".scEditorFieldLabel");
    return el ? [...el.childNodes].filter((n) => !(n.nodeType === 1 && n.matches("a, button"))).map((n) => n.textContent).join("").replace(/\s+/g, " ").trim() : "";
  };
  // the field's name as the label shows it, without its help, its [shared] and its colon
  const fieldName = (field) => {
    const el = field.querySelector(".scEditorFieldLabel");
    return el ? [...el.childNodes].filter((n) => !(n.nodeType === 1 && n.matches("a, button, .scEditorFieldLabelAdministrator"))).map((n) => n.textContent).join("").split(/ - |:/)[0].trim() : "";
  };
  const fieldsOf = (doc) => [...doc.querySelectorAll(FIELD)].filter((f) => label(f));
  // the typed letters in that order, not necessarily together: "qagk" finds QA Automated GreeneKing, "vid" VenueId
  const fuzzy = (t, q) => {
    let i = 0;
    for (const c of t.toLowerCase()) if (c === q[i]) i++;
    return i >= q.length;
  };
  // a tree item by its name or its template's, a field by its label or its type
  const hit = (s, el, tree, q) => [tree ? text(el) : label(el), s.extra.get(el) || ""].some((t) => fuzzy(t, q));
  const typesText = (el) => el.isContentEditable || /^(TEXTAREA|SELECT|IFRAME)$/.test(el.tagName) || (el.tagName === "INPUT" && !KEYS.test(el.type));
  const mark = (el, attr, on) => on !== el.hasAttribute(attr) && el.toggleAttribute(attr, on);
  const unmark = (part) => {
    for (const el of part.querySelectorAll(MARKED)) for (const m of MARKS) el.removeAttribute(m);
  };
  // what takes text in a field (a rich text field's links come first), else the first thing that takes focus
  const control = (field) => {
    const first = (sel) => [...field.querySelectorAll(sel)].find((el) => !el.disabled && el.type !== "hidden");
    return first('input, textarea, select, iframe, [contenteditable="true"]') || first("a[href], button, [tabindex]");
  };

  // which search a key starts, from where focus is, or where the last click was when focus is nowhere
  function modeFor(s, target, doc) {
    if (typesText(target)) return null;
    if (target.closest(NODE) || target.closest(TREE)) return "tree";
    if (target.closest(EDITOR)) return "fields";
    return target === doc.body || target === doc.documentElement ? s.region : null;
  }

  // a search by typing is over: everything back, but for what the boxes' phrases still leave out
  function end(doc) {
    const s = searches.get(doc);
    if (!s || !s.mode) return;
    s.mode = null;
    s.query = "";
    s.at = null;
    unmark(doc);
    s.tree?.removeAttribute(SEARCHING);
    s.panel.hidden = true;
    sticky(s, doc);
  }

  // the tree items the search covers: the ones shown as it started (loaded, and not kept hidden by Sitecore)
  const nodes = (s) => s.items.filter((a) => a.isConnected);

  // a Sitecore dialog's page, asked once
  function page(doc, control, q) {
    const url = `${doc.location.origin}/sitecore/shell/default.aspx?xmlcontrol=${control}&${new URLSearchParams(q)}`;
    if (!pages.has(url)) {
      const ask = fetch(url, { credentials: "include" })
        .then((r) => (r.ok ? r.text() : Promise.reject(new Error(r.status))))
        .then((html) => new DOMParser().parseFromString(html, "text/html"));
      ask.catch(() => pages.delete(url));
      pages.set(url, ask);
    }
    return pages.get(url);
  }

  // the item in the editor (sitecore://master/{ID}?lang=en&ver=1), or just the database the tree shows
  const current = (doc) => {
    const m = /^sitecore:\/\/(\w+)\/(\{[^}]+\})\?lang=([^&]+)/.exec(doc.getElementById("__CurrentItem")?.value || "");
    return m ? { db: m[1], id: m[2], lang: m[3] } : { db: "master" };
  };

  // an item's template, from the Change Template dialog's "Sample/Sample Item - {ID}"
  const templateOf = (doc, db, id) =>
    page(doc, "ChangeTemplate", { id, db }).then((p) => {
      const m = /^(.*) - (\{[0-9A-F-]{36}\})$/i.exec(text(p.getElementById("OldTemplateName")));
      return m && { name: m[1].split("/").pop(), id: m[2] };
    });

  // a template's field types by field ID and by name: its own from the Template Builder, its bases' from the
  // Inheritance tab ("__Display name - Single-Line Text")
  function fieldTypes(doc, item, tid) {
    const q = { id: tid, la: item.lang, language: item.lang, vs: 1, version: 1, database: item.db, readonly: 0, db: item.db };
    return Promise.all([page(doc, "TemplateBuilder", q).catch(() => null), page(doc, "TemplateInheritance", q).catch(() => null)]).then(([own, bases]) => {
      const ids = new Map(), names = new Map();
      const add = (id, name, type) => {
        if (!type) return;
        ids.set(id.toUpperCase(), type);
        names.set(name.replace(/^__/, "").toLowerCase(), type);
      };
      for (const i of own ? own.querySelectorAll('input[id$="_field_id"]') : []) {
        const row = i.id.slice(0, -"_id".length);
        const type = own.getElementById(`${row}_type`);
        add(i.value, own.getElementById(`${row}_name`)?.value || "", (type?.querySelector("option[selected]") || type)?.value);
      }
      for (const a of bases ? bases.querySelectorAll("a.scField") : []) {
        const id = /\{[0-9A-F-]{36}\}/i.exec(a.getAttribute("onclick") || "");
        const t = text(a), cut = t.lastIndexOf(" - ");
        if (id && cut > 0) add(id[0], t.slice(0, cut), t.slice(cut + 3));
      }
      return { ids, names };
    });
  }

  // run the searches again when answers land, once for a burst of them
  function refresh(s, doc) {
    if (s.again) return;
    s.again = doc.defaultView.setTimeout(() => {
      s.again = 0;
      if (s.mode && s.query) show(s, doc, 0);
      sticky(s, doc);
    }, 50);
  }

  // what a search also matches, asked once for each tree item (its template's name) and each field (its type) a
  // search covers; the fields' controls name their field's ID (fld=), and the ones that do not (dates, tree lists) go
  // by the field's name
  function learn(s, doc, mode, all) {
    const fresh = all.filter((el) => !s.asked.has(el));
    if (!fresh.length) return;
    for (const el of fresh) s.asked.add(el);
    const item = current(doc);
    if (mode === "tree") {
      s.queue.push(...fresh);
      const next = () => {
        const a = s.queue.shift();
        // no search of the tree any more: the rest wait for the next one
        if (!a || !(s.mode === "tree" || s.filters.tree)) {
          for (const el of s.queue.splice(0).concat(a || [])) s.asked.delete(el);
          return void s.workers--;
        }
        const id = a.id.slice("Tree_Node_".length).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "{$1-$2-$3-$4-$5}");
        templateOf(doc, item.db, id)
          .then((t) => {
            if (!t) return;
            s.extra.set(a, t.name);
            refresh(s, doc);
          }, () => {})
          .then(next);
      };
      // four at a time, in tree order; nearest-first if long trees fill in too slowly
      while (s.workers < 4 && s.queue.length) {
        s.workers++;
        next();
      }
      return;
    }
    if (!item.id) return;
    templateOf(doc, item.db, item.id)
      .then((t) => t && fieldTypes(doc, item, t.id))
      .then((types) => {
        if (!types) return;
        for (const f of fresh) {
          const id = /fld=(\{[0-9A-F-]{36}\})/i.exec(f.innerHTML);
          const type = (id && types.ids.get(id[1].toUpperCase())) || types.names.get(fieldName(f).toLowerCase());
          if (type) s.extra.set(f, type);
        }
        refresh(s, doc);
      }, () => {});
  }

  // the match to show: the one shown while it still matches (step 0), else the next one, or the previous one (step
  // -1), from it in the whole list, so the order holds while the list narrows, and round again from its end
  function pick(all, matches, from, step) {
    if (!step && matches.includes(from)) return from;
    const order = step < 0 ? [...all].reverse() : all;
    const i = order.indexOf(from); // -1 for none: from the top
    return [...order.slice(i + 1), ...order.slice(0, i + 1)].find((el) => matches.includes(el)) || null;
  }

  // narrow the tree to the matches and the items above them; with none, to the item with focus and its path, faded,
  // since a hidden item loses focus and that would end a search by typing
  function narrowTree(tree, items, matches, at) {
    const keep = new Set();
    for (const a of matches.length ? matches : [at].filter(Boolean)) for (let row = a.closest(ROW); row && tree.contains(row); row = row.parentElement.closest(ROW)) keep.add(row);
    for (const a of items) {
      const row = a.closest(ROW);
      mark(row, HIDE, !keep.has(row));
      mark(a, PATH, keep.has(row) && !matches.includes(a));
    }
  }

  // narrow the editor to the sections with matches, opening the closed ones, and to the matching fields in them
  function narrowFields(doc, all, matches) {
    for (const caption of doc.querySelectorAll(CAPTION)) {
      const panel = caption.nextElementSibling;
      if (!panel) continue;
      const fields = all.filter((f) => panel.contains(f));
      const any = fields.some((f) => matches.includes(f));
      mark(caption, HIDE, !any);
      mark(panel, HIDE, !any);
      mark(panel, OPEN, any && caption.classList.contains("scEditorSectionCaptionCollapsed"));
      for (const f of fields) mark(f, HIDE, any && !matches.includes(f));
    }
  }

  // a box's phrase: its part stays narrowed to what matches for as long as the phrase is there, the items and fields
  // that arrive later too (a closed tree item's children are not in the page, so every item there is one to search);
  // the box says which match it shows (the one from before, or the next or previous one for a step) of how many, and
  // names it for a screen reader; the match is outlined while the keys are the box's
  function filter(s, doc, mode, step) {
    if (s.mode === mode) return null; // a search by typing has the part
    const tree = mode === "tree";
    const part = doc.querySelector(tree ? ".scContentTree" : EDITOR);
    if (!part) return null;
    const q = s.filters[mode].toLowerCase();
    let count = "", name = "", at = null;
    if (!q) unmark(part);
    else {
      // the items showing, and the ones only this search hides
      const all = tree ? [...part.querySelectorAll(NODE)].filter((a) => shown(a) || (a.closest(`[${HIDE}]`) && !a.closest('[style*="display:none"], [style*="display: none"]'))) : fieldsOf(doc);
      learn(s, doc, mode, all);
      const matches = all.filter((el) => hit(s, el, tree, q));
      if (tree) narrowTree(part, all, matches, null);
      else narrowFields(doc, all, matches);
      at = pick(all, matches, s.cur[mode], step || 0);
      const mine = !!doc.activeElement && doc.activeElement.matches(`${BOX}[data-sct-find="${mode}"] > input`);
      for (const el of all) mark(el, AT, mine && el === at);
      count = at ? `${matches.indexOf(at) + 1} of ${matches.length}` : "No match";
      if (mine && at) name = `${tree ? text(at) : fieldName(at)} · `;
    }
    s.cur[mode] = at;
    for (const el of doc.querySelectorAll(`${BOX}[data-sct-find="${mode}"] > span`)) {
      if (el.textContent === name + count) continue;
      const said = doc.createElement("i"); // the match's name, for a screen reader only
      said.textContent = name;
      el.replaceChildren(said, count);
    }
    return at;
  }
  const sticky = (s, doc) => {
    filter(s, doc, "tree");
    filter(s, doc, "fields");
  };

  // narrow to the matches and show one: the current one if it still matches, else the next one (step 0), or the next
  // or previous one from it (step 1 or -1)
  function show(s, doc, step) {
    const tree = s.mode === "tree";
    const all = tree ? nodes(s) : fieldsOf(doc);
    learn(s, doc, s.mode, all);
    const q = s.query.toLowerCase();
    const matches = all.filter((el) => hit(s, el, tree, q));
    if (tree) narrowTree(s.tree, all, matches, s.at);
    else narrowFields(doc, all, matches);
    const from = s.at;
    const at = pick(all, matches, from, step);
    s.at = at || from;
    if (at && tree && doc.activeElement !== at) at.focus();
    if (!tree) for (const f of all) mark(f, AT, f === at);
    // focus scrolls only when it moves, and a field takes no focus
    if (at) at.scrollIntoView({ block: "nearest" });
    const count = matches.length ? `${matches.indexOf(at) + 1} of ${matches.length} · Tab for the next · Enter to go there` : "No match";
    // the field shown, and its type or the item's template
    const name = (at && !tree ? `${fieldName(at)} · ` : "") + (at && s.extra.has(at) ? `${s.extra.get(at)} · ` : "");
    // in the part searched, at its foot, or at its head while the match is down there
    const box = (tree ? s.tree.closest(".scContentTreeContainer") || s.tree : doc.querySelector(EDITOR) || doc.body).getBoundingClientRect();
    const win = doc.defaultView;
    const low = !!at && at.getBoundingClientRect().bottom > Math.min(box.bottom, win.innerHeight) - 48;
    s.panel.style.left = `${Math.round(box.left + 8)}px`;
    s.panel.style.top = low ? `${Math.round(Math.max(box.top, 0) + 8)}px` : "";
    s.panel.style.bottom = low ? "" : `${Math.round(Math.max(win.innerHeight - box.bottom, 0) + 8)}px`;
    s.panel.firstChild.textContent = s.query;
    s.panel.lastChild.textContent = name + count;
    s.panel.hidden = false;
    if (tree) s.tree.setAttribute(SEARCHING, "");
  }

  // a field picked: its section opened as Sitecore opens it (its navigator clicks the section's glyph, which also
  // keeps it open for this user), the field in the middle of the view, the cursor in it unless it is there already
  function reveal(doc, field) {
    const panel = field.closest(SECTION) || [...doc.querySelectorAll(CAPTION)].map((c) => c.nextElementSibling).find((p) => p && p.contains(field));
    const caption = panel && panel.previousElementSibling;
    if (caption && caption.classList.contains("scEditorSectionCaptionCollapsed")) (caption.querySelector(".scEditorSectionCaptionGlyph") || caption).click();
    const to = control(field);
    // after Sitecore's slide open, a tenth of a second
    doc.defaultView.setTimeout(() => {
      field.scrollIntoView({ block: "center" });
      if (to && !field.contains(doc.activeElement)) to.focus({ preventScroll: true });
    }, 150);
  }

  // Enter on a field, or a click on it: everything back, and the field picked
  function goToField(doc, field) {
    end(doc);
    reveal(doc, field);
  }

  function fold(el) {
    el.querySelector("input").value = "";
    el.removeAttribute("data-open");
    el.firstChild.setAttribute("aria-expanded", "false");
  }

  // a box's X, or Escape in it: the phrase goes, everything shows again and the box folds back to its magnifier; a
  // field worked in meanwhile is picked, as after a search by typing, and the tree comes back around the open item
  function close(s, doc, el) {
    const mode = el.getAttribute("data-sct-find");
    const within = el.contains(doc.activeElement);
    fold(el);
    s.filters[mode] = "";
    filter(s, doc, mode);
    if (mode === "fields") {
      const field = s.picked;
      s.picked = null;
      if (field && field.isConnected) return reveal(doc, field);
    } else {
      const active = doc.querySelector(".scContentTree .scContentTreeNodeActive");
      if (active) {
        active.focus({ preventScroll: true });
        return active.scrollIntoView({ block: "center" });
      }
    }
    if (within) el.firstChild.focus();
  }

  function makeBox(ctx, s, mode) {
    const { doc } = ctx;
    const el = ctx.own(doc.createElement(BOX));
    el.setAttribute("data-sct-find", mode);
    // scIgnoreModified, as on Sitecore's own search box: a phrase typed does not make the item a changed one
    el.innerHTML = `<button type="button" aria-expanded="false">${FIND}</button><input type="text" class="scIgnoreModified" autocomplete="off" spellcheck="false"><span role="status"></span><button type="button">${CLOSE}</button>`;
    const [toggle, input, , x] = el.children;
    for (const c of [toggle, input]) c.setAttribute("aria-label", LABELS[mode]);
    toggle.title = input.placeholder = LABELS[mode];
    x.title = "Close the filter";
    x.setAttribute("aria-label", x.title);
    const open = () => {
      el.setAttribute("data-open", "");
      toggle.setAttribute("aria-expanded", "true");
    };
    toggle.addEventListener("click", () => {
      open();
      input.focus();
    });
    x.addEventListener("click", () => close(s, doc, el));
    // the match shown, in view
    const go = (step) => {
      const at = filter(s, doc, mode, step);
      if (at) at.scrollIntoView({ block: "nearest" });
    };
    input.addEventListener("input", () => {
      s.filters[mode] = input.value.trim();
      go(0);
    });
    // the match is outlined while the keys are the box's
    for (const type of ["focus", "blur"]) input.addEventListener(type, () => filter(s, doc, mode));
    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape") return close(s, doc, el);
      const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
      if (!step && e.key !== "Enter") return;
      e.preventDefault(); // Enter would send Sitecore's form
      if (step) return go(step);
      // Enter picks the match shown, and the phrase stays: the field as a search by typing picks it, the tree item
      // opened as a click opens it, with focus on it
      const at = s.cur[mode];
      if (!at || !at.isConnected) return;
      if (mode === "fields") return reveal(doc, at);
      at.click();
      at.focus({ preventScroll: true });
      at.scrollIntoView({ block: "center" });
    });
    // the editor draws its tab bar again with every item: the phrase stays
    if (s.filters[mode]) {
      input.value = s.filters[mode];
      open();
    }
    return el;
  }

  function onKey(e) {
    const doc = e.target.ownerDocument || e.target;
    const s = searches.get(doc);
    if (!s || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.key === "Shift" || e.key === "CapsLock") return;
    if (!s.mode) {
      const node = e.target.nodeType === 1 && e.target.closest(NODE);
      // in a tree its box has narrowed, Down and Up go from one match to the next, past the faded paths
      if (node && s.filters.tree && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
        const rows = [...doc.querySelectorAll(NODE)].filter(shown);
        const to = pick(rows, rows.filter((a) => !a.hasAttribute(PATH)), node, e.key === "ArrowDown" ? 1 : -1);
        if (to) to.focus();
        if (to) s.cur.tree = to;
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      // a letter starts a search; Space, Delete and the rest stay Sitecore's
      if (e.key.length !== 1 || e.key === " ") return;
      const mode = e.target.nodeType === 1 && modeFor(s, e.target, doc);
      if (!mode) return;
      // in a part its box has narrowed, the letter joins the box's phrase
      if (s.filters[mode]) {
        const input = [...doc.querySelectorAll(`${BOX}[data-sct-find="${mode}"] input`)].find(shown);
        if (input) {
          input.focus();
          input.setSelectionRange(input.value.length, input.value.length);
        }
        return;
      }
      s.mode = mode;
      s.tree = mode === "tree" ? (e.target.closest(".scContentTree") || doc.querySelector(".scContentTree")) : null;
      if (mode === "tree" && !s.tree) return (s.mode = null);
      s.at = mode === "tree" ? e.target.closest(NODE) || s.tree.querySelector(".scContentTreeNodeActive") : null;
      s.items = mode === "tree" ? [...s.tree.querySelectorAll(NODE)].filter(shown) : [];
    }
    let step = 0;
    if (e.key.length === 1) s.query += e.key;
    else if (e.key === "Backspace" || e.key === "Delete") s.query = s.query.slice(0, -1);
    else if (e.key === "Tab") step = e.shiftKey ? -1 : 1;
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") step = e.key === "ArrowUp" ? -1 : 1;
    else if (e.key === "Escape") s.query = "";
    else if (e.key === "Enter") {
      const at = s.at;
      const field = s.mode === "fields" && at && at.hasAttribute(AT);
      if (s.mode === "fields") e.preventDefault();
      if (field) return goToField(doc, at);
      end(doc);
      // a tree item opens, as Enter always does, in the middle of the tree
      if (at && s.tree && s.tree.contains(at)) at.scrollIntoView({ block: "center" });
      return;
    } else return end(doc); // Left, Right and the rest: everything back, and the key works
    // before Sitecore's handler on the tree, which would delete the item on Delete
    e.preventDefault();
    e.stopPropagation();
    if (s.query) show(s, doc, step);
    else end(doc);
  }

  // where a click was, for the keys that follow it; a click ends a search, one on a tree item or among the fields
  // found once it has landed there (everything coming back first would move something else under the pointer)
  function onPointer(e) {
    const doc = e.target.ownerDocument || e.target;
    const s = searches.get(doc);
    if (!s || e.target.nodeType !== 1) return;
    s.region = e.target.closest(TREE) ? "tree" : e.target.closest(EDITOR) ? "fields" : null;
    s.pressed = s.mode === "tree" ? !!e.target.closest(ROW) : s.mode === "fields" && !!e.target.closest(`${FIELD}, ${SECTION}`);
    if (!s.pressed) end(doc);
  }

  // the item clicked opens, as Sitecore opens it, and the tree comes back with it in the middle, as after Enter; the
  // field clicked, or the one shown when the click was beside the fields, is picked as Enter picks it
  function onClick(e) {
    const doc = e.target.ownerDocument || e.target;
    const s = searches.get(doc);
    if (!s || !s.mode || !s.pressed || e.target.nodeType !== 1) return;
    const win = doc.defaultView;
    if (s.mode === "fields") {
      s.pressed = false;
      const field = e.target.closest(FIELD) || s.at;
      return void win.setTimeout(() => (field && field.isConnected ? goToField(doc, field) : end(doc)), 0);
    }
    const row = e.target.closest(ROW);
    if (!row) return;
    s.pressed = false;
    const at = row.querySelector(NODE);
    win.setTimeout(() => {
      end(doc);
      if (at) at.scrollIntoView({ block: "center" });
    }, 0);
  }

  function onFocusOut(e) {
    const doc = e.target.ownerDocument;
    const s = searches.get(doc);
    const to = e.relatedTarget;
    // a press on a tree item's glyph leaves focus nowhere; its click ends the search
    if (s && s.mode === "tree" && !s.pressed && !(to && to.closest && to.closest(NODE))) end(doc);
  }

  // the field worked in while the fields' box narrows them, for when the box closes
  function onFocusIn(e) {
    const s = searches.get(e.target.ownerDocument);
    const field = s && s.filters.fields && e.target.closest && e.target.closest(FIELD);
    if (field) s.picked = field;
  }

  // a click into a field's frame (a rich text field's) is one the page never hears: its window loses focus to the frame
  function onFrame(doc) {
    const s = searches.get(doc);
    const frame = doc.activeElement;
    const field = s && frame && frame.localName === "iframe" && frame.closest(FIELD);
    if (!field) return;
    if (s.mode === "fields") goToField(doc, field);
    else if (s.filters.fields) s.picked = field;
  }

  SCT.registerAid("tree-keys", {
    css: `[${HIDE}]{display:none!important}
[${OPEN}]{display:revert!important;height:auto!important}
[${PATH}]{opacity:.5}
[${SEARCHING}] a:focus,[${AT}]{outline:2px solid var(--sct-accent,Highlight);outline-offset:1px}
sct-tree-find{position:fixed;z-index:2147483646;display:flex;gap:8px;align-items:baseline;max-width:calc(100vw - 32px);padding:4px 8px;border:1px solid color-mix(in srgb,CanvasText 30%,transparent);border-radius:4px;background:Canvas;color:CanvasText;font:12px/1.4 system-ui,sans-serif;box-shadow:0 2px 8px rgb(0 0 0/.2);pointer-events:none}
sct-tree-find[hidden]{display:none}
sct-tree-find>b{font-weight:600;white-space:pre}
sct-tree-find>span{opacity:.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
${SCT.important(`[${HOST}]{display:flex;flex-direction:column}
[${HOST}]>.scContentTree{flex:1 1 auto;min-height:0}
${BOX}{display:inline-flex;align-items:center;box-sizing:border-box;position:relative;height:var(--sct-find-h,24px);margin:-8px 8px -8px 0;border:1px solid transparent;border-radius:999px;vertical-align:middle;font:inherit;line-height:1;white-space:nowrap}
${BOX}>button{all:unset;box-sizing:border-box;flex:none;display:grid;place-items:center;height:100%;aspect-ratio:1;border-radius:50%;color:inherit;cursor:pointer}
${BOX}>button:hover{background:color-mix(in srgb,currentColor 14%,transparent)}
${BOX}>button:focus-visible{outline:2px solid var(--sct-accent,Highlight);outline-offset:-2px}
${BOX} svg{display:block;pointer-events:none}
${BOX}>input{all:unset;box-sizing:border-box;flex:1 1 auto;width:0;min-width:0;height:100%;font:inherit;color:inherit;text-align:start;cursor:text;visibility:hidden;transition:width .15s ease}
${BOX}>input::placeholder{color:inherit;opacity:.55}
${BOX}>span{padding:0 4px;font-size:11px;opacity:.7}
${BOX}>span>i{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
${BOX}:not([data-open])>:is(span,span+button),${BOX}>span:empty{display:none}
${BOX}[data-open]{border-color:color-mix(in srgb,currentColor 35%,transparent);background:color-mix(in srgb,currentColor 7%,transparent)}
${BOX}[data-open]:focus-within{border-color:var(--sct-accent,Highlight)}
${BOX}[data-open]>input{width:11em;padding:0 2px;visibility:visible}
${BOX}[data-sct-find=tree]{z-index:2;flex:none;align-self:flex-end;margin:3px calc(3px + var(--sct-find-bar,0px)) -27px 0}
${BOX}[data-sct-find=tree][data-open]{align-self:stretch;margin:4px 6px}`)}`,
    apply(ctx) {
      const { doc } = ctx;
      if (!doc.body) return;
      let s = searches.get(doc);
      if (!s) {
        const panel = ctx.own(doc.createElement("sct-tree-find"));
        panel.hidden = true;
        panel.setAttribute("role", "status"); // read out: the field shown, the count, or No match
        panel.append(doc.createElement("b"), doc.createElement("span"));
        doc.body.append(panel);
        s = { mode: null, query: "", at: null, region: null, panel, tree: null, items: [], filters: { tree: "", fields: "" }, cur: { tree: null, fields: null }, picked: null, extra: new WeakMap(), asked: new WeakSet(), queue: [], workers: 0, again: 0, pressed: false };
        searches.set(doc, s);
        ctx.listen(doc, "keydown", onKey, true);
        ctx.listen(doc, "pointerdown", onPointer, true);
        ctx.listen(doc, "click", onClick, true);
        ctx.listen(doc, "focusout", onFocusOut);
        ctx.listen(doc, "focusin", onFocusIn);
        ctx.listen(doc.defaultView, "blur", () => doc.defaultView.setTimeout(() => onFrame(doc), 0));
      }
      // the boxes, each in the colour of the text beside it, whatever the theme: the editor's as tall as the tab
      // bar's buttons and before them all, the tree's clear of the tree's scrollbar
      for (const nav of doc.querySelectorAll(".scEditorTabControls #ContentEditorNavigator")) {
        const bar = nav.parentElement;
        const el = bar.querySelector(`:scope > ${BOX}`) || bar.insertBefore(makeBox(ctx, s, "fields"), bar.firstChild);
        // level with the buttons: a box in a line of text sits where the line puts it, and its margins keep it from
        // making the line taller
        const r = nav.getBoundingClientRect();
        if (r.height) {
          el.style.setProperty("--sct-find-h", `${r.height}px`);
          el.style.top = `${(parseFloat(el.style.top) || 0) + r.top - el.getBoundingClientRect().top}px`;
        }
        el.style.color = doc.defaultView.getComputedStyle(nav).color;
      }
      const tree = doc.querySelector(".scContentTreeContainer > .scContentTree");
      if (tree) {
        const host = tree.parentElement;
        if (!host.hasAttribute(HOST)) ctx.setAttr(host, HOST, "");
        const el = host.querySelector(`:scope > ${BOX}`) || host.insertBefore(makeBox(ctx, s, "tree"), tree);
        el.style.setProperty("--sct-find-bar", `${tree.offsetWidth - tree.clientWidth}px`);
        const node = tree.querySelector(`${NODE}:not(.scContentTreeNodeActive)`) || tree.querySelector(NODE);
        if (node) el.style.color = doc.defaultView.getComputedStyle(node).color;
      }
      sticky(s, doc);
    },
    revert(ctx) {
      const s = searches.get(ctx.doc);
      end(ctx.doc);
      if (s) s.filters = { tree: "", fields: "" };
      unmark(ctx.doc);
      searches.delete(ctx.doc);
    },
  });
})(globalThis);
