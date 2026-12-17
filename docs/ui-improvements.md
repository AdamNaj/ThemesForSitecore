# UI improvements

Themes for Sitecore carries a set of improvements to the Sitecore Content Management UIs that help anyone, whatever
their needs: buttons and information Sitecore lacks, a preview you can size, the Content Editor and the Experience
Editor opening where you left them, a command palette. Like the [accessibility aids](accessibility.md), they work
under every theme, change nothing on the server, and are undone the moment they are switched off.

This page describes every improvement: what it is for and what changes. Each has a picture of the Sitecore 10.4
Content Editor in its own look (Native) with it off and on, where there is something to see.

## Switching them on

Open the extension's popup, then **Settings** and the **UI improvements** tab (with the Sitecore module, its theme
picker has the same section). Each improvement has its own switch, grouped as on this page. They are all on by default
on every site, under every theme and Native; switch off the ones you do not want. **Reset to defaults** takes your
choices back.

Every setting is per site, and each browser keeps its own.

## Contents

- [In the Content Editor](#in-the-content-editor): [Image preview](#image-preview), [Field sizes](#field-sizes), [Character limits](#character-limits), [Section errors and warnings](#section-errors-and-warnings), [Locked fields](#locked-fields), [Back, forward, expand and collapse](#back-forward-expand-and-collapse), [Item info](#item-info), [Field menu](#field-menu), [Listed items](#listed-items), [Where am I](#where-am-i), [Sticky item header](#sticky-item-header), [Content tab first](#content-tab-first), [Quiet ribbon](#quiet-ribbon), [Type to search](#type-to-search)
- [Back where you left off](#back-where-you-left-off): [Remember Content Editor state](#remember-content-editor-state), [Remember Experience Editor state](#remember-experience-editor-state)
- [Keys](#keys): [Command palette](#command-palette), [Shortcuts help](#shortcuts-help)
- [On the Desktop](#on-the-desktop): [Window snap](#window-snap)

## In the Content Editor

### Image preview
<!-- aid:image-preview f89d0ca38b -->

**What it is for.** An Image field shows its image as a thumbnail at most 128px tall, whatever the image, so a wide
banner shows as a strip and the detail of a photo cannot be made out without opening it in the Media Library.

**What changes.** The preview's bottom-right corner gets a handle: drag it to make the preview taller or shorter, down
to 32px. Three buttons on the right of the line under the preview choose how the image sits in it. Normal shows it as
Sitecore does, the thumbnail at its own size in the top-left corner. Fill covers the whole preview with it, cropping
what sticks out. Fit shows the whole image as large as the preview allows, centred in it. For Fill and Fit the image comes from
Sitecore's media handler as tall as the preview needs on your display, so a large preview is sharp. Clicking the image
opens the media browser, as clicking round it always did; pressing or dragging the handle does not. The height and the choice
apply to every Image field, wherever Sitecore draws one: the Content Editor, the field editor and dialogs such as
PowerShell Extensions' Read-Variable with its image editor, unless you give one Image field a height of its own by
clicking its corner, as [Field sizes](#field-sizes) describes. They live in the site's own localStorage, so
each browser remembers its own. A screen reader
hears the buttons as a group named "Image preview size", each pressed or not. The handle is for the mouse only.

<!-- shots:image-preview -->
**On:** by default, under every theme and Native · **Where:** the Desktop and Content Editor

**Off**

![Image preview, off](ui-improvements/image-preview-off.png)

**On**

![Image preview, on](ui-improvements/image-preview-on.png)

_On, the preview dragged to 220px and set to Fill._
<!-- /shots:image-preview -->

### Field sizes
<!-- aid:field-sizes f95f5d6bfc -->

**What it is for.** Sitecore draws its larger fields at a fixed height, whatever they hold: a Rich Text preview and a
TreelistEx 150px tall, a Treelist 220px, a Multilist 250px, a Checklist 150px and a Multi-Line Text box 80px. A long
list scrolls inside a small box, and a field with one line in it takes a box many times its size. Sitecore gives some of
these fields a thin bar to drag under them; Treelist and TreelistEx fields have none.

**What changes.** Rich Text, Multi-Line Text, Multilist, Treelist, TreelistEx and Checklist fields get a handle in their
bottom-right corner, as an Image field's preview does: drag it to make the field taller or shorter, down to 32px. The
rich text preview, the text box, the lists, the tree and the checkboxes fill the new height.

Every field is sized with the others of its type: drag one Multilist and every Multilist on the page moves with it as
you drag, and keeps the height. A field can have a height of its own instead: it moves alone, the others of its type
leave it be, and its corner is tinted in the theme's accent colour so you can tell it apart. A click or a right-click
on the corner opens a menu that says which the field follows, with a tick beside it:

- **Sized with all Multilist fields**, beside the type's height (or "Sitecore's height" when no Multilist has been
  dragged yet). Picking it puts a field with its own height back with its type, at the type's height.
- **Its own height**, beside the field's own height. Picking it keeps the height the field has now as its own, so you
  can drag it on its own afterwards.
- **Reset Multilist fields to Sitecore's height**, once the type has been dragged. A field with its own height keeps it.

Escape, or a click anywhere else, closes the menu. Image fields follow the same rules, and [Field menu](#field-menu)
has the same switch for the keyboard. Fields are told apart by their template field's ID, and Treelist and TreelistEx
fields, whose markup carries none, by their name. Sitecore's own bar under a field gives way to the handle; a height
saved with it shows until you drag one here. The heights live in the site's own localStorage, so each browser
remembers its own. The handle is for the mouse only.

<!-- shots:field-sizes -->
**On:** by default, under every theme and Native · **Where:** the Desktop and Content Editor

**Off**

![Field sizes, off](ui-improvements/field-sizes-off.png)

**On**

![Field sizes, on](ui-improvements/field-sizes-on.png)

_On, a right-click on the Text field's corner: the menu that says which height the field follows._
<!-- /shots:field-sizes -->

### Character limits
<!-- aid:field-length 52d5ee0ec7 -->

**What it is for.** A text field's length limit lives in its validation rules, which the Content Editor never shows.
Sitecore marks the field red once the text is too long, after its validators run, and only says what the limit was in
the marker's tooltip, so you find out after you have written too much.

**What changes.** Every Single-Line and Multi-Line Text field shows how many characters it holds under its right edge
("28 characters"), updated as you type, in the Content Editor and in the field editor the Experience Editor opens. A
field with a length limit shows it too ("28 / 40"). Once it is nine tenths full it says how many characters are left
("36 / 40, 4 left") in bold, and past the limit how many are too many ("45 / 40, 5 too many"), in bold with a red wavy
underline, so the words carry the state and the colour only adds to it. A line break in a Multi-Line Text field counts
as two characters, as Sitecore counts it once saved.

The limit is the smallest of the field's rules that are Sitecore's Max Length validator, from its Quick Action Bar,
Validate Button, Validator Bar and Workflow, and the same four on its field type (under /sitecore/system/Settings/
Validation Rules/Field Types), and the field's Validation regex when that is only a length, such as `^.{0,40}$`. They
are read through Sitecore's Item Service, as you, once per field for the page's life, after the editor has drawn.
Custom validators cannot be read, so their fields show the count alone. On an install with the Item Service shut off
every field still shows its count, with no limits, and Integer and Number fields, which Sitecore draws the same way,
are counted too.

<!-- shots:field-length -->
**On:** by default, under every theme and Native · **Where:** the Desktop and Content Editor

**Off**

![Character limits, off](ui-improvements/field-length-off.png)

**On**

![Character limits, on](ui-improvements/field-length-on.png)

_On, the title typed two characters past its Max Length 40 rule._
<!-- /shots:field-length -->

### Section errors and warnings
<!-- aid:section-issues d05b119b73 -->

**What it is for.** Sitecore marks a field that fails validation with a red or yellow bar beside it, and nothing else.
In a collapsed section, or one scrolled out of view, the bar cannot be seen, so a problem waits there until the item
is saved or sent through workflow.

**What changes.** Each section's title bar says on its right how many of its fields have errors and how many have
warnings ("1 error", "2 warnings"), in a red and an amber badge, in words so the state does not hang on the colour.
The badges sit centred on the title; a title bar too short to hold them with room to spare grows a little while they
show. A collapsed section counts too. The counts follow Sitecore's own markers, so they change each time Sitecore validates,
as you leave a field. Each badge is a button: pressing it opens the section if it is closed and goes to the first field
with an error (or a warning), and to the next one on each press after. Hovering it shows Sitecore's messages, and a
screen reader hears the counts with the section's toggle. A section with nothing to report shows nothing. It works wherever Sitecore draws its sections: the
Content Editor and the field editor dialogs.

<!-- shots:section-issues -->
**On:** by default, under every theme and Native · **Where:** the Desktop and Content Editor

**Off**

![Section errors and warnings, off](ui-improvements/section-issues-off.png)

**On**

![Section errors and warnings, on](ui-improvements/section-issues-on.png)

_The Data section closed, its Title typed past its Max Length 40 rule._
<!-- /shots:section-issues -->

### Locked fields
<!-- aid:locked-fields d353f52d68 -->

**What it is for.** On an item someone else has locked, one you have no write access to, or a protected one, Sitecore
shows a warning over the fields and makes them read-only, but a read-only field looks almost like one you can edit,
a shade greyer, so you find out when typing does nothing.

**What changes.** A Single-Line or Multi-Line Text field you cannot edit has a padlock on its right and a faint
diagonal hatch, and the warning over a locked item the same hatch. The hatch is drawn in the field's own text colour
and the padlock in a mid grey, so both show under light and dark themes.

<!-- shots:locked-fields -->
**On:** by default, under every theme and Native · **Where:** the Desktop and Content Editor

**Off**

![Locked fields, off](ui-improvements/locked-fields-off.png)

**On**

![Locked fields, on](ui-improvements/locked-fields-on.png)

_Home drawn as Sitecore draws an item someone else has locked._
<!-- /shots:locked-fields -->

### Back, forward, expand and collapse
<!-- aid:section-toggle 7e3af46958 -->

**What it is for.** Going back to the item you had open before takes the ribbon's Navigate tab, then Back. An item's
fields come in sections, and Sitecore opens or closes them one caption at a time, so reaching a field in a closed
section, or getting a long item down to its captions, takes a click per section.

**What changes.** Four buttons in the editor's tab bar, left of the section navigator. Back (a chevron pointing left)
and Forward (pointing right) do what Navigate > Back and Forward do on the ribbon, through Sitecore's own history of
the items you opened. Expand all sections (two chevrons pointing apart) opens every section, Collapse all sections
(two chevrons pointing together) closes them; they click Sitecore's own captions, so Sitecore remembers each section
open or closed as it does for a single click. A button with nothing to do is greyed out: Back and Forward whenever the
ribbon's are, Expand all when every section is open and Collapse all when every one is closed. The four buttons and
the navigator beside them are drawn flat, with no frame, and shaded while the pointer is on one. A screen reader hears
each button's name, and that a greyed-out one is unavailable.

The mouse's back and forward buttons do the same as Back and Forward while the pointer is anywhere in a Content
Editor, its tree, ribbon and fields included, instead of the browser's back and forward, which leave the page (in the
Desktop, for an empty Desktop). Outside a Content Editor they keep the browser's.

<!-- shots:section-toggle -->
**On:** by default, under every theme and Native · **Where:** the Desktop and Content Editor

**Off**

![Back, forward, expand and collapse, off](ui-improvements/section-toggle-off.png)

**On**

![Back, forward, expand and collapse, on](ui-improvements/section-toggle-on.png)
<!-- /shots:section-toggle -->

### Item info
<!-- aid:item-info dc556b91fc -->

**What it is for.** When an item was last changed, by whom, and whether it is live are spread over the Statistics
section (hidden with the standard fields), the version menu and the web database. Copying an item's ID or opening the
templates it inherits from takes several clicks and a search.

**What changes.** A small panel at the right of the item's header. Its top pill says how long ago the version you are
editing was modified and by whom ("2 hours ago · jsmith"); its tooltip has the full date and the user's domain. The
pill below compares the web database with what the next publish would put there in this language: master's newest
version that its publishing settings let go live. "Published · v3" means that version is live. An item that cannot go
live and has nothing in web gets one grey pill: "Never publishes" (its Publishable box unticked), "Publishes from 12
Nov", "Not publishable" or "Not for web" (its publishing targets leave out Internet). Otherwise the pill splits in two:
its left half says what is live ("Live v2", or "Not published"), its right half the one thing to know next, most
serious first. In red, "comes down on next publish" or "back to v1 on next publish" when the item or the live version
can no longer be published, and "not in master" when web holds a version master no longer has. In grey, when settings
hold back the newest version on purpose: "v3 not publishable", "v3 from 12 Nov", or "until 30 Nov" while the item's
or version's end date is ahead. In blue, "v3 · Awaiting Approval" when the version that would go live is still in
workflow; in amber, "v3 ready to publish" when it is in a final state or the item has no workflow, and "edited since"
when the live version was changed after it was published. A screen reader hears both halves, and the tooltip says
each in a sentence, with anything the pill had no room for. The settings come from the item's Publishing Settings
dialog, read without opening it; the workflow state from the Review tab's workflow menu, where a state with no
workflow commands, such as Sample Workflow's Approved, counts as final.
With the Sitecore module deployed, or Sitecore PowerShell Extensions installed (Sitecore 10.1 and later), a small icon left of the top pill says where the item is
stored, in its tooltip and to a screen reader: a faint cylinder for "In database", a blue page for "In resource files"
(an item that lives only in the items as resources (.dat) files Sitecore and modules ship), and an amber warning
triangle for "Database overrides resource", a database copy of a resource item. That copy hides whatever newer version
a module or an upgrade ships in its resource files, so its tooltip says how to remove it (`dotnet sitecore itemres
cleanup`). The module is asked first, then SPE's item source service; with neither there is no icon.
**Copy** opens a menu of the item's and its template's name, path and ID; picking one copies it. **Navigate** opens a
menu of the item's template and the templates it inherits from, nested, with Sitecore's own (under
/sitecore/templates/System) left out; picking one opens it in the Content Editor.
For an item that has a page, Navigate starts with a **Website** group: one entry that opens the page in a new tab, in
the language open in the editor, with its address beside it. With the Sitecore module deployed the entry is named after
the site ("website") and the address is the one Sitecore itself would link to: the module finds the site in Sitecore's
own list of sites (SXA's among them) whose start item the item is or sits under, and Sitecore's link manager writes the
URL, at the site's `targetHostName` where it has one and on this server otherwise. Items outside every site, or without
a layout, get no entry. Without the module the entry reads "This server" and uses Sitecore's item ID link
(`/?sc_itemid=...&sc_mode=normal`): it shows for every item under /sitecore/content, with a layout or not, and opens in
whichever site the server's host name resolves to. A screen reader hears that the entry opens in a new tab.

The panel never holds up the editor: the pills fill in once the browser is idle, from the version list Sitecore shows
under the version button, the publishing settings, the module or SPE (for where the item is stored) and the workflow menu
only when web lacks the version that would go live; the page's address is asked for then too, and Navigate asks for the
template's inheritance only when it opens. Copy reads Quick Info, already in the page; with Quick Info switched off
there is no template to copy or open, so Navigate is left out unless the module finds the item a page.

Both buttons are menu buttons: Enter, Space or Down opens the menu with focus on its first entry, the arrows, Home and
End move, and Escape closes it with focus back on its button. A screen reader hears "Copied" after a copy.

The menus take their look from the theme: its panel, border, corner radius, font and highlight colour, with the rows
set inside the panel and rounded one step in from it, so a square theme keeps square rows. Under Native and the
Sitecore 10.4 and 10.5 themes the lit row is Sitecore's own menus' grey. IDs and paths show in full up to about 40
characters. A menu opens below its button, or above it when there is more room there, and fades in as it unfolds;
the button's arrow turns up while it is open. Pointing at an entry lights it as the arrows do, so only one row is ever
lit. After a copy, a check draws in where the value was ("Copied"), and the menu closes a moment later. The Reduced
motion aid, or the system's reduce motion setting, leaves only the fade.

<!-- shots:item-info -->
**On:** by default, under every theme and Native · **Where:** the Desktop and Content Editor

**Off**

![Item info, off](ui-improvements/item-info-off.png)

**On**

![Item info, on](ui-improvements/item-info-on.png)
<!-- /shots:item-info -->

### Field menu
<!-- aid:field-menu 4b55c9dfd1 -->

**What it is for.** The Content Editor shows a field's title, not its name, nor its raw value as Sitecore stores
it, and nothing says what type the field is or which template defines it. Finding the field's definition means searching the templates, moving a
raw value between items means the View tab's Raw values, and resetting one field to its standard value means the
Versions tab's Reset dialog and a search through every field of the item for the one you meant.

**What changes.** A click on a field's label opens a menu: the pointer turns to a hand over the label, and the small
arrow after it, faint until you point at the field, lights up. A click that ends a selection of the label's text does
not count, so the text can still be selected, and the links add-ons put in the label keep working. **Copy field
name** copies the field's name (not its title). **Copy raw value** copies its value as saved, the way Raw values shows
it (a link's XML, a list's IDs), or its standard value when it has none of its own. **Copy field type** copies the
type the template gives the field, as the template shows it (Single-Line Text, Treelist), and **Copy field type key**
the same in lower case (single-line text), the key Sitecore's `TypeKey` holds and code compares; the menu shows both
beside them. **Navigate to field** opens the
field's definition item under its template, and **Navigate to template** the template that defines the field, which can
be a base template; the menu shows the field's path and the template's name beside them. On a field that
[Field sizes](#field-sizes) can size, **Give it its own height** keeps the field's height for it alone, and on a field
that has one, **Size with all Multilist fields** (or its own type) puts it back with its type.

Two entries change the item and save at once, so they sit under a rule of their own and each asks first: the first
press says what the next one does, and only a second press does it. A double-click does not count as both, and moving
to another entry, closing the menu or waiting five seconds takes the first press back. **Paste raw value** reads the
clipboard on the first press ("Press again to paste 42 characters", with the text in its tooltip) and saves that text
as the field's raw value on the second; with nothing on the clipboard it says "Clipboard is empty" and does nothing.
The browser asks once per site whether it may see the clipboard. **Reset to standard value** ("Press again to reset")
resets the field as Sitecore's Reset Field Values dialog (Versions, Reset) does, without opening it. After either, the
item opens again to show the new value. With unsaved changes Sitecore first asks whether to save them: Yes saves the
old value back over the change, so save first.

The field's name, type and template come from Sitecore's Item Service, as you, once per field for the page's life, and the
raw value is read and pasted through it too. Fields whose controls do not name their field (dates, tree lists, rules)
are found by their label in the Reset dialog's page, read without opening it. With the Item Service shut off, Navigate
to field and Reset still work.

The label and its arrow are not Tab stops, so the editor keeps one stop per field: **Shift+F10** in a field opens its menu. The menu
works like Item info's: the arrows, Home and End move, Escape closes it with focus on the field's arrow. A screen reader
hears "Copied" after a copy, what the next press does after the first press of Paste or Reset (or that the clipboard is
empty), and "Pasted" or "Reset to standard value" after the change.

It looks like Item info's menus too, headed by the field's title, with an icon beside each entry. The values show a
faint bar until the Item Service answers; when it cannot, they say "Could not load" and the entries that need them are
greyed out.

<!-- shots:field-menu -->
**On:** by default, under every theme and Native · **Where:** the Desktop and Content Editor

**Off**

![Field menu, off](ui-improvements/field-menu-off.png)

**On**

![Field menu, on](ui-improvements/field-menu-on.png)
<!-- /shots:field-menu -->

### Listed items
<!-- aid:list-items f7eaa834ed -->

**What it is for.** A Treelist, a Multilist or a Droplink shows the items it holds by name only. Two items of the
same name in different folders look the same, nothing says where a listed item lives, and getting to one means
finding it in the content tree yourself.

**What changes.** In a list, each item's name is followed by the path of the item it sits under, a little fainter
than the name: the selected side of a Treelist, both lists of a Multilist and of a Multilist with Search, and the rows
of a TreelistEx. The path leaves out the `/sitecore` every path starts with: an item under Home shows
`/content/Home`. A list's paths start in one column, just past its longest name, so they read as a column of their
own. They follow the list as it scrolls and take a selected row's colour. A tree needs none, so the tree side of a
Treelist stays as it is.

Point at a listed item and a small arrow shows beside it; it goes when the pointer leaves the item. In a list the
arrow sits between the names and the paths, left of the item's path, in a gap kept for it. On a node of a Treelist's
tree, and on the item picked in a Droplink (point at the drop-down), it sits just after the name. A click on the
arrow opens that item in the Content Editor, as the Navigate entries of [Item info](#item-info) and
[Field menu](#field-menu) do, and scrolls the content tree to it. With unsaved changes Sitecore first asks whether to
save them.

The paths of a list box's items come from Sitecore's Item Service, as you, for the rows in view, once per item for
the page's life; a TreelistEx's rows carry theirs already. With the Item Service shut off those lists show names
only, and the arrow still works. A field whose source is in another database (the core database's editors, say)
lists items the Content Editor cannot open: they show no path, or the other database's, and Sitecore says the item
could not be found when its arrow is clicked. A Checklist's boxes do not say which item they stand for, so they get
neither a path nor an arrow.

The arrow is for the mouse and is not a Tab stop, and the paths are not read out: a screen reader hears each list as
Sitecore wrote it. From the keyboard, [Field menu](#field-menu)'s Copy raw value gives the listed items' IDs and the
[Command palette](#command-palette) opens an item by its ID.

<!-- shots:list-items -->
**On:** by default, under every theme and Native · **Where:** the Desktop and Content Editor

**Off**

![Listed items, off](ui-improvements/list-items-off.png)

**On**

![Listed items, on](ui-improvements/list-items-on.png)

_Sample Item's Base template field, the pointer on the selected template._
<!-- /shots:list-items -->

### Where am I
<!-- aid:where-am-i d9d0c4f445 -->

**What it is for.** The Content Editor's header shows only the item's name. Its path, and which language and version
you are editing, are elsewhere or hidden in Quick Info.

**What changes.** One line under the item's name: its path, language and version ("/sitecore/content/Home · English ·
version 1"), in the header's own help style.

<!-- shots:where-am-i -->
**On:** by default, under every theme and Native · **Where:** the Desktop and Content Editor

**Off**

![Where am I, off](ui-improvements/where-am-i-off.png)

**On**

![Where am I, on](ui-improvements/where-am-i-on.png)
<!-- /shots:where-am-i -->

### Sticky item header
<!-- aid:sticky-header b6f445f55e -->

**What it is for.** On a long item the header with the item's name and icon scrolls away with the first section, and
with it the answer to "which item am I editing?".

**What changes.** The header stays at the top of the editor while the fields scroll under it, across the editor's
whole width, a Treelist's list of selected items too. Where a theme's section titles stop short of the editor's edges, the header fades out sideways past them. It ends at a straight edge, with a small shadow on the fields below it. The header is
frosted: the fields under it show only as a faint blur, under the colour the header has in the theme (where a theme
draws it clear or as glass, the panel's colour behind it), kept in step with the theme, the light or dark setting, and the site's hue and tuning.
The warnings and the Quick Info section below it scroll as before. A field the editor scrolls to (picked in a
field search, Type to search's or an add-on's, or reached with Tab) stops just below the header, not under it.

<!-- shots:sticky-header -->
**On:** by default, under every theme and Native · **Where:** the Desktop and Content Editor

**Off**

![Sticky item header, off](ui-improvements/sticky-header-off.png)

**On**

![Sticky item header, on](ui-improvements/sticky-header-on.png)
<!-- /shots:sticky-header -->

### Content tab first
<!-- aid:content-tab 40a832b425 -->

**What it is for.** An item whose template gives it an editor of its own (a folder's Folder tab, a bucket's search,
a media folder's thumbnails) opens on that tab, so editing its fields takes an extra click every time.

**What changes.** Every item opens on its Content tab. It switches once, as the item loads: a tab you pick afterwards
stays picked until you open another item. This includes the Media Library, whose folders then open on their fields
rather than their thumbnails.

<!-- shots:content-tab -->
**On:** by default, under every theme and Native · **Where:** the Desktop and Content Editor

**Off**

![Content tab first, off](ui-improvements/content-tab-off.png)

**On**

![Content tab first, on](ui-improvements/content-tab-on.png)
<!-- /shots:content-tab -->

### Quiet ribbon
<!-- aid:quiet-ribbon 5e12199889 -->

**What it is for.** The ribbon shows dozens of commands you may never use. Fewer on screen means less to scan.

**What changes.** Each ribbon group gets a small × in its corner, shown on hover or focus; it hides that group. A strip
with hidden groups ends with a slim button as tall as a group, "»" over the number hidden, which shows them all again.
It never makes the ribbon taller. Hidden groups stay in the page (the command palette still finds their commands) and
the choice is kept per site, in this browser.

**How to use it.** Point at a group and click its ×, or Tab to it and press Enter. Click the » button to bring them
back.

**What a screen reader says.** "Hide the Sorting group, button" on each ×, and "Show 3 hidden groups, button" on the »
button.

<!-- shots:quiet-ribbon -->
**On:** by default, under every theme and Native · **Where:** the Desktop and Content Editor

**Off**

![Quiet ribbon, off](ui-improvements/quiet-ribbon-off.png)

**On**

![Quiet ribbon, on](ui-improvements/quiet-ribbon-on.png)
<!-- /shots:quiet-ribbon -->

### Type to search
<!-- aid:tree-keys cf35a67b98 -->

**What it is for.** Finding an item in a long tree with the arrows alone is slow, and Sitecore's search box leaves
the tree. An item with dozens of fields has the same problem in the editor: finding one field means scrolling past
the rest.

**What changes.** Typing searches the part of the Content Editor you are in and narrows it to what matches. A small
panel shows what you typed and how many match. Two magnifiers open a filter box that does the same search and keeps
it: one over the top right corner of the tree, one in the editor's tab bar, left of its buttons.

- **In the content tree** (a tree item has focus, or you last clicked anywhere in the tree): it searches the items
  the tree has loaded, by name and by template name ("sample" finds every Sample Item). Matching items stay, with the
  items above them faded as their path; the rest hide. Focus goes to the nearest match, and its template shows in
  the panel.
- **In the editor** (you last clicked in it, or its tabs have focus): it searches the fields by their labels and by
  their types ("rich" finds every Rich Text field, "droplink" every Droplink). A section with a match stays, opened
  if it was closed, showing only its matching fields; sections without one hide. The match is outlined, and its name
  and type show in the panel.
- Sitecore's own dialogs tell it the templates and the types (Change Template, the Template Builder and the
  Inheritance tab), asked when a search starts; the matches by template or type join the others a moment later.
  A user who cannot open those dialogs searches by name only.
- The letters typed match in that order, not only side by side: "qagk" finds QA Automated GreeneKing, "vid" finds
  VenueId.
- Typing in a field, a box or a rich text editor types there, as always.

**How to use it.** Click in the tree or in the editor (an empty spot will do), then type.

- More letters narrow the search; Backspace or Delete take the last one off (Delete does not delete the tree item
  while you search).
- Tab or Down moves to the next match, Shift+Tab or Up to the previous one.
- Enter picks the match: everything shows again, with the match in the middle of the view. A tree item opens, as
  Enter always does; in the editor the cursor goes into the field (in a rich text field, its editor box), and a
  section that was closed opens as it does when you click it, so it stays open for you next time.
- Clicking an item in the narrowed tree opens it, as Enter does. Clicking a field the search found, or the space
  beside it, picks that field as Enter does: everything shows again, the field in the middle of the view, its
  section open and staying open. A click into a rich text field's frame counts too.
- Escape puts everything back as it was, closed sections closed; Left, Right or a click elsewhere do too.
- The tree search covers the items the tree has loaded: open a node to search inside it.

**The filter boxes.** Click a magnifier and it opens into a rounded box; type a phrase.

- For as long as the phrase is there, its part shows only what matches: you can click into the fields left and edit
  them, open another item (its fields are narrowed the same way) or open tree items (their children are narrowed as
  they load).
- While you are in the box, one match is outlined, the first one to begin with, and the box says which it is of how
  many ("2 of 5"). Down moves to the next match and Up to the previous one, round again from the end.
- Enter picks the outlined match, and the phrase stays. A tree item opens, as a click opens it, and takes focus; a
  field comes to the middle of the view with the cursor in it, its section opened if it was closed.
- With focus on an item of the narrowed tree, Down and Up go from match to match as well, past the faded paths, and
  Enter opens the item, as always.
- The X in the box, or Escape, takes the phrase out and folds the box back to its magnifier. Everything shows
  again; a field you worked in meanwhile is in the middle of the view with its section open, and the tree comes
  back around the open item.
- Letters typed outside the box, in a part its phrase has narrowed, join the phrase.
- Typing a phrase does not mark the item as changed.

**What a screen reader says.** Each tree match as focus lands on it; for fields, which focus does not move to, the
panel says the field shown, its type and the count ("Title · Single-Line Text · 1 of 3"); for a tree match it says
the item's template. "No match" when nothing matches. Each magnifier is a button named "Filter the tree" or "Filter
the fields" that says whether its box is open; the box has the same name, and as the outlined match changes it reads
the match's name and the count ("Title · 2 of 5"); its X is "Close the filter".

<!-- shots:tree-keys -->
**On:** by default, under every theme and Native · **Where:** the Desktop and Content Editor

| Off | On |
|---|---|
| ![Type to search, off](ui-improvements/tree-keys-off.png) | ![Type to search, on](ui-improvements/tree-keys-on.png) |
<!-- /shots:tree-keys -->

<!-- shots:field-search -->
**Off**

![Type to search, in the editor, off](ui-improvements/field-search-off.png)

**On**

![Type to search, in the editor, on](ui-improvements/field-search-on.png)
<!-- /shots:field-search -->

<!-- shots:field-filter -->
**Off**

![The fields' filter box, off](ui-improvements/field-filter-off.png)

**On**

![The fields' filter box, on](ui-improvements/field-filter-on.png)
<!-- /shots:field-filter -->

## Back where you left off

### Remember Content Editor state
<!-- aid:ce-state f5c7ac7901 -->

**What it is for.** Sitecore opens the Content Editor on Home every time, with Quick Info open, so getting back to
the item you were working on means finding it in the tree again, and closing Quick Info again if you keep it closed.

**What changes.** The Content Editor opened from the Launchpad or the Desktop's start menu goes on to the item you
last had open in it, in the language and version you left it in, and opens or closes Quick Info as you last left
it. An
editor opened on an item (from the Workbox, the Experience Editor or a link) stays on that item, and is remembered
in its turn. The Media Library and the small editors in dialogs are left alone. The item and Quick Info's state live
in the site's own localStorage, so each browser remembers its own.

<!-- shots:ce-state -->
**On:** by default, under every theme and Native · **Where:** the Desktop and Content Editor

_Remember Content Editor state changes where the Content Editor opens, which a still picture cannot show: close it on an item, open it again from the Launchpad or the Desktop, and it is back on that item._
<!-- /shots:ce-state -->

### Remember Experience Editor state
<!-- aid:ee-state c04c65f728 -->

**What it is for.** The Experience Editor opens on the site's start page every time, so getting back to the page you
were editing means navigating to it again.

**What changes.** The Experience Editor opened on the start page, from the Launchpad or a typed address, reloads once
on the page you last had open in it, in the language you had it in, for the same site. A page you reach inside it,
through a link or the ribbon's Navigate, stays where it is, and so does an editor opened on an item (the Content
Editor's Experience Editor button). The page lives in the site's own localStorage.

<!-- shots:ee-state -->
**On:** by default, under every theme and Native · **Where:** the Experience Editor

_Remember Experience Editor state changes which page the Experience Editor opens on, which a still picture cannot show: leave it on a page, open it again from the Launchpad, and it is back on that page._
<!-- /shots:ee-state -->

## Keys

### Command palette
<!-- aid:command-palette 4397f81292 -->

**What it is for.** Reaching a ribbon command with the keyboard means finding its tab and then its button; going to
an item means walking the tree.

**What changes.** Ctrl+Shift+Space opens a palette of every ribbon command on the page, those on other tabs too, by
name and group ("Publish item · Publish"); one on another tab opens that tab, then runs. Typing an item path (`/sitecore/content/Home`) or ID (`{110D...}`)
offers to go to it, opening it in the editor and selecting it in the tree, with no search left open.

**How to use it.** Ctrl+Shift+Space, type a few letters, Up and Down to pick, Enter to run, Escape to close.

**What a screen reader says.** A combo box with a list of commands; the highlighted one as you move.

<!-- shots:command-palette -->
**On:** by default, under every theme and Native · **Where:** the Desktop and Content Editor, SPEAK apps and the Launchpad

**Off**

![Command palette, off](ui-improvements/command-palette-off.png)

**On**

![Command palette, on](ui-improvements/command-palette-on.png)
<!-- /shots:command-palette -->

### Shortcuts help
<!-- aid:shortcuts-help be0653d84d -->

**What it is for.** Sitecore's keyboard shortcuts are spread across tooltips and access keys, the aids and
improvements add their own, and nothing on the page says which of them are on.

**What changes.** F1 (or Ctrl+/) opens a cheat sheet for the frame you are in: Sitecore's shortcuts (from its ribbon's
access keys and key hints), the shortcuts of the aids and improvements running there, and every one of them and every
reading setting that is on,
each with a line on what it does. Plain F1 no longer opens the browser's help on these pages; Alt+F1 stays Sitecore's.

**How to use it.** F1 or Ctrl+/; Escape or Close to leave. In SPE's script editor Ctrl+/ comments a line, so use F1
there.

<!-- shots:shortcuts-help -->
**On:** by default, under every theme and Native · **Where:** the Desktop and Content Editor, SPEAK apps, the Launchpad and /sitecore/admin

**Off**

![Shortcuts help, off](ui-improvements/shortcuts-help-off.png)

**On**

![Shortcuts help, on](ui-improvements/shortcuts-help-on.png)
<!-- /shots:shortcuts-help -->

## On the Desktop

### Window snap
<!-- aid:window-snap 67a4c3cd6c -->

**What it is for.** Working in two Desktop windows side by side, the Content Editor beside the Media Library or a
second Content Editor, means dragging and resizing both by hand, every time.

**What changes.** A Desktop window snaps to the left or right half of the Desktop, as windows do in Windows. Dragged by
its title bar to the Desktop's left or right side, it shows where it will go and fills that half when you let go;
dragged to the top, it is maximized. Resting the pointer on a window's Maximize button opens two layouts beside it,
the left half and the right half. A snapped window stays a half when the browser window changes size, and dragged off
its half it gets back the size it had before.

**How to use it.** In a window, Ctrl+Alt+Left or Ctrl+Alt+Right snaps it to that half, Ctrl+Alt+Up maximizes it, and
Ctrl+Alt+Down gives a snapped or maximized window back its size. The keys act on the window in front.

<!-- shots:window-snap -->
**On:** by default, under every theme and Native · **Where:** the Desktop and Content Editor

_Window snap moves and sizes the Desktop's windows, which a still picture cannot show: press Ctrl+Alt+Left in a window, drag one to the Desktop's side, or rest the pointer on its Maximize button and pick a half._
<!-- /shots:window-snap -->

## Keeping this page current

Each improvement's section carries a stamp of its code (`<!-- aid:<id> <hash> -->`), and `npm test` fails when one
changed since its section was last shot. After changing one, read its section again, then run
`node tools/aid-docs.cjs <id>` to shoot it off and on in the live 10.4 Content Editor and stamp it (`--stamp <id>`
stamps without shooting, for a change nothing on screen shows). A new improvement needs a section here and a scene in
`tools/aid-docs.cjs`.
