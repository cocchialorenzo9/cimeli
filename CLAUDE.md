## Design System
Read DESIGN.md before visual or UI work: it defines the fonts, colors, spacing, and
aesthetic direction. Ask the user before departing from it. When reviewing or QA-ing
UI, flag code that doesn't match DESIGN.md.

## Architecture
Read ARCHITECTURE.md before changing code structure or adding any native/vendor dependency. The app is hexagonal:
`core/` declares ports, adapter modules (e.g. `camera/`) implement them, `app/_layout.tsx` wires them. Always follow it:
core never imports adapters or vendor/native packages, screens use ports through core (never `react-native-vision-camera`
or `src/camera/` directly), and a new outside capability gets a port in `core/ports/` plus its own sibling module.
Ask the user before departing from it, and update ARCHITECTURE.md when the structure changes.
