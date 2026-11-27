const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = (f) => fs.readFileSync(path.join(__dirname, "..", "..", f), "utf8");

// The module's host with a stand-in engine and page: what it starts, and what it does when the switch is heard.
function boot(cfg) {
  const html = { dataset: {} };
  const log = { started: 0, unloaded: 0, closed: 0, channel: null, host: null };
  const SCT = {
    settings: { catalog: () => [], resolve: () => cfg.theme, enabledAids: () => [] },
    siteSettings: {},
    detect: { surfaceFromUrl: () => "shell" },
    startEngine(host) {
      log.started++;
      log.host = host;
      const engine = { id: `e${log.started}`, stopped: false };
      html.dataset.sctEngine = engine.id;
      // as engine.js unloads: Native from the host, the host told to stop, then nothing of it left on <html>
      engine.unload = async () => {
        log.unloaded++;
        log.reply = await host.apply({ surface: "shell", version: "10.4", previous: "native", previousMode: "", off: true });
        host.stop();
        engine.stopped = true;
        delete html.dataset.sctEngine;
      };
      return engine;
    },
  };
  const document = {
    documentElement: html, currentScript: { dataset: { sct: JSON.stringify(cfg) }, src: "sct.js" }, readyState: "complete",
    adoptedStyleSheets: [], addEventListener() {}, removeEventListener() {}, querySelectorAll: () => [],
  };
  class BroadcastChannel {
    constructor() { log.channel = this; }
    close() { log.closed++; }
  }
  new Function("SCT", "document", "location", "BroadcastChannel", read("sitecore/host.js"))(SCT, document, { href: "https://cm/sitecore/shell", origin: "https://cm" }, BroadcastChannel);
  const hear = async (off) => {
    log.channel.onmessage({ data: { type: "off", off } });
    await new Promise((r) => setTimeout(r));
  };
  return { log, html, hear };
}

test("the module's off switch: no engine while off, a live unload and restart, the channel kept for the way back", async () => {
  // off from the server: nothing starts, yet the frame listens
  const off = boot({ base: "/m/", stamp: "1", save: "", theme: "fjord", version: "10.4", off: true });
  assert.equal(off.log.started, 0);
  await off.hear(false);
  assert.equal(off.log.started, 1);

  // on: the engine runs; switched off it unloads to Native whatever the theme, and the host keeps its channel
  const on = boot({ base: "/m/", stamp: "1", save: "", theme: "fjord", version: "10.4", off: false });
  assert.equal(on.log.started, 1);
  await on.hear(true);
  assert.equal(on.log.unloaded, 1);
  assert.equal(on.log.reply.theme, "native");
  assert.equal(on.log.closed, 0);
  await on.hear(true); // heard twice: nothing more
  assert.equal(on.log.unloaded, 1);
  await on.hear(false);
  assert.equal(on.log.started, 2);

  // the extension's engine on the page: the module leaves for good
  on.html.dataset.sctEngine = "theirs";
  on.log.host.stop();
  assert.equal(on.log.closed, 1);
  await on.hear(true);
  assert.equal(on.log.unloaded, 1);
});

test("the module's server saves the switch the host sends", () => {
  const server = read("sitecore/ThemesProcessor.cs");
  const host = read("sitecore/host.js");
  assert.match(host, /save\(\{ off: "1" \}, "off"\)/);
  assert.match(host, /save\(\{ off: "" \}, "off"\)/);
  assert.ok(server.includes('(off != null && off != "" && off != "1")'));
  assert.ok(server.includes("user.Profile.SetCustomProperty(OffKey, off)"));
  assert.ok(server.includes('off = signedIn && user.Profile.GetCustomProperty(OffKey) == "1"'));
});
