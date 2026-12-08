# Freehand frontend style guide

Keep the map visually quiet. Use dark, precise marks on warm white glass. Keep controls and map labels
stationary on hover. Use color, shadow or border animation for feedback. Only particles repel the pointer.

## Palette

Use the custom properties in [src/style.css](src/style.css). Give new colors a role before adding a token.

| Role | Token | Value | Use |
| --- | --- | --- | --- |
| Ink | `--ink` | `#242424` | Titles, controls and body text |
| Secondary ink | `--muted` | `#595754` | Excerpts, hints and secondary labels |
| Graphite | `--graphite` | `#272727` | Selected controls and notifications |
| Ivory | `--ivory` | `#FFFEFA` | Bright areas of the map |
| Sand | `--sand` | `#EBDFCD` | Broad warm areas |
| Dune | `--dune` | `#E6D6BD` | Deepest background wash |
| Glass | `--glass` | White at 67% | Floating controls |
| Amber | `--amber` | `#E6AF7D` | Default button border |
| Focus | `--focus` | `#816B4A` | Keyboard focus ring |
| Danger | `--danger` | `#A4372C` | Destructive actions |

Keep the gradient continuous across the viewport. Layer static fine grain and broad white reflections
behind the map. Keep the foreground sharp. Use opaque white behind focused card text.

## Typography

Use [Allo](https://allo.joshpuckett.me/) throughout the interface, including inputs, shortcuts and counters.
The local variable face supports weights 100–900. Leave optical sizing on auto. Use tabular figures for
counts and zoom values. The info button uses the local semibold oblique face.
Keep both WOFF2 files and [their license](public/fonts/OFL.txt) together in `public/fonts`.

| Element | Size | Weight |
| --- | ---: | ---: |
| Wordmark | 21 px | 610 |
| Dialog heading | 19 px | 570 |
| Card title | 15 px | 550 |
| Page tab and default action | 15 px | 450 |
| Body, inputs and breadcrumbs | 14 px | 400–500 |
| Map label and card excerpt | 13 px | 400–550 |
| Hints, shortcuts and counts | 11–12 px | 450–500 |

Use sentence case. Keep labels short. Start with the inherited −0.02em tracking.
Use a 1.55 line height for excerpts. Truncate long navigation labels before they displace actions.

## Components

- **Page navigation** uses text-only pills on the left. Hide it by default with the map controls.
  Toggle it with **I** or the info button. Use 42 px height, 20 px side
  padding and an 8 px gap. At 720 px and below, use 34 px height and place tabs below the header.
  Mark the active button with `aria-current="page"`. Keep the label, fill and position fixed on hover.
- **Header** holds the wordmark, clickable page breadcrumbs and page-specific actions. Keep breadcrumbs
  stationary. On narrow screens, show the current location and an up button.
- **Default actions** use `ActionButton` from `src/Buttons.tsx`. Match the glass pill used for Memory map and
  New node. Keep the text, fill and position fixed. Use a 17 px Lucide icon with a 1.75 stroke when helpful.
  Give icon-only buttons an accessible name. The info toggle uses the same border on a 36 px circle.
  Use graphite fill when expanded. Keep the I shortcut and expose the state through `aria-expanded`.
- **Secondary controls** use `QuietButton` for breadcrumbs, zoom, list rows, map targets and dialog controls.
  Keep destructive actions red. Only `src/Buttons.tsx` renders native buttons and imports the Paper shader.
- **Map labels** use white surfaces, a 5 px radius and a subtle shadow. Separate counts with a hairline.
- **Memory cards** use a 12 px radius. Focus the card nearest the viewport center. Keep it steady while
  surrounding cards recede. Leave the white CSS pulse on the focused card only.
- **Spacing** starts at 4 px. Prefer 8 px between related controls, 12–16 px inside groups and 20–24 px
  around panels. Reuse the existing component classes before introducing variants.

## Motion and checks

Use one [Paper Pulsing Border](https://shaders.paper.design/pulsing-border) per `ActionButton`.
Turn the bronze-to-ivory gradient 180° in 240 ms on hover or visible keyboard focus. Reverse on exit.
Activation adds one full turn in 1.1 seconds. Keep the Paper texture still between interactions.
Keep the shader canvas inside the pill and outside the hit area.
Use the static amber border for reduced motion. Keep the regular cursor and a visible 2 px keyboard focus ring.

Keep map particles flat. Preserve cursor repulsion through zoom changes. Avoid per-node shaders and
full-screen animated filters.

Run `npm run lint` for TypeScript and ESLint. The build and CI enforce the shared button boundary,
the Map controls label, current page actions, info and primary classes, and the restriction on Fontsource imports.
Run `npm test` and `npm run test:browser` from this directory. Check the overview and close-up views at
desktop and phone widths. Verify keyboard focus, reduced motion and local font loading without a network.
