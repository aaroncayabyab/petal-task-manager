---
name: frosted-glass
description: "Build pages where content floats on frosted panes over a real photograph: fill set from the measured luminance behind the text, a lit specular rim, one pane composition per photograph and one sans heavy enough to hold on glass. Use when the user asks for glassmorphism, frosted glass, liquid glass, translucent or blurred panels, a visionOS, iOS or macOS widget look, or says \"like Apple Weather\"; when the page sells a weather, travel, maps, music, smart-home or wellness app, or hardware with a screen; or when cards should float over mountain, sky, sea or city photography with backdrop-filter."
---

# Frosted Glass

A landing-page system for products whose interface is a glanceable surface laid
over the world: weather, travel, maps, music, smart home, wellness, hardware with
a screen. The style argues that the product is light and immediate and that the
place it describes is always present behind it. Content sits on frosted panes, the
panes sit over a real photograph, and the photograph carries the page.

Guard against the "glassmorphism" page: `bg-white/10 backdrop-blur-md` cards with a
`border-white/20` outline in a three-column grid over a purple-to-pink gradient,
two blurred colour blobs behind them, white text at 70% opacity. Over a flat field
the blur has nothing to soften, so each card is a slightly lighter rectangle. Over
a pale sky the same card measures 1.07:1 against the sky and its 70% text 1.45:1
against the card. Read the anti-patterns (§13) before placing a pane.

The second failure is clutter. Glass invites stacking (a pane, a chip on it, a badge
on the chip, three satellites), and a frame of correct layers still reads as noise.
Cirrus shows one pane composition per photograph; its frames are 71–77% bare
photograph.

## 1. The core idea

> Glass is a lens on a real place. If the place is not worth seeing, there is no
> reason for glass.

Three consequences drive every other rule:

1. **The photograph is chosen and graded like a product shot.** It needs structure
   that blur visibly softens, and the three photographs on a page are one place at
   three times of day (§5). A visitor should be able to name what is behind a pane
   from its softened image.
2. **Legibility is measured.** Each pane takes a polarity (day glass with ink,
   night glass with white) from the backdrop under it, and a tint from the ladder
   (§8). Text passes over both the darkest and the lightest point behind it, or it
   moves.
3. **Restraint is what makes glass read as glass.** One pane composition per
   photograph, at most one overlap, every edge on the grid (§7). The fewer panes
   in a frame, the more of the place shows through them and around them.

## 2. Page architecture

Few sections, each a full photograph with one pane composition on it. A stage is
the photograph's frame, `lg:h-[max(100svh,900px)]`, so a 1440×900 screen sees one
stage exactly.

| # | Section | Height | Purpose |
|---|---------|--------|---------|
| 1 | Nav | `56px` capsule, fixed `20px` from the top | Wordmark, five links, one solid action (§9). |
| 2 | Hero | stage | Sunrise. Headline, lead and two actions beside one forecast pane. |
| 3 | Layers | stage | Sunset. One pane with one nearer pane on its corner; title below. |
| 4 | Plans | stage | Blue hour. Tonight's pane beside the price and one action. |
| 5 | Footer | `auto` | Wordmark, links, legal, as text on the night ground `#070A12`. |

Between stages runs a seam: a mirrored strip of the photograph fading into a shared
colour (§5). Cirrus uses `160px` below the hero, `160px` above Layers, `120px` below
it, `220px` above Plans and `200px` below it.

**Composition rules, per frame:** one pane composition, one headline, one primary
action, at most two supporting text groups; the hero holds exactly one pane. At
least 40% of the frame is bare photograph (Cirrus: 71.3%, 77.4%, 71.6%). At most one
overlap, with the overlapped pane still legible (§7). No glass on the footer, and
no section without a photograph behind its glass.

## 3. Typography

One clean sans with a real weight range. Cirrus uses **Onest**. Free alternatives
that hold on glass: Figtree, Plus Jakarta Sans. Premium: Söhne, ABC Diatype,
Graphik. Do not ship SF Pro on a website; its licence covers Apple platform
interfaces.

**The translucency trap (read this):** a blurred, saturated backdrop moves under
the glyphs, and thin strokes lose their edges against it. Weights that read on
white paper dissolve on glass.

