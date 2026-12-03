---
# gstack: design-md-format=spec
name: Cimeli
description: "A display case where the cards are the star: quiet near-black chrome, flat panels, one gold action per screen."
colors:
  background: "#0C0B10"
  surface: "#16151C"
  track: "#34323F"
  text: "#FFFFFF"
  text-muted: "#AAAAAA"
  primary: "#D9B26A"
  on-primary: "#0C0B10"
  success: "#4CC38A"
  danger: "#E2774B"
typography:
  display:
    fontFamily: Space Grotesk
    fontWeight: 600
    fontSize: 24px
  title:
    fontFamily: Space Grotesk
    fontWeight: 600
    fontSize: 19px
  body:
    fontFamily: Inter
    fontWeight: 400
    fontSize: 16px
    lineHeight: 1.4
    fontFeature: tnum
  label:
    fontFamily: Inter
    fontWeight: 500
    fontSize: 15px
  caption:
    fontFamily: Inter
    fontWeight: 400
    fontSize: 13px
  micro:
    fontFamily: Inter
    fontWeight: 600
    fontSize: 11px
rounded:
  thumb: 4px
  control: 8px
  input: 10px
  row: 12px
  sheet: 20px
  chip: 18px
  handle: 22px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  hit: 44px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.input}"
    height: "{spacing.hit}"
  chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.chip}"
    height: "{spacing.hit}"
  chip-selected:
    backgroundColor: "{colors.text}"
    textColor: "{colors.background}"
    rounded: "{rounded.chip}"
    height: "{spacing.hit}"
  row:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.row}"
  segmented:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.input}"
  segmented-selected:
    backgroundColor: "{colors.track}"
    rounded: "{rounded.control}"
  sheet:
    backgroundColor: "{colors.background}"
    rounded: "{rounded.sheet}"
  pocket:
    backgroundColor: "{colors.background}"
    rounded: "{rounded.control}"
  progress-handle:
    backgroundColor: "{colors.text}"
    textColor: "{colors.background}"
    rounded: "{rounded.handle}"
    height: "{spacing.hit}"
  pocket-empty:
    backgroundColor: "{colors.background}"
    rounded: "{rounded.control}"
  progress-bar:
    backgroundColor: "{colors.track}"
    textColor: "{colors.primary}"
---

# Cimeli

## Overview

**Creative North Star:** A display case where the cards are the star. Chrome steps back; card art and gold progress carry the screen.
**Product context:** Cimeli is a mobile-first collector tool (iOS and Android, not iPhone-only) for Pokémon cards. You scan a card and it joins your catalogue; you browse by set, filter by Pokémon, artist, set, language and variant, and keep binders that mirror real ones: pages of pockets, owned cards filling slots, missing cards shown as ghosts with progress. The user is the collector; peers are card-catalogue apps.
**Mode per surface:** Operate for every screen (find, filter, add, check progress). No marketing or reading surfaces.
**Reference sites:** none; this documents the system already in `apps/mobile/src/ui/theme.ts` and `typography.ts` plus the decisions from the 2026-12 design reviews.
**Key characteristics:**
- Near-black ground with flat panels; no gradients, glows or shadows.
- One accent, gold, used only for the one primary action per screen, progress bars and favourites.
- Card art is the only bright thing on screen.
- 44pt targets everywhere; text follows the system text size.
- Binders look and behave like real binders: 3x3 pockets, pages, gaps shown.

## Colors

**Strategy:** Restrained. One accent (gold) plus tinted neutrals; status colors only for success and danger.
**Light or dark:** Dark, from the use scene: someone looking through their cards on a phone, often in the evening, where bright card art pops on a dark ground.
Neutrals are violet-tinted blacks (`background`, `surface`, `track`), not neutral grey, so panels read as layers of one material. `track` marks the selected segment and the empty part of a progress bar. `primary` (gold) is never decoration: one gold action per screen, progress bars and favourites. The selected chip is white on dark (`text` fill, `background` text), not gold. Contrast: `text-muted` on `background` is about 8.9:1 and `primary` on `background` about 9.6:1; keep body text at or above 4.5:1.

## Typography

Space Grotesk SemiBold carries titles, binder and set names and set codes (display voice); Inter 400 to 700 carries everything else, with tabular figures for counts, quantities and progress. Both ship bundled with the app (`@expo-google-fonts/space-grotesk` and `@expo-google-fonts/inter`, both licensed OFL 1.1) so there is no web loading. Each weight is its own font file; pick the face (`Inter_600SemiBold`), never `fontWeight` on a custom font, or iOS falls back to the system font. Justified exceptions: Space Grotesk and Inter are on the overused-faces list; they are kept because they are already in the app and the design canvas, are bundled offline, and changing them would be a redesign. Scale: 11 (pocket numbers), 13 to 15 (captions and labels), 16 (body), 19 (titles), 22 to 24 (screen titles). Text follows the system text size and wraps to two lines at the largest sizes; never truncate a filter value.

## Layout

