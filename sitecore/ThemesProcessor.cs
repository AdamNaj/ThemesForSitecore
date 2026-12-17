using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Web;
using System.Web.Hosting;
using System.Web.Script.Serialization;
using Sitecore.Configuration;
using Sitecore.Data;
using Sitecore.Data.DataProviders;
using Sitecore.Data.DataProviders.ItemLocations;
using Sitecore.Globalization;
using Sitecore.IO;
using Sitecore.Links;
using Sitecore.Links.UrlBuilders;
using Sitecore.Pipelines.HttpRequest;
using Sitecore.Sites;
using Sitecore.Web;

namespace SitecoreThemes
{
    // httpRequestBegin, after the user is resolved: writes the theme loader (sct.js) into the <head> of Sitecore's
    // own pages and of Experience Editor pages, and saves a user's theme choice. The page engine in sct.js decides
    // which pages are Sitecore surfaces; this only has to offer it every page that might be one.
    public class ThemesProcessor : HttpRequestProcessor
    {
        public const string Base = "/sitecore modules/SitecoreThemes/";
        public const string SavePath = "/sitecore/shell/sitecore-themes/save";
        public const string LocationPath = "/sitecore/shell/sitecore-themes/location";
        public const string UrlPath = "/sitecore/shell/sitecore-themes/url";
        static readonly Regex DbName = new Regex("^[A-Za-z0-9_.-]{1,40}$");
        const string ThemeKey = "SitecoreThemes.Theme";
        const string HueKey = "SitecoreThemes.Hue";
        const string EnvKey = "SitecoreThemes.Environment";
        const string PhaseKey = "SitecoreThemes.Phase";
        const string SchemeKey = "SitecoreThemes.Scheme";
        const string TitleKey = "SitecoreThemes.Title";
        const string TintKey = "SitecoreThemes.Tint";
        const string ModeKey = "SitecoreThemes.Mode";
        const string AccessKey = "SitecoreThemes.Accessibility";
        const string TuningKey = "SitecoreThemes.Tuning";
        const string OffKey = "SitecoreThemes.Off"; // "1": the user turned the module off for themselves
        static readonly Regex TintId = new Regex("^(|theme|#[0-9a-fA-F]{6})$");
        static readonly Regex ModeId = new Regex("^(|light|dark)$");
        static readonly Regex Control = new Regex("[\\x00-\\x1f\\x7f]");
        static readonly string[] Fonts = { "hyperlegible", "lexend", "opendyslexic" };
        static readonly string[] Visions = { "protanopia", "deuteranopia", "tritanopia" };
        static readonly string[] Needs = { "screen-reader", "keyboard", "low-vision", "colour-vision", "reading", "motion" };
        static readonly string[] Aids = { "frame-titles", "aria-repair", "names", "landmarks", "lang", "forced-colors", "focus-ring", "ribbon-toolbar", "tree-keys", "menus", "dialogs", "tab-stops", "regions", "targets", "announcer", "fields", "where-am-i", "not-just-colour", "state-shapes", "reduced-motion", "focus-mode", "sticky-header", "item-info", "field-menu", "list-items", "content-tab", "ce-state", "ee-state", "section-toggle", "field-sizes", "image-preview", "field-length", "locked-fields", "section-issues", "reading-guide", "quiet-ribbon", "command-palette", "window-snap", "shortcuts-help" };
        // the tuning's settings: lowest, highest, plain (settings.js TUNING)
        static readonly Dictionary<string, int[]> Tuning = new Dictionary<string, int[]> { { "brightness", new[] { 50, 150, 100 } }, { "contrast", new[] { 50, 150, 100 } }, { "gamma", new[] { 50, 200, 100 } }, { "saturation", new[] { 0, 200, 100 } }, { "hueShift", new[] { -180, 180, 0 } } };
        static readonly Regex EnvId = new Regex("^(prod|staging|qa|dev|sandbox|local|beta)?$"); // empty: back to the config's
        static readonly Regex PhaseId = new Regex("^(dawn|day|dusk|night)?$"); // empty: Auto, the clock's
        static readonly Regex SchemeId = new Regex("^(blue|olive|silver|red)?$"); // empty: the theme's own
        static readonly Regex ThemeId = new Regex("^[a-z0-9]{1,40}$");
        // The loader's cache stamp: sct.js's time on disk, read again every 10 seconds, so files deployed over a running
        // site reach browsers without a restart (the build changes sct.js whenever any file the module serves changes).
        static string stamp;
        static DateTime stampRead;
        static string Stamp()
        {
            var now = DateTime.UtcNow;
            if (stamp == null || now - stampRead > TimeSpan.FromSeconds(10))
            {
                stamp = File.GetLastWriteTimeUtc(HostingEnvironment.MapPath(Base + "sct.js")).Ticks.ToString("x");
                stampRead = now;
            }
            return stamp;
        }