- **500 is the floor under 24px; 15px labels are 600.** No weight 400 on glass.
- **Weight 300 only for one numeral of 96px or more per pane**, where strokes are
  wide enough to stay sharp. **No `text-shadow`:** it means the tint is wrong (§8).

| Token | Desktop | Mobile | Weight | Tracking | Leading | Used for |
|-------|---------|--------|--------|----------|---------|----------|
| `display` | `clamp(54px, 6.4vw, 96px)` | `54px` | 600 | `-0.045em` | `0.96` | the hero headline |
| `h2` | `clamp(40px, 4.4vw, 64px)` | `40px` | 600 | `-0.04em` | `1` | section titles, one satellite figure |
| `numeral` | `132px` | `112px` | 300 | `-0.06em` | `0.92` | the temperature in a pane |
| `body` | `18px` | `18px` | 500 | `0` | `1.45` | leads, pane sentences, buttons at 600 |
| `label` | `15px` | `15px` | 600 | `0` | `1.3` | nav, pane headers, values |
| `small` | `15px` | `15px` | 500 | `0` | `1.4` | times, axis labels, footnotes |

**Hard rules:**

- **Four sizes per frame at most:** the headline, the numeral if a pane shows one,
  `body`, and `15px`. The Layers frame uses three; its satellite's `05:10` is set
  at the `h2` size, so it adds none.
- **15px is the floor**, including chart labels: draw the chart at its rendered
  width so SVG text is never scaled down (§10).
- **Two text tones per polarity** (§4). Hierarchy comes from size and weight first.
- **Headlines are two lines, broken by hand, with a full stop.** Sentence case; no
  tracked all-caps eyebrows.
- **Temperatures use the real minus sign (U+2212)**: `−6°`, never `-6°`.

## 4. Colour

The photograph is the colour. The interface adds ink, white and glass. Ratios are
computed (§8 for how).

```
Day polarity (day glass, and text straight on a bright sky)
  Ink primary         #0B1220
  Ink secondary       rgb(11 18 32 / 0.78)
  Chart               #0B1220 line and dots, area 0.12 fading to 0
  Solid action        #0B1220 fill, #FFFFFF label             18.72:1

Night polarity (night glass, and text straight on a dark ground)
  Text primary        #FFFFFF
  Text secondary      rgb(255 255 255 / 0.80) inside panes
  On the photograph   lead at 0.86, footnotes at 0.72
  Solid action        #FFFFFF fill, #0B1220 label             18.72:1

Glass fills
  Day glass           rgb(255 255 255 / 0.32–0.40)            by the §8 ladder
  Night glass         rgb(14 20 38 / 0.22)                    nav rgb(10 14 28 / 0.62)

Shade (shadow colour per photograph, an rgb triplet)
  Sunrise 30 46 88 #1E2E58    Sunset 58 32 44 #3A202C
  Blue hour 0 4 16 #000410    Nav 24 34 64 #182240

Seams
  Sunrise to sunset #5F6886   Sunset to night #0B0F1A   Night ground #070A12
```

**Hard rules:**

- **No accent colour.** Action is carried by the solid fill, the one opaque object
  in the frame.
- **Shadows take the scene's shade.** A black `shadow-lg` under day glass on a blue
  sunrise reads as a grey smudge.
- **Glass is white or smoke, never coloured.** The colour in a pane is the
  photograph, saturated by the filter (§6).
- **Never white text on day glass, never ink on night glass.**

## 5. The backdrop

Everything the glass shows comes from here, so the photograph is the first decision
and the most expensive one to get wrong.

**What qualifies.** A real photograph with mid-frequency structure: a ridge, a
textured cloud field, a coastline, sea, city lights. Blur a screenshot at the
pane's radius (32px). If you can still name the scene from the softened version (a
pale triangle that is the Matterhorn, village lights turned into warm bokeh), it
qualifies.

