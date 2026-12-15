---
name: "Ricky’s Toolkit"
description: "Porcelain Ink for the command library and browser tools"
colors:
  ink: "#101e38"
  muted: "#53647d"
  blue: "#174eda"
  porcelain: "#f6f9fd"
  wash: "#eef4ff"
  border: "#dfe6ef"
  paper: "#ffffff"
typography:
  display:
    fontFamily: "Manrope, 'Segoe UI', sans-serif"
    fontSize: "clamp(34px, 3.15vw, 52px)"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.04em"
  section:
    fontFamily: "Manrope, 'Segoe UI', sans-serif"
    fontSize: "19px"
    fontWeight: 800
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Manrope, 'Segoe UI', sans-serif"
    fontSize: "14px"
    fontWeight: 500
  preview:
    fontFamily: "'JetBrains Mono', Consolas, monospace"
    fontSize: "13px"
    fontWeight: 450
    lineHeight: 1.65
rounded:
  control: "8px"
  search: "12px"
  panel: "14px"
spacing:
  small: "8px"
  medium: "12px"
  large: "16px"
  gutter: "clamp(26px, 3.65vw, 72px)"
components:
  search:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.search}"
    height: "60px"
    padding: "0 18px"
  action:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "7px 13px"
  action-hover:
    backgroundColor: "{colors.wash}"
  navigation:
    textColor: "{colors.paper}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
  preview:
    typography: "{typography.preview}"
    textColor: "#445674"
  panel:
    rounded: "{rounded.panel}"
    backgroundColor: "{colors.paper}"
    padding: "clamp(18px, 1.65vw, 26px)"
---

# Ricky’s Toolkit design system

## Overview

**Alpine Porcelain**

Keep the landscape behind the title and give the commands a clean white surface. A raised search field crosses the lower edge of the scene and stays in reach while the list scrolls.

- A shared alpine illustration with a single coral sun
- A vertical library with an optional icon rail
- Compact rows with aligned code and actions

## Colors

Use `styles.css` for the shared palette and `workspace.css` for overlays, motion and tool surfaces. Load the page-specific styles between them.

| Color | Purpose |
| --- | --- |
| `--ink` | Body text and controls |
| `--muted` | Supporting text |
| `--blue` | Links and interactive icons |
| `--porcelain` | Read-only fields and group labels |
| `--wash` | Hovered controls |
| `--border` | Dividers and edges |
| White | Work surfaces |

Keep coral in the illustration. Use gold for saved commands, green for copy confirmation and red for replacements in Privacy Review. Pair the color change with a glyph or a readable label.

## Typography

Manrope carries page titles, controls and descriptions. JetBrains Mono sets commands, keyboard hints and phone examples. Both load from `assets/`. Use the heaviest weight for titles and category names, then reduce it for row names and supporting text. The tool titles use a smaller fluid size so longer names can wrap naturally.

## Layout

The library sidebar takes 18% of the viewport between 242 and 280 pixels. At 1140 pixels it narrows to 226 pixels. The optional collapsed rail is 76 pixels wide. At 760 pixels and below, the menu button opens the same navigation in a dialog.

Stack the command preview below its name at 980 pixels. Limit tool work areas to 1220 pixels. Winget stacks its panels at 1120 pixels and Convert Case changes from four choices per row to two at 920 pixels. Keep tap controls comfortably spaced and test long names at 320 pixels.

## Elevation & Depth

The blue peaks recede behind a pale directional wash. Only fine pointers on capable devices move the scene. The search shadow uses `--lift`. Open command details use the darker `--terminal` surface with an inset highlight. Keep neighboring rows flat so the active row stands out.

Use `--quick` for control feedback and `--ease` for panels. Details emerge over 250 ms, tool panels rise over 310 ms and the title settles over 420 ms. Reserve `--spring` for small gestures such as a star or checkmark. Let each destination animate on arrival. Honor reduced motion and finish every animation without an idle loop.

## Shapes

Use small corner radii for controls and larger corners for search and tool panels. Separate commands with fine horizontal rules. Reuse the stroke icons in `workspace.js` and leave a visible focus outline around interactive controls.

## Components

- **Search** accepts / or Ctrl K, with Command K on macOS. Keep the result count separate from the input. The view menu controls code visibility and row density.
- **Command row** places the star first and copy last. The middle button opens a description, selectable code, environment requirements, documentation and a direct link.
- **Tools** group related inputs, show generated results in a separate region and disable copy until output is available. Keep feedback close to the action.
- **Navigation** uses a blue fill for the current selection. Preserve accessible names when hiding visible labels and return focus when the drawer closes.

## Do's and Don'ts

- Keep names, favorites and copy actions visible at narrow widths.
- Provide a text confirmation with each successful copy.
- Never shorten the text sent to the clipboard to match a preview.
- Avoid continuous motion and animated decoration behind code.