        public override void Process(HttpRequestArgs args)
        {
            var context = args.HttpContext;
            var path = context.Request.Path;
            if (path.Equals(SavePath, StringComparison.OrdinalIgnoreCase))
            {
                Save(context);
                args.AbortPipeline();
                return;
            }
            if (path.Equals(LocationPath, StringComparison.OrdinalIgnoreCase))
            {
                Location(context);
                args.AbortPipeline();
                return;
            }
            if (path.Equals(UrlPath, StringComparison.OrdinalIgnoreCase))
            {
                Url(context);
                args.AbortPipeline();
                return;
            }
            var pageLike = path.StartsWith("/sitecore", StringComparison.OrdinalIgnoreCase)
                || context.Request.QueryString["sc_mode"] == "edit";
            // ponytail: media and API paths skipped by prefix; anything else that is not text/html passes through the filter untouched
            if (!pageLike || path.StartsWith("/sitecore/api/", StringComparison.OrdinalIgnoreCase)
                || path.StartsWith(Base, StringComparison.OrdinalIgnoreCase)
                || context.Request.Headers["X-Requested-With"] == "XMLHttpRequest")
                return;
            context.Response.Filter = new HeadInjector(context.Response.Filter, context.Response, Tag);
        }

        static string Tag()
        {
            var user = Sitecore.Context.User;
            var signedIn = user != null && user.IsAuthenticated;
            var theme = signedIn ? user.Profile.GetCustomProperty(ThemeKey) : "";
            var hues = signedIn ? user.Profile.GetCustomProperty(HueKey) : null;
            if (theme == "softlight")
            {
                theme = "fjord";
                hues = FromSoftlight(hues);
                user.Profile.SetCustomProperty(ThemeKey, theme);
                user.Profile.SetCustomProperty(HueKey, hues);
                user.Profile.Save();
            }
            var env = signedIn ? user.Profile.GetCustomProperty(EnvKey) : "";
            var version = About.Version.Split('.');
            var cfg = new JavaScriptSerializer().Serialize(new
            {
                @base = Base,
                stamp = Stamp(),
                save = user != null && user.IsAuthenticated ? SavePath : "",
                // ponytail: a config default of softlight gets plain Fjord; the config's own hue still applies
                theme = string.IsNullOrEmpty(theme) ? Settings.GetSetting("SitecoreThemes.DefaultTheme", "native").Replace("softlight", "fjord") : theme,
                version = version[0] + "." + version[1],
                title = Own(user, signedIn, TitleKey, "SitecoreThemes.Title"),
                tint = Own(user, signedIn, TintKey, "SitecoreThemes.Tint"),
                mode = Own(user, signedIn, ModeKey, "SitecoreThemes.Mode"),
                env = string.IsNullOrEmpty(env) ? Settings.GetSetting("SitecoreThemes.Environment", "") : env,
                hue = Hues(hues),
                phase = signedIn ? user.Profile.GetCustomProperty(PhaseKey) : "",
                scheme = signedIn ? user.Profile.GetCustomProperty(SchemeKey) : "",
                accessibility = signedIn ? ReadAccess(user.Profile.GetCustomProperty(AccessKey)) : null,
                tuning = signedIn ? ReadTuning(user.Profile.GetCustomProperty(TuningKey)) : null,
                // the loader then starts nothing and shows only its logo, to turn it on again
                off = signedIn && user.Profile.GetCustomProperty(OffKey) == "1",
                // the config's values, which "Use the site's settings" in the picker goes back to
                defaults = new
                {
                    title = Settings.GetSetting("SitecoreThemes.Title", ""),
                    tint = Settings.GetSetting("SitecoreThemes.Tint", ""),
                    mode = Settings.GetSetting("SitecoreThemes.Mode", ""),
                    env = Settings.GetSetting("SitecoreThemes.Environment", ""),
                },
            });
            return "<script src=\"" + HttpUtility.HtmlAttributeEncode(Base + "sct.js?v=" + Stamp())
                + "\" data-sct=\"" + HttpUtility.HtmlAttributeEncode(cfg) + "\"></script>";
        }