**What fails.** A clear gradient sky (nothing to soften, so panes read as flat
tinted rectangles); blobs, mesh gradients and aurora fields (already blurred, and
the template's signature); busy, high-contrast photographs, where the composite
under one line of text swings from near black to near white.

**One set, one place.** Three photographs of one subject at three times of day,
graded alike. Cirrus shows the Matterhorn at sunrise alpenglow, at sunset under
orange cloud, and at blue hour above the lights of Zermatt, in that order down the
page.

**Framing.** Frame each photograph with `object-position`, `scale` and a matching
`transform-origin`; the result equals a crop and stays responsive. Desktop:
sunrise `scale(1.1)` from `0% 0%`, sunset `1` from `50% 50%`, blue hour `1.1` from
`50% 0%`. Phones get their own origin (§14). Fetch at `w=3200&q=82&auto=format`.

- **The subject stays sharp and clear of text.** The summit rises above the hero
  pane and the pane covers the mountain's body, so the same mountain appears twice,
  sharp and softened. That pairing sells the material.
- **No darkening veil over the photograph.** A veil lets white text sit anywhere
  and turns sunrise into dusk. Move the text or put it on glass.

**Seams.** Mirror the photograph's edge into a strip (`-scale-y-100`, anchored so
the first mirrored row equals the last real one) and lay a gradient over it,
`transparent` to the seam colour at 86%. The join has no line and reads as a
reflection. Seams sit outside the stage, so a framed stage never shows one.

## 6. The pane, layer by layer

A pane is seven layers. Each answers a failure of the template recipe.

1. **Fill.** `rgb(255 255 255 / var(--tint))`, the tint from the §8 ladder.
2. **Sheen.** `linear-gradient(180deg, rgb(255 255 255 / 0.24), transparent 46%)`.
3. **Grain.** An SVG `feTurbulence` tile (180px, `baseFrequency 0.85`, 2 octaves),
   white at an alpha row of `0.05`: 2.5% on average, 1.6–3.5% across the tile.
4. **Backdrop filter.** `blur(32px) saturate(180%) brightness(1.1)`. Blur averages
   colour toward grey; saturation returns the photograph's hue and brightness lifts
   it, which is what frosted glass does to light. Without both, a white tint over a
   sunset goes the colour of dishwater.
5. **Specular line.** `inset 0 1px 0 rgb(255 255 255 / 0.9)`, one crisp line along
   the top inner edge, following the corner radius.
6. **Rim.** A 1px ring through a masked `::before`, its gradient at `158deg`: 0.95
   white at the top-left, 0.32 by 24%, 0.08 by 56%, 0.4 at the bottom right. A
   border is one value all round; an edge that catches light from one side is glass.
7. **Inner foot and shadow.** `inset 0 -1px 0` in the shade at 0.16, then
   `0 1px 2px` at 0.1 for contact, `0 22px 48px -20px` at 0.45 for lift and
   `0 50px 110px -44px` at 0.4 for distance, all in the shade.

```css
.fg {
  --ink: #0B1220;
  --ink-2: rgb(11 18 32 / 0.78);
  color: var(--ink);
  border-radius: var(--r, 32px);
  background-color: rgb(255 255 255 / var(--tint));
  background-image: var(--grain),
    linear-gradient(180deg, rgb(255 255 255 / 0.24), rgb(255 255 255 / 0) 46%);
  -webkit-backdrop-filter: blur(32px) saturate(180%) brightness(1.1);
  backdrop-filter: blur(32px) saturate(180%) brightness(1.1);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.9), inset 0 -1px 0 rgb(var(--shade) / 0.16),
    0 1px 2px rgb(var(--shade) / 0.1), 0 22px 48px -20px rgb(var(--shade) / 0.45),
    0 50px 110px -44px rgb(var(--shade) / 0.4);
}
.fg::before {
  content: ""; position: absolute; inset: 0; padding: 1px;
  border-radius: inherit; pointer-events: none;
  background: linear-gradient(var(--spec, 158deg), rgb(255 255 255 / 0.95) 0%,
    rgb(255 255 255 / 0.32) 24%, rgb(255 255 255 / 0.08) 56%, rgb(255 255 255 / 0.4) 100%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
}
```

**Night glass** (`.fg-night`) keeps every layer and changes five values: the fill is
smoke, `rgb(var(--smoke) / var(--tint))` with `--smoke: 14 20 38`; the sheen runs
0.16 to 0.03; the filter is `blur(32px) saturate(170%) brightness(1.25)`, so the
village lights bloom through; the rim runs 0.6, 0.16, 0.04, 0.2; the shadows are
black (`inset 0 1px 0` white at 0.5, `0 30px 70px -24px` at 0.7). `--ink` becomes
white and `--ink-2` white at 0.8. Over black rock it still reads as lit glass.

Position panes with Tailwind utilities, never `position` in this CSS: an unlayered
rule beats Tailwind's layered `lg:absolute` and pins every pane in flow.

