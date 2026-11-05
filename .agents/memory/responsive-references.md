---
name: Screenshot fidelity and responsiveness
description: User correction on how screenshot-based pages must be implemented.
---

Screenshots are visual references only. Recreate their text, forms, buttons, and navigation as real responsive elements, with separate corresponding photographs from the internet.

**Why:** The user reported that using entire screenshots as authentication backgrounds caused incorrect mobile scaling and unnecessary scrolling, and explicitly requested replacing them with web images.

**How to apply:** Never use a screenshot, blurred screenshot, or screenshot crop containing UI as a page background. Check narrow and short mobile sizes, not only the reference capture width. Allow scrolling for substantive page content or an open keyboard, not as a consequence of fixed screenshot coordinates.

For compact dialogs, inspect the painted text as well as element bounds; decorative header waves must stay inside the header.

**Why:** A popup's geometry checks reported its introduction inside the viewport, but an overflowing decorative pseudo-element still covered the first line.

**How to apply:** Compare the actual screenshot after fit checks. Keep all ordinary rules and actions visible at standard mobile sizes; retain accessible overflow for unusually long announcements or extreme zoom rather than hiding text.

The user reiterated: “Je ne veux plus voir les écrits ou notifications de démonstration” and asks for page-by-page fidelity to the corresponding screenshots.

**Why:** Technical explanations and disabled-feature notices had replaced the referenced client pages, even after a real backend existed.

**How to apply:** Keep setup instructions and implementation details in administration/documentation, not in client-page banners or fake notifications. Client feedback must describe actual operations and errors. Never replace the removed notices with false success, invented balances, or financial promises unsupported by the backend.

The authentication title and form must stay together as a vertically centered group, not at the top of the screen, with a compact gap between them.

**Why:** The user clarified: “ça doit être centré au centre pas en haut” after the earlier spacing correction moved the whole group upward.

**How to apply:** Preserve that alignment when restyling login and registration; allow natural scrolling when a small viewport, keyboard or validation errors make the group taller than the available space.

Show the notification on every arrival at the home page, including after successful registration and login.

**Why:** The user explicitly requested this repeated display with the blue-neon SHOKZ reference, superseding the previous home-without-popup presentation.

**How to apply:** Do not restore a once-per-session or once-per-account dismissal. Closing the dialog must dismiss it for the current visit, not cause an immediate reopening.

The notification must be compact, with smaller width and text, and show all content without scrolling; its three bottom buttons must remain stationary.

**Why:** The user rejected the large scrolling notification and expressly requested that all content fit without scrolling.

**How to apply:** Preserve this compact presentation when updating the notification. Keep the contact and acceptance controls separate from the height-fitted content, and do not reintroduce a scrollable modal.

Payment forms must keep their size while the mobile keyboard is open; allow scrolling to reach inputs and actions during entry.

**Why:** Fitting the entire card to the keyboard-reduced viewport made the payment page shrink and its text unreadable on iPhone. The owner requested correcting all payment steps.

**How to apply:** The owner subsequently rejected the miniature resting manual-payment page too. Keep payment forms at their natural size, using the mobile width and scrolling when content is taller than the viewport. Do not restore whole-form height-fitting transforms, even with the keyboard closed. Check both keyboard resize and closing transitions.

Use page-unique CSS namespaces for each reconstructed Athlon surface, including keyframes.

**Why:** Page styles are loaded together; reusing generic branded hero/header classes inherited an unrelated vertical transform and animations, clipping the withdrawal title and defeating reduced-motion settings.

**How to apply:** Isolate selectors rather than relying on stylesheet order. Check computed transforms and animations across breakpoints, and ensure reduced-motion rules cover animated descendants as well as the page root.

When a generated public image changes aspect ratio, verify the browser's natural image dimensions against the actual file before adjusting the crop again.

**Why:** A persistent preview browser retained an earlier square portrait after it was replaced by a wide composition, making correct CSS appear to crop the wrong region.

**How to apply:** Use a distinct descriptive asset filename for the new composition, or explicitly clear the cached image before further visual comparisons.