        // A user's own value for a setting the config seeds, stored as "v:" + value, so a value of their own that is
        // empty (no postfix, no tint, System) differs from having none (the config's).
        static string Own(Sitecore.Security.Accounts.User user, bool signedIn, string key, string setting)
        {
            var saved = signedIn ? user.Profile.GetCustomProperty(key) : "";
            return saved != null && saved.StartsWith("v:", StringComparison.Ordinal) ? saved.Substring(2) : Settings.GetSetting(setting, "");
        }

        // A user's tuning ({brightness, contrast, gamma, saturation, hueShift}) from JSON, keeping the known settings
        // that are in range and off their plain value; null when none is. The engine checks them again (settings.js
        // tuning).
        static Dictionary<string, int> ReadTuning(string json)
        {
            if (string.IsNullOrEmpty(json)) return null;
            Dictionary<string, object> v;
            try
            {
                v = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(json);
            }
            catch (ArgumentException)
            {
                return null;
            }
            catch (InvalidOperationException)
            {
                return null;
            }
            if (v == null) return null;
            var tuned = new Dictionary<string, int>();
            foreach (var t in Tuning)
            {
                object o;
                if (v.TryGetValue(t.Key, out o) && o is int && (int)o >= t.Value[0] && (int)o <= t.Value[1] && (int)o != t.Value[2]) tuned[t.Key] = (int)o;
            }
            return tuned.Count > 0 ? tuned : null;
        }

        // A user's accessibility aids ({font, spacing, vision, strength, needs, aids}) from JSON, keeping only known
        // values; null when nothing is on. The engine checks them again (settings.js accessibility).
        static Dictionary<string, object> ReadAccess(string json)
        {
            if (string.IsNullOrEmpty(json)) return null;
            Dictionary<string, object> v;
            try
            {
                v = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(json);
            }
            catch (ArgumentException)
            {
                return null;
            }
            catch (InvalidOperationException)
            {
                return null;
            }
            if (v == null) return null;
            object o;
            var font = v.TryGetValue("font", out o) && o is string && Array.IndexOf(Fonts, o) >= 0 ? (string)o : null;
            var spacing = v.TryGetValue("spacing", out o) && "wide".Equals(o) ? "wide" : null;
            var vision = v.TryGetValue("vision", out o) && o is string && Array.IndexOf(Visions, o) >= 0 ? (string)o : null;
            var strength = vision != null && v.TryGetValue("strength", out o) && o is int && (int)o > 0 && (int)o <= 100 ? (int)o : 100;
            // needs once each, in Needs order; aids that are known and true or false
            // JavaScriptSerializer gives a JSON array as an ArrayList
            var picked = v.TryGetValue("needs", out o) && o is System.Collections.IList ? ((System.Collections.IList)o).Cast<object>().ToArray() : new object[0];
            var needs = Needs.Where(n => Array.IndexOf(picked, n) >= 0).ToArray();
            var aids = new Dictionary<string, bool>();
            var own = v.TryGetValue("aids", out o) ? o as Dictionary<string, object> : null;
            if (own != null)
            {
                foreach (var id in Aids)
                {
                    if (own.TryGetValue(id, out o) && o is bool) aids[id] = (bool)o;
                }
            }
            if (font == null && spacing == null && vision == null && needs.Length == 0 && aids.Count == 0) return null;
            return new Dictionary<string, object>
            {
                { "font", font }, { "spacing", spacing }, { "vision", vision }, { "strength", vision != null ? (object)strength : null },
                { "needs", needs }, { "aids", aids },
            };
        }

        // The user's hues, one per theme ({"fjord":40}); a bare number (saved before hues were per theme, or the
        // config's while the user has none) applies to every theme, and the engine resolves either.
        static object Hues(string saved)
        {
            int hue;
            if (!int.TryParse(saved, out hue))
            {
                var map = ReadHues(saved);
                if (map != null) return map;
                hue = Settings.GetIntSetting("SitecoreThemes.Hue", 0);
            }
            return hue > 0 && hue < 360 ? (int?)hue : null;
        }