## 7. Depth, grid and overlap

**Three levels.** The photograph (level 0) may hold the headline, a lead and a
footnote where §8 passes. A pane (level 1) holds the frame's answer. A near pane
(level 2) is a satellite: one fact, a stronger shadow
(`0 30px 60px -18px` at 0.55 and `0 70px 120px -40px` at 0.45) and a pure white top
line. There is no fourth level, and nothing inside a pane blurs.

**The grid.** At 1440: a `1248px` container with `24px` padding, 12 columns of
`78px` with `24px` gutters, so column *n* starts at `120 + 102 × (n − 1)`.

- **Every block's left edge sits on a column line** and its right edge on a column
  end. Hero: copy on columns 1–6, the pane on 8–12, column 7 left open. Layers: the
  pane on 7–11, its satellite on 10–12, the title on 1–5, the lead on 7–11. Plans:
  the pane on 1–6, the copy on 7–12.
- **Blocks side by side share their top and bottom edges.** Build them as one CSS
  grid row (`lg:grid lg:grid-cols-12 lg:gap-6`) and pin the actions to the bottom
  of the copy column with `mt-auto`; the edges then match by construction (hero
  `296` to `673.5`, Plans `392` to `769.5`). The Layers title and lead share a top
  edge at `640`.
- **Verify it** with a Playwright probe reading `getBoundingClientRect()` for each
  block at 1440×900; eyeballing misses a 6px drift that a viewer feels. The nav is
  the one block off the columns, a capsule centred on the page axis.

**One overlap per frame, at most.** On Cirrus only the Layers satellite overlaps,
and only over an empty region of the main pane's header (the header sentence is
capped at `250px`, so it ends before the satellite begins). The satellite's blur
samples the pane beneath it, which is what makes depth legible. Never nest a
`backdrop-filter` element inside a pane: the outer one becomes the backdrop root and
the inner blur sees only its parent, so it renders as a flat tint.

**Radius and spacing.** Main panes `36px`, the satellite `30px`; controls are
capsules at half their height (nav `28px` on `56px`, glass button `27px` on `54px`).
The nav's `44px` action sits `6px` inside a `28px` corner, and `28 − 6 = 22`, its own
half-height, so the curves are concentric. Pane padding `32px`, satellite `24px`;
inside the forecast pane, `16px` header to numeral, `16px` to the sentence, `32px`
to the hourly row.

## 8. Legibility: polarity and the tint ladder

**Measure the composite, not the photograph.** Screenshot the page with text set to
`color: transparent` and SVGs hidden, blur by 1.6px to average out the grain, then
sample the darkest and the lightest pixel inside each text element's box. Composite
the text colour over both and compute. Skip text scrolled under the fixed nav when
you sweep a page; it picks up the nav's button.

**Thresholds** (composite luminance under the text, computed on greys):

| Text | Needs | Grey at the limit |
|---|---|---|
| Ink primary `#0B1220` | L ≥ 0.205 | `#7D7D7D`, 4.55:1 |
| Ink secondary, 78% | L ≥ 0.305 | `#969696`, 4.54:1 |
| White primary | L ≤ 0.181 | `#767676`, 4.54:1 |
| White secondary, 80% | L ≤ 0.125 | `#636363`, 4.54:1 |

**Polarity.** Day glass where the scene behind the text is bright (sky, snow,
cloud); night glass where it is dark or made of light points (rock at night, a
village after sunset). When the darkest point behind day-glass text falls below
L 0.02, switch to night glass.

**Day ladder:** the minimum white tint for secondary ink, by the darkest point
behind the text after a 32px blur.

| Darkest backdrop L | ≥ 0.12 | 0.10 | 0.08 | 0.06 | 0.04 | 0.02 |
|---|---|---|---|---|---|---|
| Day tint | 0.30 | 0.34 | 0.38 | 0.42 | 0.46 | 0.51 |

`0.30` is also the floor: below it a pane holding text reads as clear plastic.

**Night ladder:** the minimum smoke tint for 80% white, by the lightest point behind
the text after a 32px blur.

| Lightest backdrop L | ≤ 0.09 | 0.10 | 0.12 | 0.17 | 0.25 |
|---|---|---|---|---|---|
| Night tint | 0.22 | 0.26 | 0.35 | 0.45 | 0.55 |

