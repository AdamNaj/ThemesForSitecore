// Item info: a small panel at the right of the Content Editor's item header. Two chips say when the item's version was
// last modified and by whom (the user name without its domain), and which version in this language is live in the web
// database against what the next publish would put there: up to date, edited since it was published, a newer version
// still in workflow or ready to publish, or the item or a version held back by its publishing settings (and live content
// the next publish takes down); with the Sitecore module deployed or Sitecore PowerShell Extensions installed, a small
// icon left of the Modified pill says whether the item is stored in the items as resources files, the database, or both
// (a database copy hiding the resource item, in amber), in its tooltip; Copy puts the item's or its template's name, path or ID on the clipboard, and Navigate
// opens its template, or one of the templates that template inherits from (Sitecore's own, under
// /sitecore/templates/System, left out), and, for an item with a page on the website, that page in a new tab: at the
// site's own address with the Sitecore module deployed, else by its ID on this server.
// Nothing here holds up the editor: the chips fill in once the browser is idle, from the version list Sitecore shows
// under the ribbon's version button (Gallery.Versions, once for the content database and once for web), the item's
// Publishing Settings dialog opened read-only (SetPublishing), and, when web lacks the version that would go live, the
// Review tab's workflow menu for it (Gallery.WorkflowEdit). Navigate reads the
// template's Inheritance tab (TemplateInheritance) the first time it opens. Copy reads Quick Info, already in the page;
// without Quick Info (switched off in the Application Options) there is no template to copy or open.
// The pill says how long ago; its tooltip has Sitecore's own text for the date, in the user's format and the server's time.
// ponytail: a template's inheritance is kept for the page's life; a base template changed meanwhile shows on reload
(function (root) {
  const SCT = (root.SCT = root.SCT || {});

  const HEADER = ".scEditorHeader";
  const SYSTEM = /^\/sitecore\/templates\/system\//i;
  const svg = (paths) => `<svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
  const ICONS = {
    clock: svg('<circle cx="7" cy="7" r="5.5"/><path d="M7 4v3.2l2 1.3"/>'),
    globe: svg('<circle cx="7" cy="7" r="5.5"/><path d="M1.5 7h11M7 1.5C5.2 3.1 4.4 5 4.4 7s.8 3.9 2.6 5.5M7 1.5c1.8 1.6 2.6 3.5 2.6 5.5S8.8 10.9 7 12.5"/>'),
    globeOff: svg('<circle cx="7" cy="7" r="5.5"/><path d="M1.5 7h11M7 1.5C5.2 3.1 4.4 5 4.4 7s.8 3.9 2.6 5.5M7 1.5c1.8 1.6 2.6 3.5 2.6 5.5S8.8 10.9 7 12.5M1.5 1.5l11 11"/>'),
    copy: svg('<rect x="4.5" y="4.5" width="8" height="8" rx="1.5"/><path d="M9.5 4.5V3A1.5 1.5 0 0 0 8 1.5H3A1.5 1.5 0 0 0 1.5 3v5A1.5 1.5 0 0 0 3 9.5h1.5"/>'),
    template: svg('<rect x="5" y="1.5" width="4" height="3" rx=".5"/><rect x="1.5" y="9.5" width="4" height="3" rx=".5"/><rect x="8.5" y="9.5" width="4" height="3" rx=".5"/><path d="M7 4.5V7M3.5 9.5V7h7v2.5"/>'),
    flow: svg('<circle cx="3" cy="3" r="1.5"/><circle cx="11" cy="11" r="1.5"/><path d="M4.5 3H9a2 2 0 0 1 0 4H5a2 2 0 0 0 0 4h4.5"/>'),
    ready: svg('<path d="M7 9.5V2.5M4.5 5L7 2.5 9.5 5M2.5 9.5v2h9v-2"/>'),
    edited: svg('<path d="M9.5 2.5l2 2-6.5 6.5-2.7.7.7-2.7z"/>'),
    gone: svg('<path d="M7 1.8l5.6 9.7H1.4z"/><path d="M7 5.5v2.6M7 10v.01"/>'),
    ban: svg('<circle cx="7" cy="7" r="5.5"/><path d="M3.1 3.1l7.8 7.8"/>'),
    calendar: svg('<rect x="1.5" y="2.5" width="11" height="10" rx="1.5"/><path d="M1.5 5.5h11M4.5 1.5v2M9.5 1.5v2"/>'),
    hidden: svg('<path d="M1.5 7S3.5 3 7 3s5.5 4 5.5 4-2 4-5.5 4S1.5 7 1.5 7z"/><circle cx="7" cy="7" r="1.8"/><path d="M2 2l10 10"/>'),
    takedown: svg('<path d="M7 1.5v7M4.5 6L7 8.5 9.5 6M2.5 12h9"/>'),
    back: svg('<path d="M5 3.5L2.5 6 5 8.5"/><path d="M2.5 6H9a3 3 0 0 1 0 6H6"/>'),
    sql: svg('<ellipse cx="7" cy="3.5" rx="4.5" ry="2"/><path d="M2.5 3.5v7c0 1.1 2 2 4.5 2s4.5-.9 4.5-2v-7M2.5 7c0 1.1 2 2 4.5 2s4.5-.9 4.5-2"/>'),
    resource: svg('<path d="M3 1.5h5l3 3v8H3z"/><path d="M8 1.5v3h3M5 7.5h4M5 10h4"/>'),
    check: svg('<path d="M2.8 7.4l2.7 2.7 5.7-5.9"/>'),
    field: svg('<rect x="1.5" y="4" width="11" height="6" rx="1.5"/><path d="M4.5 5.8v2.4"/>'),
    reset: svg('<path d="M2.2 2.8v3h3"/><path d="M2.6 5.6a4.8 4.8 0 1 1 .2 3.4"/>'),
    down: '<svg viewBox="0 0 10 10" width="9" height="9" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 3.5l3 3 3-3"/></svg>',
  };
  const inheritance = new Map(); // template ID -> Promise of [{ id, name, folder, depth }]
  let loading = null; // the chips' requests for the newest header, aborted when another item opens
  let serial = 0;

  // A date from Sitecore's text for it: 4/19/2026 6:21 PM (month first, as en-US writes it with AM/PM), 19/04/2026 18:21
  // or 19.04.2026 18:21 (day first), 2026-04-19 18:21, each with or without its time. Null for anything else.
  // ponytail: the server's time zone is taken to be the browser's; a server hours behind reads hours too recent, and a
  // date with no time and slashes is read month first
  function when(text) {
    let m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?: (\d{1,2}):(\d{2})(?::\d{2})? ?([AP]M))?$/i.exec(text);
    if (m) return new Date(+m[3], m[1] - 1, +m[2], m[4] ? (m[4] % 12) + (/p/i.test(m[6]) ? 12 : 0) : 0, +(m[5] || 0));
    if ((m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})(?: (\d{1,2}):(\d{2}))?/.exec(text))) return new Date(+m[3], m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0));
    if ((m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(text))) return new Date(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
    return null;
  }

  // "2 hours ago" from Sitecore's text for a date; null for a date in the future (the server's clock or time zone is not
  // the browser's), so the pill shows Sitecore's text instead
  function ago(text) {
    const d = when(text);
    const s = d ? (Date.now() - d) / 1000 : NaN;
    if (!(s > -120)) return null;
    if (s < 60) return "just now";
    const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
    for (const [unit, size, next] of [["minute", 60, 60], ["hour", 3600, 24], ["day", 86400, 30], ["month", 2592000, 12]]) {
      if (s < size * next) return rtf.format(-Math.floor(s / size), unit);
    }
    return rtf.format(-Math.floor(s / 31536000), "year");
  }

  const last = (path) => path.slice(path.lastIndexOf("/") + 1);
  const url = (doc, control, q) => `${doc.location.origin}/sitecore/shell/default.aspx?xmlcontrol=${control}&${new URLSearchParams(q)}`;

  // the item in the editor: sitecore://master/{ID}?lang=en&ver=1
  function current(doc) {
    const m = /^sitecore:\/\/(\w+)\/(\{[^}]+\})\?lang=([^&]+)&ver=(\d+)/.exec(doc.getElementById("__CurrentItem")?.value || "");
    return m && { db: m[1], id: m[2], lang: m[3], ver: m[4] };
  }

  // names, paths and IDs, from Quick Info
  function facts(doc, item) {
    const info = doc.querySelector(".scEditorQuickInfo");
    if (!info) return null;
    const path = [...info.querySelectorAll("input")].map((i) => i.value).find((v) => v.startsWith("/sitecore/")) || "";
    const link = info.querySelector('a[onclick*="edittemplate"]');
    const tpath = link ? link.textContent.trim() : "";
    const tid = link?.parentNode.querySelector("input")?.value || "";
    return { name: last(path), path, id: item.id, tname: last(tpath), tpath, tid };
  }

  async function gallery(doc, item, db, signal) {
    const r = await fetch(url(doc, "Gallery.Versions", { id: item.id, la: item.lang, vs: item.ver, db }), { credentials: "include", signal });
    const page = new DOMParser().parseFromString(await r.text(), "text/html");
    if (!r.ok || !page.querySelector('form[action*="Gallery.Versions"]')) throw new Error("not the version list");
    // a row per version: "1." then "Modified <b>date</b> by <b>user</b>."
    return [...page.querySelectorAll("tr")].map((tr) => {
      const b = tr.querySelectorAll("b");
      return b.length === 2 && { ver: (/^(\d+)\./.exec(tr.textContent.trim()) || [])[1], date: b[0].textContent.trim(), user: b[1].textContent.trim() };
    }).filter(Boolean);
  }

  // A version's workflow and state, from the menu under the Review tab's workflow button: "The item is in the <b>Draft</b>
  // state<br>in the <b>Sample Workflow</b> workflow.", a lock after a double break, then Edit and the state's commands.
  // ponytail: Sitecore names no final state here; one with no commands (Sample Workflow's Approved) is taken as final,
  // so a final state with commands of its own reads as still in workflow
  function flowOf(page) {
    const text = page.querySelector("div.scMenuItem");
    if (!text) return { workflow: null }; // a template without the Workflow field
    const [about, lock] = text.innerHTML.split(/<br\s*\/?>\s*<br\s*\/?>/i);
    const box = page.createElement("div");
    box.innerHTML = about; // an inert parsed page: nothing in it runs
    const b = [...box.querySelectorAll("b")].map((x) => x.textContent.trim());
    if (b.length < 2) return { workflow: b[0] || null, state: null };
    // a lock can hide the commands, so a locked version is never taken as final
    return { workflow: b[1], state: b[0], final: lock === undefined && !page.querySelector('[onclick*="item:workflow("]') };
  }

  async function workflow(doc, item, ver, signal) {
    const r = await fetch(url(doc, "Gallery.WorkflowEdit", { id: item.id, la: item.lang, vs: ver, db: item.db }), { credentials: "include", signal });
    const page = new DOMParser().parseFromString(await r.text(), "text/html");
    if (!r.ok || !page.querySelector('form[action*="Gallery.WorkflowEdit"]')) throw new Error("not the workflow menu");
    return flowOf(page);
  }

  // The item's publishing restrictions, from its Publishing Settings dialog (Publish tab, Change) opened read-only: the
  // item's Publishable box and dates, each version's, and the publishing targets ticked (none ticked: every target).
  // Dates are Sitecore's text for them, in the user's format and the server's time.
  function rulesOf(page) {
    const value = (id) => page.getElementById(id)?.getAttribute("value") || "";
    const date = (id) => {
      const text = [value(`${id}_date`), value(`${id}_time`)].filter(Boolean).join(" ");
      const at = text && when(text);
      return at ? { text, at } : null;
    };
    const versions = {};
    for (const box of page.querySelectorAll('input[id^="hide_"]')) {
      const v = box.id.slice(5);
      versions[v] = { publishable: box.hasAttribute("checked"), from: date(`validfrom_${v}`), to: date(`validto_${v}`) };
    }
    const targets = [...page.querySelectorAll('input[id^="pb_"][checked]')].map((t) => (t.nextSibling?.textContent || "").trim());
    return { publishable: page.getElementById("NeverPublish").hasAttribute("checked"), from: date("Publish"), to: date("Unpublish"), versions, targets };
  }

  async function rules(doc, item, signal) {
    const r = await fetch(url(doc, "SetPublishing", { id: item.id, la: item.lang, vs: item.ver, db: item.db, ro: 1 }), { credentials: "include", signal });
    const page = new DOMParser().parseFromString(await r.text(), "text/html");
    if (!r.ok || !page.getElementById("NeverPublish")) throw new Error("not the publishing settings");
    return rulesOf(page);
  }

  const top = (rows) => rows.reduce((n, r) => Math.max(n, +r.ver || 0), 0);
  const short = (d) => d.at.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

  // Why a version, or the whole item, cannot go live now: null when it can (or the rules could not be read).
  function heldVersion(rules, v, now) {
    const r = rules && rules.versions[v];
    if (!r) return null;
    if (!r.publishable) return { icon: "hidden", text: `v${v} not publishable`, why: `Version ${v}'s Publishable box is unticked` };
    if (r.from && r.from.at > now) return { icon: "calendar", text: `v${v} from ${short(r.from)}`, why: `Version ${v} can be published from ${r.from.text}` };
    if (r.to && r.to.at <= now) return { icon: "hidden", text: `v${v} expired`, why: `Version ${v} stopped being publishable on ${r.to.text}` };
    return null;
  }
  // ponytail: the web database's target is taken to be the one named Internet (or web); one named otherwise reads as left out
  function heldItem(rules, now) {
    if (!rules) return null;
    if (!rules.publishable) return { icon: "ban", text: "Never publishes", why: "The item's Publishable box is unticked" };
    if (rules.from && rules.from.at > now) return { icon: "calendar", text: `Publishes from ${short(rules.from)}`, why: `The item can be published from ${rules.from.text}` };
    if (rules.to && rules.to.at <= now) return { icon: "ban", text: "Not publishable", why: `The item stopped being publishable on ${rules.to.text}` };
    if (rules.targets.length && !rules.targets.some((t) => /^(internet|web)$/i.test(t))) return { icon: "ban", text: "Not for web", why: `Its publishing targets (${rules.targets.join(", ")}) leave out Internet` };
    return null;
  }

  // The version the next publish puts in web: master's newest that its settings let go live (its workflow aside); 0 for none.
  function candidate(mine, rules, now = new Date()) {
    if (heldItem(rules, now)) return 0;
    const vers = [...new Set(mine.map((r) => +r.ver || 0))].sort((a, b) => b - a);
    return vers.find((v) => v && !heldVersion(rules, v, now)) || 0;
  }

  // What web has against what the next publish would put there: rows from gallery() for each database, rules from
  // rules() (null when they could not be read), flow from workflow() for candidate() (undefined when web already has it,
  // null when it could not be read). The pill is one part when nothing is live and nothing can go, else what is live
  // and, beside it, the one thing to know next, most serious first; the tooltip says the rest.
  function published(mine, web, flow, rules = null, now = new Date()) {
    const newest = top(mine);
    const live = top(web);
    const row = (rows, v) => rows.find((r) => +r.ver === v);
    const item = heldItem(rules, now);
    const goes = candidate(mine, rules, now);
    const notes = [];
    let next = null;
    if (!live && !goes) {
      // nothing in web, and nothing can go
      const h = item || heldVersion(rules, newest, now);
      if (h) return { state: "held", icon: h.icon, text: item ? h.text : h.icon === "calendar" ? `Publishes from ${short(rules.versions[newest].from)}` : "Not publishable", title: `${h.why}, so no version of it is published.`, next: null };
    }
    if (live && item) {
      next = { state: "down", icon: "takedown", text: "comes down on next publish", title: `${item.why}, so the next publish removes it from web.` };
    } else if (live && !row(mine, live)) {
      next = { state: "gone", text: "not in master", title: `Version ${live} is no longer in master; publishing the item brings web in line.` };
    } else if (live && goes < live) {
      const why = heldVersion(rules, live, now).why;
      next = goes
        ? { state: "down", icon: "back", text: `back to v${goes} on next publish`, title: `${why}, so the next publish puts version ${goes} back.` }
        : { state: "down", icon: "takedown", text: "comes down on next publish", title: `${why}, so the next publish removes it from web.` };
    } else if (goes > live) {
      if (flow && flow.state && !flow.final) next = { state: "flow", text: `v${goes} · ${flow.state}`, title: `Version ${goes} is in the ${flow.state} state of the ${flow.workflow} workflow.` };
      else if (flow && flow.workflow && !flow.state) next = { state: "flow", text: `v${goes} · no state`, title: `Version ${goes} is in the ${flow.workflow} workflow but has no state.` };
      else if (flow) next = { state: "ready", text: `v${goes} ready to publish`, title: `Version ${goes} goes live on the next publish.` };
      else if (live) next = { state: "ready", text: `v${goes} not published`, title: `Version ${goes} is not in web yet.` };
      if (newest > goes) notes.push(`${heldVersion(rules, newest, now).why}.`);
    } else if (live) {
      const h = newest > live && heldVersion(rules, newest, now);
      const m = row(mine, live);
      const w = row(web, live);
      const edited = m.date !== w.date || m.user !== w.user ? `It was changed after it was published: ${m.date} by ${m.user}.` : "";
      if (h) {
        next = { state: "held", icon: h.icon, text: h.text, title: `${h.why}, so publishing keeps version ${live}.` };
        if (edited) notes.push(edited);
      } else if (edited) next = { state: "edited", text: "edited since", title: edited };
      else {
        const end = [rules && rules.to, rules && rules.versions[live] && rules.versions[live].to].filter((d) => d && d.at > now).sort((a, b) => a.at - b.at)[0];
        if (end) next = { state: "held", icon: "calendar", text: `until ${short(end)}`, title: `It stops being publishable on ${end.text}; the first publish after that takes it down.` };
      }
    }
    const head = live
      ? { state: "yes", text: next ? `Live v${live}` : `Published · v${live}`, title: `Version ${live} is live in the web database.` }
      : { state: "no", text: "Not published", title: "No version in this language in the web database." };
    return { ...head, title: [head.title, next && next.title, ...notes].filter(Boolean).join(" "), next };
  }

  // Where the item is stored, {resource, sql}: from the Sitecore module's endpoint (sitecore/ThemesProcessor.cs Location),
  // else from Sitecore PowerShell Extensions' item source service (/-/script/itemsource/<db>/), so a site with SPE
  // needs no module. Null with neither, before Sitecore 10.1, or behind a database's own data provider.
  async function location(doc, item, signal) {
    const get = (u) => fetch(u, { credentials: "include", signal })
      .then((r) => (r.ok && /json/.test(r.headers.get("content-type") || "") ? r.json() : null), () => null);
    return (await get(`${doc.location.origin}/sitecore/shell/sitecore-themes/location?${new URLSearchParams({ db: item.db, id: item.id })}`))
      || get(`${doc.location.origin}/-/script/itemsource/${item.db}/?${new URLSearchParams({ id: item.id })}`);
  }

  // The item's page on the website, { site, url }, or null for an item without one. The Sitecore module finds the site
  // in Sitecore's own list and has its link manager write the URL (sitecore/ThemesProcessor.cs Url); what it says
  // stands, a no included. Without the module, an item under /sitecore/content (path: its path from Quick Info) gets
  // Sitecore's item ID link on this server, with no site named.
  // That link shows for any content item, with a layout or not, and opens in whichever site this server's host name
  // resolves to; only the module knows the site and the layout.
  async function page(doc, item, path, signal) {
    const { origin } = doc.location;
    const said = await fetch(`${origin}/sitecore/shell/sitecore-themes/url?${new URLSearchParams({ db: item.db, id: item.id, lang: item.lang })}`, { credentials: "include", signal })
      .then((r) => (r.ok && /json/.test(r.headers.get("content-type") || "") ? r.json() : null), () => null);
    if (said) return /^https?:\/\//i.test(said.url) ? { site: String(said.site || ""), url: said.url } : null;
    if (item.db === "core" || !/^\/sitecore\/content\/./i.test(path || "")) return null;
    return { site: "", url: `${origin}/?${new URLSearchParams({ sc_itemid: item.id, sc_mode: "normal", sc_lang: item.lang })}` };
  }

  // The Stored pill for location() at: a database copy over an items-as-resources item is the one to warn about, since
  // it hides whatever newer version a module or an upgrade ships in its resource files.
  function stored(at, db) {
    if (!at || !(at.resource || at.sql)) return null;
    if (at.resource && at.sql) return { state: "both", icon: "gone", text: "Database overrides resource", title: `The ${db} database has its own copy of this item, which hides the one in the items as resources (.dat) files: a newer version that a module or an upgrade ships there stays hidden until the copy is removed (dotnet sitecore itemres cleanup).` };
    if (at.resource) return { state: "resource", icon: "resource", text: "In resource files", title: "Stored only in the items as resources (.dat) files, not in the database. Saving a change copies the item into the database, where it overrides the resource." };
    return { state: "sql", icon: "sql", text: "In database", title: `Stored in the ${db} database only.` };
  }

  // the bases of a template, as its Inheritance tab nests them, Sitecore's own left out with everything under them
  function bases(doc, item, tid) {
    if (!inheritance.has(tid)) {
      const ask = fetch(url(doc, "TemplateInheritance", { id: tid, la: item.lang, language: item.lang, vs: 1, version: 1, database: item.db, readonly: 0, db: item.db }), { credentials: "include" })
        .then((r) => r.text())
        .then((html) => {
          const list = new DOMParser().parseFromString(html, "text/html").getElementById("TemplateList");
          if (!list) throw new Error("not the inheritance list");
          const out = [];
          (function walk(box, depth) {
            for (const a of box.querySelectorAll(":scope > a.scTemplate")) {
              const path = (a.querySelector(".scTemplatePath")?.textContent || "").replace(/^\s*-\s*/, "");
              if (SYSTEM.test(path)) continue;
              const id = (/\{[0-9A-F-]{36}\}/i.exec(a.getAttribute("onclick") || "") || [])[0];
              const name = [...a.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
              out.push({ id, name, folder: path.replace(/^\/sitecore\/templates\//i, "").slice(0, -name.length - 1), depth });
              // its fields, then its own bases, before the next template
              let sub = a.nextElementSibling;
              while (sub && !sub.matches("a.scTemplate, .scBaseTemplates")) sub = sub.nextElementSibling;
              if (sub?.matches(".scBaseTemplates")) walk(sub, depth + 1);
            }
          })(list, 0);
          return out;
        });
      ask.catch(() => inheritance.delete(tid)); // a failure is asked again next time
      inheritance.set(tid, ask);
    }
    return inheritance.get(tid);
  }

  async function copy(doc, text) {
    try {
      await doc.defaultView.navigator.clipboard.writeText(text);
    } catch {
      // http, or no clipboard permission: the old way
      const area = doc.createElement("textarea");
      area.value = text;
      area.style.cssText = "position:fixed;opacity:0";
      doc.body.append(area);
      area.select();
      doc.execCommand("copy");
      area.remove();
    }
  }

  function chip(doc, kind) {
    const c = doc.createElement("sct-item-chip");
    c.dataset.kind = kind;
    c.dataset.loading = "";
    c.innerHTML = `${ICONS[kind === "modified" ? "clock" : "globe"]}<sct-item-wait></sct-item-wait>`;
    return c;
  }

  function fill(c, icon, text, title, state) {
    delete c.dataset.loading;
    if (state) c.dataset.state = state;
    c.innerHTML = icon;
    c.append(text);
    c.title = title;
  }

  // the chips' facts, once the browser has a moment
  function load(ctx, header, status, item, site) {
    if (loading) loading.abort();
    const ctrl = (loading = new AbortController());
    const win = ctx.doc.defaultView;
    const later = win.requestIdleCallback ? (fn) => win.requestIdleCallback(fn, { timeout: 1500 }) : (fn) => win.setTimeout(fn, 200);
    later(async () => {
      if (ctrl.signal.aborted) return;
      site(); // asked now, so Navigate has it when it opens
      const [mod, pub] = status.children;
      const [mine, web, settings, where] = await Promise.allSettled([
        gallery(ctx.doc, item, item.db, ctrl.signal),
        pub ? gallery(ctx.doc, item, "web", ctrl.signal) : null,
        pub ? rules(ctx.doc, item, ctrl.signal) : null,
        location(ctx.doc, item, ctrl.signal),
      ]);
      if (ctrl.signal.aborted || !header.isConnected) return;
      // a small icon left of the Modified pill, its words in the tooltip; no placeholder, since many sites have
      // neither the module nor SPE to ask
      const s = where.status === "fulfilled" && stored(where.value, item.db);
      if (s) {
        const row = ctx.doc.createElement("sct-item-row");
        const icon = ctx.doc.createElement("sct-item-stored");
        icon.dataset.state = s.state;
        icon.setAttribute("role", "img");
        icon.setAttribute("aria-label", `${s.text}. ${s.title}`);
        icon.title = `${s.text}. ${s.title}`;
        icon.innerHTML = ICONS[s.icon];
        mod.replaceWith(row);
        row.append(icon, mod);
      }
      const v = mine.status === "fulfilled" && (mine.value.find((r) => r.ver === item.ver) || mine.value.at(-1));
      if (v) fill(mod, ICONS.clock, `${ago(v.date) || v.date} · ${v.user.slice(v.user.lastIndexOf("\\") + 1)}`, `Modified ${v.date} by ${v.user}`);
      else mod.remove(); // signed out, or a page Sitecore would not give: no chip rather than a wrong one
      if (pub && web.status === "fulfilled" && mine.status === "fulfilled" && mine.value.length) {
        const set = settings.status === "fulfilled" ? settings.value : null; // without them, nothing is taken as held back
        const goes = candidate(mine.value, set);
        const flow = goes > top(web.value) ? await workflow(ctx.doc, item, goes, ctrl.signal).catch(() => null) : undefined;
        if (ctrl.signal.aborted || !header.isConnected) return;
        const p = published(mine.value, web.value, flow, set);
        fill(pub, ICONS[p.icon] || (p.state === "yes" ? ICONS.globe : ICONS.globeOff), p.text, p.title, p.state);
        if (p.next) {
          // two halves, each with its own tint
          const live = ctx.doc.createElement("sct-item-live");
          live.append(...pub.childNodes);
          pub.append(live);
          const n = ctx.doc.createElement("sct-item-next");
          n.dataset.state = p.next.state;
          n.innerHTML = `<sct-item-sr>, </sct-item-sr>${ICONS[p.next.icon || p.next.state]}`;
          n.append(p.next.text);
          pub.append(n);
        }
      } else pub?.remove();
      status.removeAttribute("aria-busy");
    });
  }

  // A menu under its button: arrows, Home and End move, Escape and Tab close, focus goes back to the button. The pointer
  // moves focus as it goes, so one row is lit, whichever was used last.
  function menu(ctx, button, label, build) {
    const { doc } = ctx;
    for (const open of doc.querySelectorAll("sct-item-menu")) open.close();
    const m = ctx.own(doc.createElement("sct-item-menu"));
    m.id = button.getAttribute("aria-controls");
    m.setAttribute("role", "menu");
    m.setAttribute("aria-label", label);
    const items = () => [...m.querySelectorAll('[role="menuitem"]')];
    const go = (i) => { const all = items(); if (all.length) all[(i + all.length) % all.length].focus(); };
    const outside = (e) => !m.contains(e.target) && e.target !== button && !button.contains(e.target) && m.close();
    const blur = () => m.close();
    let closed = false;
    m.close = (focus) => {
      if (closed) return;
      closed = true;
      doc.removeEventListener("mousedown", outside, true);
      doc.defaultView.removeEventListener("blur", blur);
      m.removeAttribute("id"); // the button's next menu takes it while this one fades
      button.setAttribute("aria-expanded", "false");
      if (focus === true) button.focus();
      // fades out, then goes; at once where no animation runs
      m.setAttribute("data-closing", "");
      const gone = () => m.remove();
      m.addEventListener("animationend", gone);
      doc.defaultView.setTimeout(gone, 200);
    };
    m.addEventListener("pointermove", (e) => {
      const b = e.target.closest && e.target.closest('[role="menuitem"]');
      if (b && b !== doc.activeElement) b.focus({ preventScroll: true });
    });
    m.addEventListener("keydown", (e) => {
      const at = items().indexOf(doc.activeElement);
      const keys = { ArrowDown: () => go(at + 1), ArrowUp: () => go(at - 1), Home: () => go(0), End: () => go(-1), Escape: () => m.close(true), Tab: () => m.close() };
      if (!keys[e.key]) return;
      if (e.key !== "Tab") e.preventDefault();
      e.stopPropagation(); // the Content Editor's own shortcuts stay out of it
      keys[e.key]();
    });
    doc.addEventListener("mousedown", outside, true);
    doc.defaultView.addEventListener("blur", blur);
    // beside the button, opening towards the middle of the page, no wider than the room on that side
    const r = button.getBoundingClientRect();
    const w = doc.documentElement.clientWidth;
    const h = doc.documentElement.clientHeight;
    const end = r.left + r.right > w;
    if (end) m.style.right = `${Math.round(w - r.right)}px`;
    else m.style.left = `${Math.round(r.left)}px`;
    m.style.setProperty("--sct-menu-wide", `${Math.round((end ? r.right : w - r.left) - 8)}px`);
    m.dataset.align = end ? "end" : "start";
    doc.body.append(m);
    button.setAttribute("aria-expanded", "true");
    build(m);
    // below the button, or above it when it does not fit below and there is more room above (a field low in the frame);
    // a menu that grows later (Navigate's bases) scrolls in the room it has
    const below = h - r.bottom - 11;
    const above = r.top - 11;
    const up = m.offsetHeight > below && above > below;
    if (up) m.style.bottom = `${Math.round(h - r.top + 3)}px`;
    else m.style.top = `${Math.round(r.bottom + 3)}px`;
    m.style.setProperty("--sct-menu-room", `${Math.round(up ? above : below)}px`);
    m.dataset.side = up ? "above" : "below"; // starts the entrance, now that the side is known
    return m;
  }

  // a group of entries under a heading; without a label, only the rule above it
  function group(doc, m, label) {
    const g = doc.createElement("sct-item-group");
    g.setAttribute("role", "group");
    if (label) {
      g.setAttribute("aria-label", label);
      const h = doc.createElement("sct-item-heading");
      h.setAttribute("aria-hidden", "true");
      h.textContent = label;
      g.append(h);
    }
    m.append(g);
    return g;
  }

  function entry(doc, g, label, value, act, depth = 0, icon = "") {
    const b = doc.createElement("button");
    b.type = "button";
    b.tabIndex = -1;
    b.setAttribute("role", "menuitem");
    const name = doc.createElement("span");
    name.textContent = label;
    if (depth) name.style.paddingInlineStart = `${depth * 12}px`;
    const v = doc.createElement("sct-item-value");
    v.textContent = value;
    b.innerHTML = icon;
    b.append(name, v);
    b.title = value;
    b.addEventListener("click", () => b.getAttribute("aria-disabled") !== "true" && act(b, v));
    g.append(b);
  }

  // an entry's text is on the clipboard: a check draws in where its value was, then the menu closes
  function copied(doc, m, b, v) {
    b.setAttribute("data-done", "");
    delete v.dataset.loading;
    v.innerHTML = ICONS.check;
    v.append("Copied");
    SCT.announce(doc, "Copied");
    doc.defaultView.setTimeout(() => m.close(true), 700);
  }

  function copyMenu(ctx, button, item) {
    menu(ctx, button, "Copy", (m) => {
      const { doc } = ctx;
      const f = facts(doc, item) || { id: item.id };
      const pick = (text) => async (b, v) => {
        await copy(doc, text);
        copied(doc, m, b, v);
      };
      const it = group(doc, m, "Item");
      if (f.name) entry(doc, it, "Name", f.name, pick(f.name));
      if (f.path) entry(doc, it, "Path", f.path, pick(f.path));
      entry(doc, it, "ID", f.id, pick(f.id));
      if (f.tid) {
        const t = group(doc, m, "Template");
        entry(doc, t, "Name", f.tname, pick(f.tname));
        entry(doc, t, "Path", f.tpath, pick(f.tpath));
        entry(doc, t, "ID", f.tid, pick(f.tid));
      }
      m.querySelector('[role="menuitem"]').focus();
    });
  }

  // f: Quick Info's facts, null without it; site: the item's page, as page() promises it
  function navigateMenu(ctx, button, item, f, site) {
    const { doc } = ctx;
    const open = (id) => () => {
      m.close();
      setTimeout(() => SCT.gotoItem(doc, id));
    };
    const m = menu(ctx, button, "Navigate", (m) => {
      // the page first, in a new tab: the site's name where the module gave one
      site().then((p) => {
        if (!p || !m.isConnected) return;
        const g = group(doc, m, "Website");
        m.prepend(g);
        entry(doc, g, p.site || "This server", p.url, () => {
          m.close();
          doc.defaultView.open(p.url, "_blank", "noopener");
        });
        const b = g.querySelector("button");
        b.setAttribute("aria-description", "Opens in a new tab");
        // the menu's first entry now: it takes focus, unless the arrows or the pointer have moved on already
        const at = [...m.querySelectorAll('[role="menuitem"]')].indexOf(doc.activeElement);
        if (at < 2) b.focus();
      });
      if (!f || !f.tid) return;
      const t = group(doc, m, "Template");
      entry(doc, t, f.tname, f.tpath.replace(/^\/sitecore\/templates\//i, "").slice(0, -f.tname.length - 1), open(f.tid));
      m.querySelector('[role="menuitem"]').focus();
      const wait = doc.createElement("sct-item-note");
      wait.textContent = "Loading templates";
      wait.setAttribute("role", "status");
      m.append(wait);
      bases(doc, item, f.tid).then((list) => {
        wait.remove();
        if (!list.length) return;
        const g = group(doc, m, "Inherits from");
        for (const b of list) entry(doc, g, b.name, b.folder, open(b.id), b.depth + 1);
      }, () => (wait.textContent = "Could not load the templates"));
    });
  }

  function button(doc, icon, label, id) {
    const b = doc.createElement("button");
    b.type = "button";
    b.setAttribute("aria-haspopup", "menu");
    b.setAttribute("aria-expanded", "false");
    b.setAttribute("aria-controls", id);
    b.innerHTML = `${icon}<span>${label}</span>${ICONS.down}`;
    return b;
  }

  function build(ctx, header, item) {
    const { doc } = ctx;
    const panel = ctx.own(doc.createElement("sct-item-info"));
    const status = doc.createElement("sct-item-status");
    status.setAttribute("aria-busy", "true");
    status.append(chip(doc, "modified"));
    if (item.db === "master") status.append(chip(doc, "published"));
    const actions = doc.createElement("sct-item-actions");
    const n = ++serial;
    const copyButton = button(doc, ICONS.copy, "Copy", `sct-item-copy-${n}`);
    actions.append(copyButton);
    const f = facts(doc, item);
    // Navigate: there with a template to open (Quick Info's), or once the item turns out to have a page
    const navButton = button(doc, ICONS.template, "Navigate", `sct-item-nav-${n}`);
    if (f && f.tid) actions.append(navButton);
    let asked = null;
    const site = () => asked || (asked = page(doc, item, f && f.path).catch(() => null));
    for (const [b, open] of [[copyButton, () => copyMenu(ctx, copyButton, item)], [navButton, () => navigateMenu(ctx, navButton, item, facts(doc, item), site)]]) {
      const toggle = () => (b.getAttribute("aria-expanded") === "true" ? doc.getElementById(b.getAttribute("aria-controls"))?.close() : open());
      b.addEventListener("click", toggle);
      b.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowDown" || b.getAttribute("aria-expanded") === "true") return;
        e.preventDefault();
        open();
      });
    }
    panel.append(status, actions);
    header.insertBefore(panel, header.firstChild); // floated right, first: it sits at the top
    load(ctx, header, status, item, () => site().then((p) => p && !navButton.isConnected && actions.append(navButton)));
  }

  // the menus' look, shared with the field menu (field-menu.js)
  // The look comes from the theme's tokens: its panel, border, radius and accent (a lit row is the accent, as a native
  // menu's is), its font, and its light or dark scheme for the shadow. A theme without tokens (Native, Sitecore 10.4 and
  // 10.5, Compact) gets Sitecore's own menus' grey row. Rows sit inside the panel with radii one step in
  // from its own, so a square theme (radius 0) keeps square rows. The motion is in a block without !important, so the
  // Reduced motion aid's rules end it.
  // ponytail: a theme's unitless radius 0 makes min() invalid, which leaves the radius at 0 anyway
  const MENU_CSS = SCT.important(`sct-item-menu{position:fixed;z-index:2147483646;display:block;width:max-content;min-width:236px;max-width:min(var(--sct-menu-wide,90vw),560px);max-height:var(--sct-menu-room,70vh);overflow:auto;overscroll-behavior:contain;box-sizing:border-box;padding:4px;border:1px solid var(--sct-border,color-mix(in srgb,CanvasText 20%,Canvas));border-radius:min(var(--sct-radius,4px),10px);background:var(--sct-panel-bg,Canvas);color:var(--sct-panel-fg,CanvasText);font-size:12px;line-height:18px;font-weight:400;text-align:start;box-shadow:0 1px 2px light-dark(rgba(0,0,0,.08),rgba(0,0,0,.35)),0 12px 30px -8px light-dark(rgba(0,0,0,.3),rgba(0,0,0,.7))}
sct-item-group{display:block}
sct-item-group+sct-item-group{margin:4px -4px 0;padding:4px 4px 0;border-top:1px solid color-mix(in srgb,currentColor 13%,transparent)}
sct-item-heading{display:block;padding:5px 10px 3px;font-size:11px;line-height:14px;font-weight:600;color:var(--sct-muted-fg,color-mix(in srgb,currentColor 68%,transparent));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
sct-item-note{display:block;padding:4px 10px;color:var(--sct-muted-fg,color-mix(in srgb,currentColor 68%,transparent))}
sct-item-menu button{all:unset;display:flex;align-items:center;gap:8px;box-sizing:border-box;width:100%;min-height:26px;padding:4px 10px;border-radius:max(0px,calc(min(var(--sct-radius,4px),10px) - 3px));cursor:pointer;color:inherit;font:inherit;white-space:nowrap}
sct-item-menu button>svg{flex:none;opacity:.75}
sct-item-menu button>span{flex:1 1 auto}
sct-item-menu button:focus{outline:0;background:var(--sct-accent,color-mix(in srgb,currentColor 11%,transparent));color:var(--sct-accent-fg,inherit)}
@media (forced-colors:active){sct-item-menu button:focus{forced-color-adjust:none;background:Highlight;color:HighlightText}}
sct-item-menu button:focus>svg{opacity:1}
sct-item-menu button[aria-disabled="true"]{cursor:default;opacity:.5}
sct-item-menu button[aria-disabled="true"]:focus{background:color-mix(in srgb,currentColor 10%,transparent);color:inherit}
sct-item-value{flex:0 1 auto;max-width:42ch;margin-inline-start:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--sct-muted-fg,color-mix(in srgb,currentColor 68%,transparent));font-family:Consolas,"Cascadia Mono",Menlo,monospace;font-size:11px;letter-spacing:0}
sct-item-value:empty{display:none}
sct-item-value[data-loading]{display:block;width:56px;height:8px;border-radius:4px;background:color-mix(in srgb,currentColor 16%,transparent)}
sct-item-menu button:focus sct-item-value{color:inherit;opacity:.85}
sct-item-menu[aria-label="Navigate"] sct-item-value{max-width:none}
sct-item-menu button[data-done] sct-item-value{color:inherit;opacity:1;font-family:inherit;font-size:inherit;font-weight:600}
sct-item-value>svg{width:12px;height:12px;margin-inline-end:4px;vertical-align:-2px;stroke-width:1.8}`)
+ `
sct-item-menu{--sct-menu-ox:left;--sct-menu-oy:top;--sct-menu-dy:-4px;transform-origin:var(--sct-menu-ox) var(--sct-menu-oy)}
sct-item-menu[data-align="end"]{--sct-menu-ox:right}
sct-item-menu[data-side="above"]{--sct-menu-oy:bottom;--sct-menu-dy:4px}
sct-item-menu[data-side]{animation:sct-menu-in .18s cubic-bezier(.16,1,.3,1)}
sct-item-menu[data-closing]{animation:sct-menu-out .1s ease-in forwards;pointer-events:none}
sct-item-menu [data-done] sct-item-value>svg path{stroke-dasharray:14;animation:sct-menu-check .32s cubic-bezier(.16,1,.3,1) .05s backwards}
@keyframes sct-menu-in{from{opacity:0;transform:translateY(var(--sct-menu-dy)) scale(.97)}}
@keyframes sct-menu-out{to{opacity:0}}
@keyframes sct-menu-fade{from{opacity:0}}
@keyframes sct-menu-check{from{stroke-dashoffset:14}}
@media (prefers-reduced-motion:reduce){sct-item-menu[data-side]:not([data-closing]){animation-name:sct-menu-fade}}`;
  // a menu button's chevron turns up while its menu is open
  const CHEVRON_CSS = `:is(sct-item-info button,[data-sct-field-menu])>svg:last-child{transition:transform .18s cubic-bezier(.16,1,.3,1)}
:is(sct-item-info button,[data-sct-field-menu])[aria-expanded="true"]>svg:last-child{transform:rotate(180deg)}`;

  SCT.itemInfo = { published, candidate, when, stored, location, page }; // for the unit tests
  SCT.itemMenu = { menu, group, entry, copy, copied, css: `${MENU_CSS}\n${CHEVRON_CSS}`, down: ICONS.down, icons: ICONS };

  SCT.registerAid("item-info", {
    css: `.scEditorHeader:has(>sct-item-info){display:flow-root;height:auto!important}
${SCT.important(`sct-item-info{float:right;display:flex;align-items:flex-start;gap:10px;margin:0 0 4px 16px;font-size:11.5px;line-height:1.6;color:inherit}
sct-item-status{display:flex;flex-direction:column;align-items:flex-end;gap:5px}
sct-item-chip{display:inline-flex;align-items:center;gap:5px;padding:1px 9px;border:1px solid color-mix(in srgb,currentColor 22%,transparent);border-radius:11px;white-space:nowrap;overflow:hidden}
sct-item-live,sct-item-next{display:inline-flex;align-items:center;gap:5px;padding:1px 7px 1px 9px}
sct-item-live{border:1px solid color-mix(in srgb,currentColor 22%,transparent);border-right:0;border-radius:11px 0 0 11px}
sct-item-next{padding:1px 9px 1px 7px;border:1px solid color-mix(in srgb,currentColor 22%,transparent);border-radius:0 11px 11px 0}
sct-item-next[data-state="flow"]{background:color-mix(in srgb,#1c7ed6 14%,transparent);border-color:color-mix(in srgb,#1c7ed6 55%,transparent)}
sct-item-chip>sct-item-next[data-state="flow"] svg{color:#1c7ed6}
sct-item-next[data-state="ready"],sct-item-next[data-state="edited"]{background:color-mix(in srgb,#e8a10c 18%,transparent);border-color:color-mix(in srgb,#e8a10c 60%,transparent)}
sct-item-chip>sct-item-next[data-state="ready"] svg,sct-item-chip>sct-item-next[data-state="edited"] svg{color:#c07f00}
sct-item-next[data-state="gone"],sct-item-next[data-state="down"]{background:color-mix(in srgb,#e03131 14%,transparent);border-color:color-mix(in srgb,#e03131 55%,transparent)}
sct-item-chip>sct-item-next[data-state="down"] svg{color:#e03131}
sct-item-chip[data-state="held"],sct-item-next[data-state="held"]{background:color-mix(in srgb,#868e96 14%,transparent);border-color:color-mix(in srgb,#868e96 62%,transparent)}
sct-item-chip[data-state="held"] svg,sct-item-chip>sct-item-next[data-state="held"] svg{color:#5c636a}
sct-item-chip>sct-item-next[data-state="gone"] svg{color:#e03131}
sct-item-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
sct-item-chip svg,sct-item-info button svg{flex:none}
sct-item-row{display:flex;align-items:center;gap:5px}
sct-item-stored{display:inline-flex;cursor:help;opacity:.6}
sct-item-stored[data-state="resource"]{color:#1c7ed6;opacity:1}
sct-item-stored[data-state="both"]{color:#c07f00;opacity:1}
sct-item-chip[data-state="yes"]{background:color-mix(in srgb,#2f9e44 13%,transparent);border-color:color-mix(in srgb,#2f9e44 55%,transparent)}
sct-item-chip[data-state="yes"] svg{color:#2f9e44}
sct-item-chip[data-state="no"]{background:color-mix(in srgb,#e8a10c 15%,transparent);border-color:color-mix(in srgb,#e8a10c 60%,transparent)}
sct-item-chip[data-state="no"] svg{color:#c07f00}
sct-item-chip[data-state]:has(>sct-item-next){padding:0;gap:0;background:none;border:0}
sct-item-chip[data-state="yes"]>sct-item-live{background:color-mix(in srgb,#2f9e44 13%,transparent);border-color:color-mix(in srgb,#2f9e44 55%,transparent)}
sct-item-chip[data-state="no"]>sct-item-live{background:color-mix(in srgb,#e8a10c 15%,transparent);border-color:color-mix(in srgb,#e8a10c 60%,transparent)}
sct-item-wait{display:inline-block;width:72px;height:9px;border-radius:5px;background:color-mix(in srgb,currentColor 12%,transparent)}
sct-item-chip[data-kind="published"] sct-item-wait{width:52px}
sct-item-actions{display:flex;flex-direction:column;gap:5px;padding-left:10px;border-left:1px solid color-mix(in srgb,currentColor 15%,transparent)}
sct-item-info button{all:unset;display:inline-flex;align-items:center;gap:4px;box-sizing:border-box;padding:1px 8px;border:1px solid color-mix(in srgb,currentColor 30%,transparent);border-radius:3px;font:inherit;color:inherit;cursor:pointer;white-space:nowrap}
sct-item-info button:hover,sct-item-info button[aria-expanded="true"]{background:color-mix(in srgb,currentColor 9%,transparent)}
sct-item-info button:focus-visible{outline:2px solid var(--sct-focus-ring,Highlight);outline-offset:1px}`)}
${SCT.itemMenu.css}`,
    apply(ctx) {
      const item = current(ctx.doc);
      if (!item) return;
      for (const header of ctx.doc.querySelectorAll(HEADER)) {
        if (!header.querySelector(":scope > sct-item-info") && header.querySelector(".scEditorHeaderTitlePanel")) build(ctx, header, item);
      }
    },
    revert({ doc }) {
      if (loading) loading.abort();
      loading = null;
      for (const m of doc.querySelectorAll("sct-item-menu")) m.close();
    },
  });
})(globalThis);
