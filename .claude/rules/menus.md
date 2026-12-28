---
paths:
  - "src/card-menus.js"
  - "src/card-selector.js"
  - "src/card-toolbar.js"
  - "src/history-info-panel.js"
  - "src/translations/*.json"
---

# Menus

## Menus: a cascade, always visible

- **A menu line's text as short as its neighbours'** (set by the user): never much longer than
  the others of its menu — the shortest words that say it, in every language (*All with
  tooltips*, *Tous avec infobulle*, not *All graphs, with tooltips*). A new line or a translation:
  compared with its menu's lines first.

How every menu is designed (the curve menu, a graph's, the info panel's, the options menu,
and any one to come):
- A menu has sections (*Display*, *Appearance*…), each line ▸ opening its submenu, and a
  submenu's line ▸ its own, at any depth — the selector's sub-attributes too. A submenu never replaces the content of the menu
  it comes from: it opens **over** it, right-aligned on it, level with its line — there is
  no room beside it.
- **If possible, the submenu fits within the menu that calls it, hiding nothing** (that menu
  widened so that its lines stay readable beside the submenu — the last line's too).
  Otherwise, the rules below.
- The cascade of calling menus always shows: a submenu is narrower than its calling menu,
  leaving 2 or 3 characters of each line visible — with the room there is: the line was
  read just before, its start is enough to recognize it and click it to change submenu. A
  menu fully hidden by its submenu is a dead end. (A guideline on how much shows, not a
  minimum to push.)
- The only exception: a submenu opened from the **last** line of its menu may be as wide as
  that menu **when it needs it** (no room otherwise) — unfolding from that last line, it hides
  no other line. "May": never because it's the last line alone — a narrow submenu on a last
  line leaves its line readable like any other (the code didn't apply this from 1.2.16 on —
  `_menuNeed` never widened a menu for its last line —, seen when Export ▸ Statistics ▸
  hid its line). That's why a section
  needing a wide submenu goes last: *Global* (the info panel's switch, the gesture
  thresholds) is the last section of the options menu (after *Export* and *Reset*; *Tests
  (beta)*, set apart, under it).
- **A menu really without room**, every other option used up: its lines' labels may be
  shortened (cut with '…').
- **A click on a line of a menu closes the submenu another of its lines opened; a line with a
  submenu then opens its own.** Not a special case: every line, every menu.
- **A switch acts by a click on the switch itself** — never by a click on its line's name
  (that click only closes the submenu another line opened: a switch it covered shows again).
  The keyboard (Enter on the line) toggles it.
- A menu follows what opened it (its line for a submenu; a label, a ⠿ zone, a field, a
  button for a menu) — the page, a dialog or its parent menu scrolled. Its display zone: the
  screen less what covers it (a sticky toolbar, Home Assistant's header) for a menu; for a
  submenu, its parent menu's box above (it never goes above it), the page's display zone
  below (it may go below its parent, not past the page's bottom, a sticky bottom toolbar,
  Home Assistant's). What goes past it is masked — cut there, not closed. It closes once
  **its own first line** is wholly out of its zone (the page's for a menu, its parent's box
  for a submenu), by the top or the bottom: its first line is level with its opener,
  scrolls with it, always the same height — the condition depends on the menu alone, the
  same for every menu —, and the line of margin keeps a submenu opened from its parent's
  first or last line from closing at the least scroll.
- One model for every menu and submenu, one code path (filled from what is true now, opened,
  refreshed after a choice, keyboard, focus, the close delay): a menu never behaves
  differently from another. Standardize and homogenize — never code a menu "the simplest
  way" beside the common model.
