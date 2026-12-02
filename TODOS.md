# TODOS

## Collection

### Rarity filter with language normalisation

**What:** Add a rarity chip to the Cards-tab filter bar and the set page.

**Why:** Collectors filter by rarity ("all my Illustration Rares"), and it was cut from the first filter round to keep the chip bar small.

**Context:** `rarity` exists only after a per-card detail fetch, and TCGdex returns it localised (ja, it and en strings differ), so the filter needs a mapping to one canonical value per language before chips can match across a collection that mixes languages. Starts after the details backfill (`CatalogCardDex` and `saveDetail`) has shipped. Approved as a TODO in the 2026-12-01 eng review (D7).

**Effort:** M
**Priority:** P3
**Depends on:** Details backfill; Cards-tab filter bar

### Make a binder from this card

**What:** After a scan or on the card page, offer "Make a binder from this card's set" and pre-select its set.

**Why:** The scan shortcut tells you which binders a card joined; when it joined none, one tap should start the right binder.

**Context:** Approved as a TODO in the 2026-12-01 eng review (D8), re-scoped by the slot-binder revision: the prompt now creates a set binder (`Binder` with kind `set`, setId, lang) instead of saving a filter. Starts after set binders and the scan "Joined" line exist.

**Effort:** S
**Priority:** P3
**Depends on:** Set binders; scan "Joined" line

### Per-binder language-exact fill rule

**What:** A per-binder setting so a pocket fills only when you own a copy in that binder's language.

**Why:** A collector keeping a pure Italian binder does not want an English copy to fill an Italian pocket. Today any copy of the card, in any language or variant, fills a pocket, the same rule as the Sets ring.

**Context:** Approved as a TODO in the 2026-12-02 slot-binder eng re-review (D6) after D4 chose the simple rule. Needs a language on the `Binder` row (and on picked slots), a second counting rule next to `setCompletion` in `dex/completion.ts`, and a decision on whether the Sets ring should follow. Revisit when a language collector asks for it.

**Effort:** M
**Priority:** P3
**Depends on:** Binder and BinderSlot tables (eng re-review D1, D3, D5)

### Page-gap overview strip on the binder page

**What:** A strip of mini pages under the binder page showing which pages have gaps, tap a mini page to jump.

**Why:** The progress-bar handle jumps through pages, but it does not show where the missing cards are; the strip answers "what am I missing across the whole binder" at a glance.

**Context:** Variant C of the 2026-12-02 design exploration (`~/.gstack/projects/pokemon-scanner/designs/binder-page-20261202/variants.html`); the user chose A+ for round one. Proposed as a TODO in the pocket-page design review. Needs the pocket page and per-page owned counts from `binderPage()`.

**Effort:** M
**Priority:** P3
**Depends on:** Binder page (design review T1)

### Owned-progress gauge on the binder page

**What:** A small gauge (ring or arc) on the binder page showing how complete the binder is, separate from the page bar.

**Why:** The bar's gold fill used to show owned progress while the white handle showed the page, and the two together looked like a bug (the fill stopped short of the handle). On 2026-12-02 the gold was changed to follow the handle, so the only owned-progress signal is now the "34 of 207" text; a gauge would bring the visual back without sharing the bar.

**Context:** `ui/ProgressHandle.tsx` (single-page binders still use the fill for owned progress). `ui/CompletionRing.tsx` already draws a ring for the Sets screen and could be reused. Needs a DESIGN.md entry (gold is allowed for progress) and a place in the header area that does not crowd the "34 of 207" line.

**Effort:** S
**Priority:** P3
**Depends on:** Binder page
