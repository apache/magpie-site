# Magpie character studies

Three raster illustration concepts derived from the bird inside `public/wordmark.svg` and `public/mark.svg`. The head's circular eye, open beak, rounded silhouette and blue/white identity inform the new full-body character. The body and poses are new interpretations, not existing official brand assets.

Created with the built-in image generation tool. Original logo files and homepage composition remain unchanged. PNG files have transparent backgrounds.

The vector sources live in `public/brand/` (`magpie-<pose>.svg`, plus a `magpie-<pose>-diecut.svg` with bleed and cut-contour layers for sticker printing). The PNGs here are rendered from the plain SVGs onto a 1254 × 1254 transparent square:

```sh
for b in standing looking-back flying; do
  rsvg-convert -w 2508 public/brand/magpie-$b.svg \
    | magick - -resize 1254x1254 -background none -gravity center -extent 1254x1254 -strip \
      public/illustrations/magpie/magpie-$b.png
done
```

- `magpie-standing.png`: standing profile.
- `magpie-flying.png`: wings raised in flight.
- `magpie-looking-back.png`: looking over its shoulder.

`public/brand/magpie-takeoff.svg` animates the three poses: the bird looks back, turns its head, crouches and takes off, once, and rests on the flying pose (the only pose shown under reduced motion). It is a cut-out rig, not a morph: each pose drawing is cut into head, body, tail, legs and wings, which turn around their joints. The head turns as a sphere, with the eye and beak moving across it, and the wings unfold from the standing bird's wing and flap five times. The motion is baked into SVG `<animate>` and `<animateTransform>` at 60 frames a second, so the file plays on its own, even as an `<img>`. Its first, middle (2.35 s) and last frames show the three pose drawings unchanged. The homepage inlines the same file, and `scripts/magpie-takeoff.test.mjs` checks its timing and the reduced-motion rules. The rig is not in this repository: after changing a pose, the take-off has to be baked again from it.

## Generation prompts

### Image 1

Create a standalone Magpie bird character illustration derived faithfully from the bird embedded in the attached Apache Magpie wordmark and M symbol. References are brand identity references, not layouts to reproduce. Use case: illustration-story. Extend the existing head design into a full-body bird, maintaining the large circular white eye ring with blue pupil, rounded blue head, distinct slightly open triangular two-part beak pointing right, smooth white cheek/throat cutout. The bird is a magpie, with a long tapered tail and a compact body, NOT a parrot or owl. Pose: calm standing side profile facing right, curious alert posture, two simple feet, folded wing. Flat bold cobalt blue matching the logo, white negative-space wing and breast, clean rounded contours, restrained geometric shapes. Sophisticated graphic editorial mascot suitable for a developer community website, not a baby cartoon. Single bird centered, ample margin, square composition, true transparent background. No letters, no M surrounding container, no wordmark, no text, no scenery, no gradients, no shadow, no 3D. The original face identity is the priority.

### Image 2

Use case: illustration-story. Create the SAME blue and white Magpie character from reference image 1 in a new pose: flying toward the right, wings raised and spread, elegant long tapered tail trailing left, legs tucked subtly. Reference image 2 is the original logo and locks the face identity. Keep its cobalt blue, circular white eye ring and blue pupil, rounded head, slightly open straight triangular beak, white breast and wing patches. Extend that character consistently, not a different species, not an owl or parrot. Clean flat graphic illustration with smooth bold rounded contours, visually simple feathers in broad shapes. Single character, whole body and wings inside frame with generous padding, square composition, true transparent background. No words, no logo container, no scenery, no props, no shadows, no gradient, no 3D. Match the proportions and visual language of reference 1, only change the pose to flight.

### Image 3

Use case: illustration-story. Create another standalone illustration of EXACTLY the same blue and white Magpie character as reference image 1, with the original brand face from reference image 2. New pose: standing with its body and long tapered tail oriented to the left, head turned over its shoulder to look back to the right with a gentle curious upward tilt. One visible folded wing. Preserve the rounded head, large circular white eye ring and blue pupil, slightly open straight two-part pointed beak, white breast and wing panel, two slender simple feet. Keep it recognizable as the same mascot, no accessories. Bold smooth graphic illustration, cobalt blue matching references, white cutouts, minimal shapes, no shading or gradients. Square composition, generous clear margins, whole bird including feet and long tail inside frame. Genuine transparent background. No text, no letters, no enclosing logo container, no scenery, no shadow, no 3D.