        // Softlight was Fjord's light palette turned half way round the colour wheel (settings.js migrateSoftlight):
        // its users get Fjord at that hue plus any hue they had given Softlight. The module has no Light mode, so
        // Fjord follows the OS.
        const int SoftlightHue = 180;
        static string FromSoftlight(string saved)
        {
            var hues = ReadHues(saved) ?? new Dictionary<string, int>();
            int own;
            if (!hues.TryGetValue("softlight", out own) && !int.TryParse(saved, out own)) own = 0;
            hues.Remove("softlight");
            var turned = (SoftlightHue + own) % 360;
            if (turned > 0) hues["fjord"] = turned;
            else hues.Remove("fjord");
            return new JavaScriptSerializer().Serialize(hues);
        }

        static Dictionary<string, int> ReadHues(string saved)
        {
            if (string.IsNullOrEmpty(saved)) return null;
            try { return new JavaScriptSerializer().Deserialize<Dictionary<string, int>>(saved); }
            catch (Exception e) when (e is ArgumentException || e is InvalidOperationException) { return null; }
        }

        // GET ?db=master&id={...}: where an item is stored, {"resource":bool,"sql":bool} (Item info's Stored pill): in the
        // items as resources files, the database, or both (a database copy that hides the resource item). 404 for a user
        // not signed in to the Sitecore client (an extranet user signed in on the site gets nothing), an item they cannot
        // read, or a database whose first provider is not Sitecore's composite one. Read-only, and a plain JSON object, so
        // another site can neither change anything through it nor read it.
        static void Location(HttpContextBase context)
        {
            var db = ClientDb(context);
            var composite = db?.GetDataProviders().FirstOrDefault() as CompositeDataProvider;
            ID id;
            AggregatedItemLocations at = null;
            if (composite != null && ID.TryParse(context.Request.QueryString["id"], out id) && db.GetItem(id) != null)
                at = composite.GetItemLocations(new[] { id }, new CallContext(db.DataManager, 1)).FirstOrDefault();
            if (at == null) context.Response.StatusCode = 404;
            else
            {
                context.Response.ContentType = "application/json";
                context.Response.Cache.SetCacheability(HttpCacheability.NoCache);
                context.Response.Write(new JavaScriptSerializer().Serialize(new { resource = at.IsResource(), sql = at.IsSql() }));
            }
            context.ApplicationInstance.CompleteRequest();
        }

        // The database ?db= names, for a user signed in to the Sitecore client; null for anyone else.
        static Database ClientDb(HttpContextBase context)
        {
            var user = Sitecore.Context.User;
            var client = user != null && user.IsAuthenticated && (user.IsAdministrator || user.IsInRole("sitecore\\Sitecore Client Users"));
            var name = context.Request.QueryString["db"];
            return client && name != null && DbName.IsMatch(name) ? Factory.GetDatabase(name, false) : null;
        }

        static string StartPath(SiteInfo site) => FileUtil.MakePath(site.RootPath, site.StartItem).TrimEnd('/');

