# Hero PNG fallback (local change, not deployed)

Target: the real `gh-pages` release (`16c9eba`), not the older placeholder React
sources on `main`. The original inline application module is unchanged; its
SHA-256 is asserted by `node --test compat/verify.test.mjs`.

`hero-fallback.js` runs before the deferred application module. It only guards
the hero's `fractal-glass-canvas` WebGL 1 context. A null/throwing context,
shader/link failure, texture/required framebuffer failure, draw exception, or
context loss switches that hero to PNG.
Successful WebGL does not load either PNG or change its original effects.
Normal browser-driven context restoration returns to the live canvas.

The two PNGs were exported from the actual local glass renderer in its settled,
fully refracted state, without logos or text. Separate desktop and mobile
captures preserve the intended crop. The existing logo, typography, links,
scrolling, and responsive layout remain live HTML.

While showing PNG, the decorative glass is removed from the tab order and its
GPU-specific pointer reactions are stopped without preventing native scrolling.
Content links/buttons are not blocked. If a PNG request itself fails, the
original photo remains visible, with an accessible status instead of a broken
image. No GPU retry loop or permanent browser setting is introduced.

## Hero bottom-edge seam

At most widths the hero ends on a fractional pixel, and its last pixel row
used to blend in the light layers behind it (grey glass background, white frame
and timeline), showing a thin light line. `hero-fallback.css` darkens those
hidden layers and lays a 4px dark strip across the boundary once the hero is
settled: immediately in PNG mode, and in WebGL mode only 1s after the image is
ready, so the original grey placeholder of the 0.8s entrance fade is unchanged.
Layout, hover reaction and context restoration are unchanged. The stylesheet
link carries `?v=3` so cached copies are refreshed on deployment.

## Verification

```sh
python3 -m http.server 4183 --bind 127.0.0.1
node --test compat/verify.test.mjs
```

`browser-fixture.js` supplies failure injection for browser QA; it is not loaded
in production. Inject `installHeroGPUFailure` before navigation, testing
`normal`, `blocked`, `throw`, `shader`, `link`, `draw`, `upload`, `framebuffer`,
and `no-float-cache`. The last case must keep WebGL: its optional cache is not a
requirement for the native direct shader.

Actual Chromium QA covers those cases, desktop/mobile PNG selection, context
loss/restoration, touch scrolling, keyboard focus, reduced motion, and PNG load
failure. This is not a claim that every physical Safari/GPU combination has
been tested; affected device/browser versions are still needed for that.

Deployment must include `compat/` alongside `index.html`. No push, GitHub Pages
publication, domain change, or database action is part of this local fix.

## Pre-existing follow-ups (not changed here)

- The single HTML is about 45.8 MB before transport compression because it
  embeds images and other assets. PNG fallback does not remove that initial
  transfer/parse cost on low-memory mobile browsers.
- The Effort citation URL contains a captured `__cf_chl_tk` challenge token.
  That temporary query can expire; the permanent publisher DOI URL should be
  used when the original page's content is next maintained.