Mobile-first, one column, portrait. Base unit 4; the scale in use is 4, 6, 8, 10, 12, 14, 16, 24. Screen padding 12 to 16; list rows have 8 padding and a 6 gap. Lists are rows (thumbnail 44x62, name, muted line, count), never card grids. A binder page is a strict 3x3 grid of pockets with an 8 gap inside a 12-padded `surface` panel; each pocket has the card aspect ratio 63:88. Chip bars scroll horizontally; a clipped chip is the scroll hint. No tablet or landscape layouts in v1; test on small phones (375x667) and large (430 wide) and at the largest text size.

## Elevation & Depth

Flat. Depth comes from tint (`background` to `surface` to `track`) and a 1px `surface` top border on sheets, never from shadows or glows. A sheet's backdrop is `background` at 70% opacity.

## Shapes

Radius hierarchy: 4 thumbnails, 8 small controls and pockets, 10 inputs and the segmented control, 12 rows and panels, 20 for the top corners of a bottom sheet, full (18 at 36pt tall, half the height at 44pt) for chips. A nested element's radius is its parent's radius minus the gap between them.

## Components

- **Primary button:** `primary` fill, `on-primary` text, 44pt tall, radius 10. One per screen. Pressed: 85% opacity. Disabled: `track` fill, muted text.
- **Chip:** `surface` fill, white text; selected = white fill, dark text, with an x to clear when it holds a value ("Pokémon: Gengar"). 44pt tap area. Same component in Sets and in the Cards filter bar.
- **Row:** `surface`, radius 12, thumbnail 44x62 radius 4, name (Inter 600, 16), muted line (13), count right-aligned.
- **Segmented control:** Cards, Binders, History; selected segment on `track`.
- **Bottom sheet:** `background` fill, 20 top radius, max height 82%; used for pickers, the confirmation sheet and the binder naming sheet. Pickers are multi-select with search, rows 44pt tall showing name and owned count, most-owned first, a gold `Done (n)` button.
- **Binder page:** 3x3 pockets. Owned = the card's art at full strength. Missing = the same card's art at 25% opacity, desaturated, with its number; never a blank box. Progress above the page: "34 of 207" in Inter 600 over a thin bar whose gold fill runs up to the progress handle (how far through the binder you are; the owned count is the text). A legend line explains dimmed pockets.
- **Progress handle:** a 44pt white circle (`text` fill, `background` number, 2px `background` ring, no shadow) that sits on the page bar of a binder page and shows the current page number. The bar sits below the page, between the previous and next buttons (in thumb reach, and away from the screen edge). Drag it along the bar to jump pages; the gold fill runs from the left edge to the handle, so it follows the handle. The handle is white, not gold, so gold stays for the bar. With one page there is no handle and the fill shows owned progress.
- **Pocket (empty):** a `background` pocket with no art, used for unused pockets on a last page; in a picked binder it opens the card picker.
- **Progress bar:** 4pt tall, `track` rail, `primary` fill; also used for the details-loading banner.
- **Toast:** `success` fill, dark text, radius 16; "Joined: ..." after a scan.
- **States:** every component specifies loading, empty and error; empty states use utility language and at most one primary action (no illustrations).

## Do's and Don'ts

- Do keep gold to one primary action per screen, progress bars and favourites.
- Do give every tappable thing a 44pt area, even when it looks smaller.
- Do show missing cards as ghosts of the real card, with their number.
- Do honour Reduce Motion and the system text size.
- Do write empty-state copy as one plain sentence plus one action.
- Don't use gold to decorate, highlight text or fill a chip.
- Don't nest cards or put a coloured edge on a rounded row; show state with a tint, an icon or a label.
- Don't add shadows, gradients, glows or illustration to fill space.
- Don't invent completion rings for a set of cards with no real total.
- Don't set `fontWeight` on a custom font; choose the weighted face.

## Motion

- **Approach:** minimal-functional. Honour Reduce Motion (replace motion with an instant change).
- **Easing:** enter(ease-out) exit(ease-out) move(ease-in-out)
- **Duration:** micro(50-100ms) short(150-250ms) medium(250-400ms) long(400-700ms)
- **The one authored moment:** the pocket-fill. When a scanned card joins a binder, its pocket fills in place: the art fades up from the ghost over 250ms, ease-out. Sheets slide in 250ms; the progress bar eases 250ms. Nothing else animates.

## Decisions Log
| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-12-02 | Initial design system created | Created by /design-consultation from `theme.ts`, `typography.ts` and design review decisions DD1 to DD12 |
| 2026-12-02 | Mobile-first, binders are slot binders with ghost missing cards | User direction: binders should emulate real binders and show what is missing |
| 2026-12-02 | Keep Space Grotesk and Inter | Already in the app, bundled, OFL 1.1; changing display type would be a redesign |
| 2026-12-02 | Pocket page: progress handle and empty pocket components | /plan-design-review of the locked A+ pocket page (DD25); handle is white to keep gold for progress |