        // GET ?db=master&id={...}&lang=en: the item's page on the website, {"site":"website","url":"https://..."} (Item
        // info's Navigate menu), or {"site":null,"url":null} for an item with no page: one outside every site, or
        // without a layout. The site is the one in Sitecore's own list (its site providers', so SXA's too) whose start
        // item the item is, or sits under: the deepest such start item, and among sites sharing it the one in the item's
        // language, else the first. Sitecore's own sites (isInternal) and the core database have no pages. The link
        // manager writes the URL, so it follows the site's scheme, virtual folder and language, and the link provider's
        // settings; its host is the site's targetHostName where it has one, else this server's. 404 as for Location.
        // Read-only, and a plain JSON object.
        // A site is matched by path alone: Sitecore's resolver also wants the site's language to be the item's
        // (Rendering.SiteResolvingMatchCurrentLanguage), which would leave a site's other languages without a link.
        static void Url(HttpContextBase context)
        {
            var db = ClientDb(context);
            if (db == null)
            {
                context.Response.StatusCode = 404;
                context.ApplicationInstance.CompleteRequest();
                return;
            }
            ID id;
            Language lang;
            var item = db.Name != "core" && ID.TryParse(context.Request.QueryString["id"], out id)
                && Language.TryParse(context.Request.QueryString["lang"] ?? "", out lang) ? db.GetItem(id, lang) : null;
            SiteInfo site = null;
            // a layout for any device counts
            if (item != null && (item[Sitecore.FieldIDs.FinalLayoutField] != "" || item[Sitecore.FieldIDs.LayoutField] != ""))
            {
                var path = item.Paths.FullPath + "/";
                site = SiteContextFactory.Sites
                    .Where(s => !s.IsInternal && !string.IsNullOrEmpty(s.RootPath) && !string.IsNullOrEmpty(s.StartItem)
                        && path.StartsWith(StartPath(s) + "/", StringComparison.OrdinalIgnoreCase))
                    .OrderByDescending(s => StartPath(s).Length)
                    .ThenByDescending(s => string.Equals(s.Language, item.Language.Name, StringComparison.OrdinalIgnoreCase))
                    .FirstOrDefault();
            }
            string url = null;
            if (site != null)
            {
                // Written inside the site, as one of its own pages would write it: SXA picks the link provider by the
                // context site, and a project's URL builder may read it too (one put this request's own site's folder,
                // /sitecore/shell, in front of the path). In normal mode, whatever mode the user last had the site in,
                // so no sc_mode lands in the link; and in the item's database, so the builder finds the item it is given.
                var target = new SiteContext(site);
                target.SetDisplayMode(DisplayMode.Normal, DisplayModeDuration.Temporary);
                using (new SiteContextSwitcher(target))
                using (new DatabaseSwitcher(item.Database))
                    url = LinkManager.GetItemUrl(item, new ItemUrlBuilderOptions { Site = target, SiteResolving = false, AlwaysIncludeServerUrl = true, Language = item.Language });
                // a site also bound to this server's host name gets this server from the link manager: its public host
                // is the one asked for here
                Uri built;
                if (!string.IsNullOrEmpty(site.TargetHostName) && Uri.TryCreate(url, UriKind.Absolute, out built))
                    url = new UriBuilder(built) { Host = site.TargetHostName.Split(':')[0] }.Uri.AbsoluteUri;
            }
            context.Response.ContentType = "application/json";
            context.Response.Cache.SetCacheability(HttpCacheability.NoCache);
            context.Response.Write(new JavaScriptSerializer().Serialize(new { site = url == null ? null : site.Name, url }));
            context.ApplicationInstance.CompleteRequest();
        }

        // POST any of theme=<id>, hue=<0-359> with hueTheme=<id>, env=<prod|staging|qa|dev|sandbox|local|beta>,
        // phase=<dawn|day|dusk|night>, scheme=<blue|olive|silver|red>, off=<1 or empty> with an X-SCT header, which a
        // cross-site form cannot send.
        static void Save(HttpContextBase context)
        {
            var user = Sitecore.Context.User;
            var theme = context.Request.Form["theme"];
            var hue = context.Request.Form["hue"];
            var hueTheme = context.Request.Form["hueTheme"];
            var env = context.Request.Form["env"];
            var phase = context.Request.Form["phase"];
            var scheme = context.Request.Form["scheme"];
            var title = context.Request.Form["title"];
            var tint = context.Request.Form["tint"];
            var mode = context.Request.Form["mode"];
            var access = context.Request.Form["accessibility"]; // JSON, or empty for none
            var tuning = context.Request.Form["tuning"]; // JSON, or empty for the theme's own colours
            var reset = context.Request.Form["reset"] == "1"; // back to the config's title, tint, mode and environment
            var off = context.Request.Form["off"]; // 1: the module off for this user; empty: on again
            int degrees = 0;
            if (context.Request.HttpMethod != "POST" || context.Request.Headers["X-SCT"] != "1"
                || user == null || !user.IsAuthenticated
                || (theme == null && hue == null && env == null && phase == null && scheme == null && title == null && tint == null && mode == null && access == null && tuning == null && off == null && !reset)
                || (off != null && off != "" && off != "1")
                || (theme != null && !ThemeId.IsMatch(theme))
                || (hue != null && !(int.TryParse(hue, out degrees) && degrees >= 0 && degrees < 360 && hueTheme != null && ThemeId.IsMatch(hueTheme)))
                || (env != null && !EnvId.IsMatch(env))
                || (phase != null && !PhaseId.IsMatch(phase))
                || (scheme != null && !SchemeId.IsMatch(scheme))
                || (title != null && (title.Length > 40 || Control.IsMatch(title)))
                || (tint != null && !TintId.IsMatch(tint))
                || (mode != null && !ModeId.IsMatch(mode))
                || (access != null && access.Length > 1000)
                || (tuning != null && tuning.Length > 200))
                context.Response.StatusCode = 400;
            else
            {
                if (reset)
                {
                    foreach (var key in new[] { TitleKey, TintKey, ModeKey, EnvKey }) user.Profile.SetCustomProperty(key, "");
                }
                if (title != null) user.Profile.SetCustomProperty(TitleKey, "v:" + title.Trim());
                if (tint != null) user.Profile.SetCustomProperty(TintKey, "v:" + tint.ToLowerInvariant());
                if (mode != null) user.Profile.SetCustomProperty(ModeKey, "v:" + mode);
                if (access != null)
                {
                    var aids = ReadAccess(access);
                    user.Profile.SetCustomProperty(AccessKey, aids == null ? "" : new JavaScriptSerializer().Serialize(aids));
                }
                if (tuning != null)
                {
                    var tuned = ReadTuning(tuning);
                    user.Profile.SetCustomProperty(TuningKey, tuned == null ? "" : new JavaScriptSerializer().Serialize(tuned));
                }
                if (theme != null) user.Profile.SetCustomProperty(ThemeKey, theme);
                if (hue != null)
                {
                    var hues = ReadHues(user.Profile.GetCustomProperty(HueKey)) ?? new Dictionary<string, int>();
                    if (degrees > 0) hues[hueTheme] = degrees;
                    else hues.Remove(hueTheme);
                    user.Profile.SetCustomProperty(HueKey, new JavaScriptSerializer().Serialize(hues));
                }
                if (env != null) user.Profile.SetCustomProperty(EnvKey, env);
                if (phase != null) user.Profile.SetCustomProperty(PhaseKey, phase);
                if (scheme != null) user.Profile.SetCustomProperty(SchemeKey, scheme);
                if (off != null) user.Profile.SetCustomProperty(OffKey, off);
                user.Profile.Save();
                context.Response.StatusCode = 204;
            }
            context.ApplicationInstance.CompleteRequest();
        }
    }

