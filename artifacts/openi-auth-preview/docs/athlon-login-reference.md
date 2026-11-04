# ATHLON WORLD login reconstruction

Reference source: `attached_assets/BF656C07-456B-4574-98B3-227BAEBE7738_1793778755668.png` (852 × 1846; displayed reference 473 × 1024).

## Coordinate map (473 × 1024 displayed)

| Element | Reference bounds |
|---|---|
| Brand logo | x 28, y 25, w 414, h 135 |
| Runner photo | x 0, y 162 through y 510, blended into the dark background |
| Heading | centered, begins around y 480 |
| Phone field | x 32, y 537, w 408, h 61 |
| Password field | x 32, y 613, w 408, h 60 |
| Remember / recovery row | y 700 |
| Submit button | x 50, y 742, w 373, h 56 |
| Registration link | centered around y 833 |
| Green Bézier accent | lower-right, curve enters at about x 200, y 1000 and exits near x 473, y 877 |

The login view uses a width-proportional 473:1024 stage with a viewport-height minimum. The brand, photo and heading follow proportional reference coordinates; the form is in natural document flow at the reference starting position so validation errors increase its height without overlapping controls. Small screens and keyboards can scroll rather than shrinking the form. The original logo and supplied runner photograph are separate assets; inputs, text, glass treatment, interaction states, and the lower brand curve are real DOM/SVG elements. Only `/login` selects this experience; `/register` retains its existing Openi form and flow.
