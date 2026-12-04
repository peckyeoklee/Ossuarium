---
inclusion: always
---

# Design quality: what makes a page look machine-made, and what to do instead

Judges score Design. These are the common tells of a generated interface, paraphrased from [Paralect's list of 21 AI-design patterns](https://www.paralect.com/blog/signs-of-ai-slop-in-design) and [bswen's anti-patterns guide](https://docs.bswen.com/blog/2026-03-20-ai-generated-ui-anti-patterns/). Check every screen against them before you call it done.

## Don't

- Purple-to-blue gradients, gradient text, a second accent colour, neon glow, a faint grid behind the hero. The look is the Riso "assembly manual" in `design-system.md`: cream paper, ink lines, one coral accent used only for selection.
- Frosted-glass cards, rounded corners, soft shadows. Radius is 0 everywhere (circles excepted) and there are no shadows.
- A border around every section and every item inside it, or a coloured stripe on one side of every card. Borders are allowed only where `design-system.md` puts them: 2px ink on callout boxes, the Own/Buy/Make control, the header and footer rules, the manual sheet, forms.
- A tiny all-caps label above every heading. Keep one only where it carries real information.
- Pills and dots that mean nothing ("NEW", "BETA", "AI", a green "LIVE" dot).
- Emoji as icons. Use one icon style, or none.
- Monospace for labels, buttons or prose. Monospace is for code and for things people copy.
- Numbers spelled out as words in headings and buttons ("Three steps"). Use digits.
- Long noun-stack headlines. Start with a verb and say what the person gets.
- The centred hero, three feature cards, then a call to action, with nothing real on the page.
- Demos made of text. Show the product doing the job.
- Fade, slide and unblur animations on every block, pulsing or bouncing elements. Animate only what changes, keep it under 300 ms and respect `prefers-reduced-motion`.
- Light grey body text. Body text needs a contrast of at least 4.5:1.
- Placeholder avatars, grey logo boxes, empty image frames, invented testimonials or round-number stats.
- Overstuffed screens: tip-of-the-day boxes, "what's new" banners, metric cards nobody acts on.
- Copy tells: "Unlock", "Supercharge", "Seamless", "Effortless", "Elevate", "Harness", "Leverage", "Revolutionize", "Delve", "In today's world", "Whether you're X or Y", triple adjectives, exclamation marks, "magic" wording.

## Do

- One memorable thing per page (here: the paper-sculpt model with its numbered callouts), the rest quiet.
- Real output on screen: the engine's actual manual for a real sample, not a mock-up.
- Group with spacing and headings first; use a border only where a block must stand apart (callout boxes, the Own/Buy/Make control, the manual sheet, a form).
- Different shapes for different jobs: buttons, callouts and inputs should not all look alike. Square corners are the house style, so vary size, weight and fill instead.
- Copy that is short, specific and plain. Name the thing and the action ("Print the manual", "Swap to make it yourself").
- Every interactive element reachable by keyboard, with a visible focus ring, and usable at 390 px wide.
- Check your own screenshots. Fix what looks off before you report done.