    // Holds back an HTML response until its <head ...> tag has passed, then writes the tag right after it
    // (or before <body> when there is no head), so the loader runs before the page's own scripts and styles.
    // Anything that is not a 200 text/html page, or has neither tag in its first Limit bytes, passes through unchanged.
    class HeadInjector : Stream
    {
        const int Limit = 256 * 1024;
        readonly Stream inner;
        readonly HttpResponseBase response;
        readonly Func<string> tag;
        MemoryStream pending = new MemoryStream();

        public HeadInjector(Stream inner, HttpResponseBase response, Func<string> tag)
        {
            this.inner = inner;
            this.response = response;
            this.tag = tag;
        }

        public override void Write(byte[] buffer, int offset, int count)
        {
            if (pending == null)
            {
                inner.Write(buffer, offset, count);
                return;
            }
            pending.Write(buffer, offset, count);
            var at = Find();
            if (at < 0 && IsHtml && pending.Length < Limit) return;
            Release(at);
        }

        bool IsHtml => response.StatusCode == 200 && (response.ContentType ?? "").StartsWith("text/html", StringComparison.OrdinalIgnoreCase);

        int Find() => IsHtml ? InsertAt(pending.GetBuffer(), (int)pending.Length) : -1;

        void Release(int at)
        {
            var bytes = pending.GetBuffer();
            var length = (int)pending.Length;
            pending = null;
            if (at < 0)
            {
                inner.Write(bytes, 0, length);
                return;
            }
            var insert = (response.ContentEncoding ?? Encoding.UTF8).GetBytes(tag());
            inner.Write(bytes, 0, at);
            inner.Write(insert, 0, insert.Length);
            inner.Write(bytes, at, length - at);
        }

        // after the '>' of <head ...>, else at <body, else -1 (ASCII markup reads the same in UTF-8 and single-byte encodings)
        static int InsertAt(byte[] bytes, int length)
        {
            var text = Encoding.ASCII.GetString(bytes, 0, length);
            var head = Regex.Match(text, @"<head(\s[^>]*)?>", RegexOptions.IgnoreCase);
            if (head.Success) return head.Index + head.Length;
            return text.IndexOf("<body", StringComparison.OrdinalIgnoreCase);
        }

        public override void Flush()
        {
            if (pending == null) inner.Flush();
        }

        public override void Close()
        {
            if (pending != null) Release(Find());
            inner.Close();
        }

        public override bool CanRead => false;
        public override bool CanSeek => false;
        public override bool CanWrite => true;
        public override long Length => throw new NotSupportedException();
        public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }
        public override int Read(byte[] buffer, int offset, int count) => throw new NotSupportedException();
        public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();
    }
}