The ladders come from a model of the filter chain (brightness on the blurred
backdrop, then fill and grain) that lands within 0.03 of the measured nav on all
three Cirrus skies. They are starting values; the measurement decides.

**Text straight on the photograph.** Ink needs a darkest point of L 0.205 (L 0.119
for large text at 3:1); white needs a lightest point under L 0.183 (L 0.300 large).
Measured on Cirrus at 1440: hero headline, ink on its darkest sky `#6287BA`, 5.08:1;
hero lead on `#7796C3`, 6.18:1; Layers title, white on `#23262B`, 15.18:1, its lead
at 0.86 on `#324253`, 8.10:1; Plans headline, white on its lightest point `#375C84`,
6.94:1, its lead on `#181F2C`, 12.43:1. The Plans row starts at `392px` because a
higher box caught the Matterhorn's snow, and its lead is two lines so it stays above
a lamp on the slope.

**Weakest pairings on glass**, all passing: the hero's hourly times on `#829CC6`,
4.72:1 (3.61:1 at a 0.30 tint with 70% ink); the Layers pane sentence on `#F1AF96`,
6.42:1; the night pane's `22:40` on `#2C4B74`, 6.37:1.

## 9. Navigation and hero

**The capsule.** Fixed `20px` from the top, centred, as wide as its contents (about
`660px`), `56px` tall, radius `28px`, `24px` in from the left and `6px` from the
right. Wordmark at `18px`/600. Five links at `label` size in pills `36px` tall with
`12px` side padding, `4px` apart; `20px` between the groups. The action is the solid
capsule, `44px`.

- **It flips polarity with the band behind it.** Each stage carries invisible
  `data-tone="day|night"` bands. An `IntersectionObserver` whose root is a 1px line
  at the nav's centre, `y = 48px`, sets the tone. Day uses a `0.42` white tint;
  night a `0.62` smoke tint, high because the capsule may sit over snow.
- **Nav text is primary only,** since the capsule crosses mixed bands. Hover fills
  the pill: white at 0.4 by day, 0.12 by night, over `200ms`. It is the only glass
  that passes over other glass, and only while scrolling.

**The hero.** One idea: the headline on the sky, the forecast on glass.

```
[headline, display, two lines]         [pane: Zermatt · 07:31
[lead, body, 5 columns wide]            numeral −6°
                                        one sentence
[solid action] [glass action]           six hours]
 columns 1–6, top and bottom shared  ·  columns 8–12
```

- **One pane, nothing on it:** no chip, badge, satellite or notification pill. The
  live fact goes in its sentence: "Clear, with alpenglow on the summit until 07:37."
  It is the product's real output at `486px` and tint `0.40`.
- **The secondary action is a pane** (`54px`, tint `0.34`); the primary is solid ink.

## 10. The pane composition

The signature. One main pane, at most one satellite, the photograph around them.

**Anatomy of a pane:**

```
[header, label: the place or question]   Zermatt · 07:31 / Tonight / Snow from
[the answer, numeral or h2]              −6° / 05:10
[one sentence, body]                     Clear until 03:00, then snow from the south-west.
[one drawing, if any]                    six hours, a curve
```

- **One question per pane, and no tiles inside it.** A row of stat tiles, a badge or
  a raised strip is a second pane in disguise.
- **Drawings take the polarity's ink.** The temperature curve is drawn at its
  rendered width (a `ResizeObserver` sets the viewBox), `150px` tall, a `2.5px`
  round-capped stroke, an area from 0.12 to 0, dots of `r=4` on every second hour
  labelled at `15px`/600, axis times at `15px`/500 in the secondary tone.
- **The satellite is three columns wide** (`282px`), nearer, tint `0.38`, and holds
  one fact at the `h2` size: "Snow from / 05:10 / 8 cm by 09:00, then easing."
- **Plans is one pane beside the price:** tonight's pane on the left; the headline,
  a two-line lead with the price and one solid action pinned level with the pane's
  foot on the right. Three tier cards belong on a pricing page.
- **Data agrees:** −6° at 07:31, −9° by 03:00, snow from 05:10, 8 cm by 09:00.

## 11. Motion

Panes arrive with weight, the backdrop breathes, the rim follows the pointer.

