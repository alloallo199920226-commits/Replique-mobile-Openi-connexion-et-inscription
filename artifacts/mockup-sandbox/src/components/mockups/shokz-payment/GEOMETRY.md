# Reference geometry — measured from supplied frames

All values are source pixels; x/y are from the top-left. Mobile layout is fluid, preserving these ratios and component relationships rather than scaling a screenshot.

| Reference | Viewport | Measured composition |
|---|---:|---|
| Form | 426×923 | Brand mark x27 y24, about 160×78; FR/EN capsule x318 y27, 90×32. Hero headline x26 y130; eyewear image occupies right half from y91 to 228. Payment shell x19 y234, 388×557, ~20px radius. Provider row x38 y254, 350×71; amount x38 y338, 350×56. Three operator choices x38 y436, about 117×96 with 7px gaps. Phone field x38 y569, 350×48; primary action x38 y633, 350×53. Footer mark centered near y816. |
| Processing | 426×923 | Same logo/language/hero. Shell x18 y255, 390×404, ~20px radius. Provider row x38 y288, 350×67; amount x38 y366, 350×55; status panel x38 y432, 350×206. Ring centered x213 y477, ~58px diameter; title y515; reference line y549; phone-confirmation row y587. |
| Success | 608×1080 | Logo x35 y26, ~190×99; selector x419 y28, ~126×42. Headline x35 y143; eyewear hero right half. Green shell x47 y302, 493×497, ~30px radius. Check ring centered x294 y397, ~150px diameter; title y465. Provider row x70 y528, 464×67; amount x70 y606, 464×54; history action x70 y672, 464×70; return action y760. Eyewear pedestal/footer begins about y810. |
| Failure | 607×1080 | Logo x43 y19, ~203×108; selector x419 y32, ~127×47. Hero title x46 y160; product image right half. Shell x32 y281, 511×550, ~30px radius. Provider row x56 y306, 464×139 (narrow title wrap in source); amount x56 y450, 464×55; red status x56 y515, 464×139; new-payment action x56 y669, 464×66; manual action centered y753. Eyewear footer begins about y850. |

At 390px width, retain ~18px outer gutters, ~20px inner shell padding, 1px luminous borders, and 14–20px control radii. The reference form’s three operator cards remain a single equal-width row. At 320px, typography and gaps compress without horizontal overflow; content scrolls vertically. On keyboard open, the viewport scrolls to the active input without scaling the page.
