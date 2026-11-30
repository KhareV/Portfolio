# Winter intro assets

From "Demo Emotional Experiences (part one)" by Andrew Woan
(https://github.com/andrewwoan/demo-emotional-experiences-part-one), MIT License:

> Copyright (c) 2025 Andrew Woan
>
> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
> associated documentation files (the "Software"), to deal in the Software without restriction, including
> without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the
> following conditions:
>
> The above copyright notice and this permission notice shall be included in all copies or substantial
> portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT
> LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO
> EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN
> AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE
> OR OTHER DEALINGS IN THE SOFTWARE.

Character fan art after the Miffy and Pusheen universes; scene inspiration by Denis Wipart; day HDRI
"kiara_1_dawn" (Poly Haven, CC0). Full credits in the upstream README.

- `winter.glb`: `public/models/First_New-v1.glb`, byte-identical.
- `restaurant.glb`: `public/models/Second-v1.glb` with the night-only Pusheen mesh (`Plane`) removed and its
  PNG emissive maps re-encoded as lossless WebP (pixel-identical); Draco re-encoded at 16/12/14-bit
  quantization (position/normal/texcoord).
- `sky/*.webp`: `public/cubemap/day/*`, byte-identical.

Only the daytime route between the snow scene and the restaurant is used: the gallery (`Fourth`), the paper
pirate scene (`Third`), the night textures and cubemap, and the music are not shipped.

## Loading screen typeface

- `fonts/winter-welcome.woff2`: Zen Old Mincho Black (https://github.com/google/fonts/tree/main/ofl/zenoldmincho),
  SIL Open Font License 1.1 (`fonts/OFL.txt`). Subset with fontTools to the glyphs of 殿下、いらっしゃいませ plus the
  separators ＊◇◆・, space and no-break space (3 KB instead of 5.4 MB).

## Loading screen ribbon

The braided greeting ribbon is a canvas port of React Bits' `<TextLoop />` (https://reactbits.dev, wave shape with
`cross`): same path geometry, spacing, under-shadow and edge fade, drawn by a worker
(`app/components/intro/curtainRenderer.js`) so it never stalls while the 3D scene loads.
