# Design direction

## Product feel

The interface should feel focused, useful, and human—not like a generic dashboard template. Favor clear hierarchy, confident typography, and a small number of intentional visual moments.

## Visual system

- **Tone:** editorial, optimistic, practical, slightly bold.
- **Palette:** warm paper background (`#f4f5ef`), deep ink (`#17211b`), muted sage text (`#657269`), and lime accent (`#c9f36b`). Keep contrast accessible.
- **Typography:** use a high-character display face for major headlines when available; pair it with a neutral sans-serif for interface text. Avoid default “SaaS” typography stacks for prominent headings.
- **Shape:** generous whitespace, soft 20px card corners, thin low-contrast borders, and no excessive pills or gradients.
- **Motion:** use subtle entrance and state transitions only where they clarify change. Respect `prefers-reduced-motion`.

## Layout principles

- Design mobile-first and test narrow layouts before polishing desktop.
- Use a strong reading width; do not stretch text across the whole viewport.
- Prefer asymmetric editorial compositions when they improve hierarchy, but keep actions easy to find.
- Build reusable components from real content rather than placeholder grids.

## Accessibility requirements

- Keyboard navigation must be visible and logical.
- Body text and controls need readable contrast.
- Every form control needs a label or an equivalent accessible name.
- Never communicate state by color alone.
- Interactive targets should be comfortable on touch screens.

## Anti-patterns to avoid

- Generic hero copy and empty “feature card” rows without product meaning.
- Purple-blue gradients, glassmorphism, decorative blobs, and excessive shadows.
- Tiny gray text, all-caps body copy, or dense dashboard chrome.
- Adding icons where a clear text label would be stronger.

## Current implementation

The initial page in `app/page.tsx` is a visual shell only. Replace its copy and three cards once the hackathon product brief and first user journey are confirmed.
