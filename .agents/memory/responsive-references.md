---
name: Screenshot fidelity and responsiveness
description: User correction on how screenshot-based pages must be implemented.
---

Screenshots are visual references only. Recreate their text, forms, buttons, and navigation as real responsive elements, with separate corresponding photographs from the internet.

**Why:** The user reported that using entire screenshots as authentication backgrounds caused incorrect mobile scaling and unnecessary scrolling, and explicitly requested replacing them with web images.

**How to apply:** Never use a screenshot, blurred screenshot, or screenshot crop containing UI as a page background. Check narrow and short mobile sizes, not only the reference capture width. Allow scrolling for substantive page content or an open keyboard, not as a consequence of fixed screenshot coordinates.

The user reiterated: “Je ne veux plus voir les écrits ou notifications de démonstration” and asks for page-by-page fidelity to the corresponding screenshots.

**Why:** Technical explanations and disabled-feature notices had replaced the referenced client pages, even after a real backend existed.

**How to apply:** Keep setup instructions and implementation details in administration/documentation, not in client-page banners or fake notifications. Client feedback must describe actual operations and errors. Never replace the removed notices with false success, invented balances, or financial promises unsupported by the backend.