1. **Pane arrival, once:** opacity over `560ms`, and a rise from `translateY(18px)
   scale(0.965)` over `760ms` on `cubic-bezier(0.18, 0.9, 0.22, 1.08)`, whose last
   control point overshoots slightly: a soft spring with no bounce. Blocks follow
   each other by `60–100ms`.
   ```css
   .fg-reveal {
     opacity: 0;
     transform: translateY(18px) scale(0.965);
     transition: opacity 560ms ease var(--d, 0ms),
       transform 760ms cubic-bezier(0.18, 0.9, 0.22, 1.08) var(--d, 0ms);
   }
   .fg-reveal[data-in] { opacity: 1; transform: none; }
   ```
   Put the transition on the pane itself. Opacity below 1 on a wrapper makes the
   wrapper the backdrop root, and the blur goes flat until the transition ends.
2. **The backdrop breathes:** `scale(1)` to `1.035` over `40s`, alternate, on screen,
   from `1024px`, with a hovering pointer.
3. **The rim follows the pointer:** `--spec` runs `152–164deg` with its horizontal
   position, once per frame. The rim changes; the pane does not move.
4. **Hover:** the solid action lifts `1px` over `200ms`; nav pills fill over `200ms`.

| Interaction | Duration | Easing |
|---|---|---|
| Pane opacity | `560ms` | `ease` |
| Pane rise | `760ms` | `cubic-bezier(0.18, 0.9, 0.22, 1.08)` |
| Stagger | `60–100ms` per block | n/a |
| Backdrop breathe | `40s`, alternate | `ease-in-out` |
| Hover | `200ms` | `ease` |
| Nav tone change | `240ms` | `ease` |

**Never:** animate the blur radius or any part of `backdrop-filter`, float panes on
a loop, parallax one pane against another, tilt panes in 3D, a glow that follows
the cursor, a shimmer sweeping across glass.

## 12. Buttons and links

```tsx
{/* Solid action: ink by day, white on night glass or a dark photograph */}
<a className="fg-solid inline-flex h-[54px] items-center gap-2.5 rounded-full pl-7 pr-6 text-[18px] font-semibold">
  Download for iPhone
  <ArrowDown size={18} strokeWidth={2.4} aria-hidden="true" />
</a>

{/* Glass action: a level 1 pane at the ladder tint */}
<Pane tint={0.34} radius={27} className="inline-flex h-[54px] items-center px-7 text-[18px] font-semibold">
  <a href="#layers">Today in Zermatt</a>
</Pane>

{/* Nav link: primary ink, a filled pill on hover */}
<a className="fg-link inline-flex h-9 items-center rounded-full px-3 text-[15px] font-semibold">
  Forecast
</a>
```

- **`.fg-solid`** is `#0B1220` with a white label, white with an ink label inside
  `.fg-night` or `.fg-on-night` (copy on a dark photograph), shadowed `0 1px 2px`
  at 0.24 and `0 12px 28px -12px` at 0.6 in the shade. `54px` on the page, `44px`
  in the nav, one per frame plus the nav's. Focus: `2px` outline in `var(--ink)`,
  `3px` offset.

## 13. Anti-patterns: what makes a page fail this style

Each is a default agent move. Any one can break the style.

**Composition**
1. Equal glass cards in a three-column grid.
2. Three identical pricing panes side by side.
3. A second pane, a chip, a badge or a notification pill in the hero.
4. Two overlaps in one frame, or a stack of three panes.
5. A satellite that covers the main pane's content.
6. A block whose left edge is off the column lines, or text floating between
   columns.
7. Side-by-side blocks with different top or bottom edges.
8. Less than 40% of the frame left as bare photograph.
9. A full-width glass band, header or strip, touching both viewport edges.

**Glass and depth**
10. `bg-white/10 backdrop-blur-md` with no `saturate()` or `brightness()`.
11. `border border-white/20` all round instead of a rim brighter at the top-left.
12. A black `shadow-lg` under day glass, or a coloured glow under any pane.
13. A `backdrop-filter` element nested inside another pane.
14. `opacity`, `filter`, `mask` or `clip-path` on an ancestor of a pane.
15. A row of stat tiles or a raised strip inside a pane.
16. A tint picked by eye ("10% looks nice") instead of from the §8 ladder.
17. Glass over a flat colour or a CSS gradient, including the footer.

**Typography**
18. More than four type sizes in one frame.
19. Weight 300 or 400 for text under 96px on glass.
20. Text under `15px`, including chart labels scaled down with their SVG.
21. Secondary text at 50–60% opacity, or `text-shadow` to rescue text.
22. A hyphen as the minus sign in a temperature.

**Colour**
23. White text on day glass, or ink on night glass.
24. A pink, violet or teal tint in the glass fill, or an accent colour on actions.
25. A dark veil across the whole photograph so white text can sit anywhere.

**Backdrop**
26. A clear gradient sky with no structure behind the panes.
27. Blurred blobs, mesh gradients or an aurora field as the backdrop.
28. Three unrelated stock photographs with three grades.
29. A busy, high-contrast photograph (crowds, foliage, signage) behind text.
30. The subject, a summit or a skyline, under a pane's text.
31. A pane over a photograph that has not loaded.

**Motion**
32. Animating blur radius or `backdrop-filter`.
33. Panes that float on a loop, parallax between panes, or 3D tilt on hover.
34. A glow that follows the cursor, or a shimmer sweeping across glass.

**Content**
35. A "New" or "v2.0" badge where a fact with a time belongs.
36. Numbers that disagree between panes or frames.

## 14. Responsive behaviour

- **Below `lg` the grid rows unstack.** Copy first, then its pane; on Layers the
  panes come before the title (`flex-col-reverse`). The satellite becomes an
  ordinary pane `16px` below the main one.
- **Each photograph gets a phone framing**, because a tall phone stage crops a thin
  vertical slice: sunrise from `28% 0%` (sky behind the copy, the summit beside it),
  sunset from `100% 0%` (orange cloud behind the panes), blue hour from `100% 100%`
  (dark slope behind the white text, village lights behind the pane). Swap
  `object-position` and `transform-origin` through CSS variables:
  `[object-position:var(--phone)] lg:[object-position:var(--pos)]`.
- **Tone bands follow the framing.** Blue hour is night from top to bottom on a
  phone, and day above 30% on a desktop; mark both with `lg:hidden` and
  `hidden lg:block` bands.
- **Stages grow with content** (`min-h-[100svh]`); seams are hidden and each stage
  fades its own edges over `160px` into the seam colours. The numeral drops to
  `112px` below `sm`, and the nav keeps only the wordmark and action below `md`.
- **Re-run the §8 sweep at 390px.** Before the phone framings Cirrus failed it,
  worst on the night headline over snow; with them it passes.

## 15. Accessibility

- **Every text pairing passes against both extremes behind it** (§8), at 1440 and
  at 390.
- **`prefers-reduced-transparency: reduce`:** drop the backdrop filter and fill day
  glass with `rgb(244 246 250 / 0.94)`, night glass with the smoke at 0.94.
  Secondary ink is then at least 8.31:1, and 80% white at least 10.56:1.
- **`@supports not (backdrop-filter: blur(1px))`** (testing the `-webkit-` form
  too): the same fills at 0.9. Worst cases 7.83:1 and 9.55:1.
- **`prefers-reduced-motion: reduce`:** final states, a still backdrop, the rim at
  `158deg`, no lift. **Focus** is drawn in the pane's own ink, so it inverts too.
- **Semantics:** panes are `article` with an `aria-label`; photographs are
  `aria-hidden` with `alt=""`; the curve is `role="img"` with a sentence
  ("Temperature falls from minus 1 degree at 17:00 to minus 9 by 03:00."). One
  `h1`; each section is `aria-labelledby` its heading.

## 16. Performance: the blur budget

The cost of `backdrop-filter` grows with the area it covers and with the blur
radius, and it is paid again on every frame in which anything beneath it changes.
Treat radius × area as the bill.

- **Budget: four blurred elements and a quarter of the viewport.** Cirrus spends 3
  and 17.8% in the hero (nav, glass button, pane), 3 and 18.3% at sunset, 2 and
  20.0% at blue hour.
- **The radius is fixed at `32px` and never animated.** The fixed nav re-blurs on
  every scroll frame, so it stays a compact capsule, never a full-width bar.
- **The breathe animates `transform` on a wrapper,** only while on screen.
- **Grain is a data-URI tile, and photographs load eagerly** (the hero at
  `priority`): a pane over an unloaded photograph is a grey box.

## 17. Implementation notes

Tailwind v4 tokens:

```css
@theme {
  --font-sans: "Onest", "Figtree", system-ui, sans-serif;
  --text-display: clamp(3.375rem, 6.4vw, 6rem);
  --text-h2: clamp(2.5rem, 4.4vw, 4rem);
  --color-ink: #0B1220;
  --color-ink-2: rgb(11 18 32 / 0.78);
  --color-ground: #070A12;
  --radius-pane: 36px;
  --radius-near: 30px;
  --ease-pane: cubic-bezier(0.18, 0.9, 0.22, 1.08);
}
```

A side-by-side row whose edges match by construction:

```tsx
<div className="flex flex-col gap-12 lg:absolute lg:inset-x-6 lg:top-[296px] lg:grid lg:grid-cols-12 lg:gap-6">
  <div className="lg:col-span-6 lg:flex lg:flex-col">
    <h1 className="text-[length:var(--text-display)] font-semibold leading-[0.96] tracking-[-0.045em]">
      Read the sky<br />at a glance.
    </h1>
    <div className="mt-10 flex gap-3 lg:mt-auto">{/* solid action, glass action */}</div>
  </div>
  <Pane tint={0.4} radius={36} className="p-8 lg:col-span-5 lg:col-start-8">{/* forecast */}</Pane>
</div>
```

The nav's tone, read from bands under a 1px line at its centre (rebuild it on
`resize`, since the bottom margin depends on the viewport height):

```tsx
useEffect(() => {
  const line = 48;
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (e.isIntersecting) setTone((e.target as HTMLElement).dataset.tone === "night" ? "night" : "day");
    }),
    { rootMargin: `-${line}px 0px -${window.innerHeight - line - 1}px 0px` },
  );
  document.querySelectorAll("[data-tone]").forEach((el) => io.observe(el));
  return () => io.disconnect();
}, []);
```

## 18. Pairs well with React Bits Pro (optional)

You do **not** need React Bits Pro to use this skill. Build from scratch if the
project has no registry configured. If the `@reactbits-pro` and `@reactbits-starter`
registries *are* configured, these save time without fighting the style:

- `@reactbits-pro/navigation-12`: a glass pill nav with a sliding indicator. Its
  fill is `bg-white/80` with `backdrop-blur-xl`; replace both with the §6 recipe at
  the nav's `0.42` tint, add the tone observer (§9), and keep its links primary.
- `@reactbits-pro/contact-4`: a large image with a glass card. Its card is the
  template recipe (`bg-white/10`, `border-white/20`, `backdrop-blur-xl`). Swap it
  for a level 1 pane with a ladder tint measured over your image, and drop the
  border for the rim.

Ignore this section if the registries are not configured. Never add a dependency on
them just to satisfy the style.

## 19. Self-verification loop

Re-read the rendered output and check every item. If any fails, fix it and run the
loop again. Do not report completion with known failures.

**Backdrop**
- [ ] Real photographs with structure, one place at three times of day, each still
      recognisable at 32px blur; the subject sharp and clear of text; no veil.

**Composition**
- [ ] One pane composition per frame; the hero holds one pane; at most one overlap.
- [ ] A `getBoundingClientRect()` probe confirms every left edge on a column line
      and every side-by-side pair sharing its top and bottom edges.
- [ ] At least 40% of each frame is bare photograph; no glass on the footer.

**Glass and type**
- [ ] All seven §6 layers on every pane; no nested `backdrop-filter`; shadows in the
      scene's shade; nothing glows; no tiles inside panes.
- [ ] Four type sizes per frame at most; nothing under 15px or under 500 below 24px.

**Legibility (§8)**
- [ ] Each pane's polarity matches the backdrop under its text.
- [ ] Every text element passes against the darkest and the lightest point behind
      it, at 1440 and at 390, with the phone framings in place.

**Motion and fallbacks**
- [ ] The blur never animates; panes never loop or tilt; both fallbacks render
      opaque panes that pass; reduced motion shows everything in its final state.

**Anti-patterns (§13)**
- [ ] Re-read all 36 anti-patterns against the page. Zero hits. Specifically: no
      blobs, no `border-white/20`, no tier cards, no second pane in the hero.

**Generic-AI smell test**
- [ ] Shrink each frame to 900px wide. Is there one obvious thing to look at? If
      your eye has to search between panes, remove one.
- [ ] Cover the copy and look at one pane. Can you name the place behind it from
      the softened image alone? If not, the photograph or the placement is wrong.
