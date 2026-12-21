# Hot-tent teepee from a rectangular tarp: method and maths

Research for a StitchSmith calculator that works both ways: tarp size to cut layout and results, and target size to tarp needed.
Status labels used below: **[video]** = taken from a transcript I read; **[page]** = from a web page I opened; **[snippet]** = search-result snippet only; **[calc]** = my own derivation, checked numerically; **[general]** = general knowledge, not sourced here, verify before relying on it.

## 1. Honest summary of the video evidence

Transcripts saved in `/home/caleb/Projects/StitchSmith/docs/research/teepee/transcripts/` (auto-captions, `.srt`).

| Video | ID | Read? | What it actually shows |
|---|---|---|---|
| Walk Wild, "Bushcraft DIY Tarp Tipi" (4:43) | UX76nBTlfs8 | yes | Copies Far North Bushcraft. Hot tent from a tarp plus Gorilla Tape. Centre point is moved to a new spot ("where you put the new middle"), one corner is run through, a wedge is cut out and "this will be where the door is", giving a "giant Pac-Man" shape. No numbers spoken. |
| Mark Davies, "How to Make A Tarp Tent Tipi Hot Tent On The Cheap" (8:54) | Ym-ZQAl0dYU | yes | Models it on A4 paper first. Mark the exact centre of one edge, string/compass from that point to the corner edge, sweep an arc, draw straight lines from the centre to the arc ends, cut out. Two variants: classic (arc only) and "modified" (also remove a triangle, so a wider, lower, stumpier tent). He folds one straight edge and sews it as the seam and keeps one corner flap as the door. Quotes "5 by 5 m canvas gives 16 ft across and an 8 ft peak" (garbled caption, internally inconsistent, treat as unverified). He uses a rope as the compass on the real tarp. |
| Coalcracker Bushcraft, "Fully Enclosed Tipi with a Tarp" (6:22) | TRumBOh0qVM | yes | Different method: a square 10x10 tarp, NOT cut. Pegs on edge, a 5 ft pole under the tarp centre, corner pulled to match, one corner flap forms a trapdoor. Free standing, not a sector cone. Useful only as the "no cutting" baseline (pole = half the tarp side). |
| Corporals Corner, "DIY Teepee For $25" (20:51) | gV_XT30JZmM | yes | Not a sector cut. 10x20 tarp wrapped around a 3-pole tripod with 10 ft poles, 9 ft cone, 6 to 7 ft diameter, bowl of coals. Gives the wrap rule: tarp length ≥ circumference = pi x D. |
| Corporals Corner, "DIY Hot Tent Tarp Tee Pee" (23:13) | fXarzXFtWm4 | yes | Same wrap approach: 7 ft diameter needs 21 ft of tarp (D x pi), uses 18 to 20 ft to leave a door gap. |
| Far North Bushcraft, "Make A Tarp Tent Tipi Hot Tent On The Cheap" (37:48) | wtLdMIaIIFw | **no, HTTP 429 / timeouts** | The original that Walk Wild copies. Transcript not obtained. |
| Jordan Jonas, "Make a Tipi from a Tarp!" (7:35) | flvum--D3YA | **no, HTTP 429** | Not obtained. |
| It's Good in the Woods, "CHEAP, DIY Hot Tent, from a tarp" (24:14) | H1516IAqihQ | **no, timeouts** | Not obtained. |

Also seen in search but not pulled: "How To Make A Tipi, Video 1, 10ft example pattern is scalable" (eVu-qV4vPPo, onewyatt1), "First Tent Stove Burn and Stove Jack Tarp Tipi" (m6KypzEoaNA, JSMetalcraft), "How to Cut a Stove Jack Hole in Your Tipi" (tlqxTnneQyg, PAST Outdoors), "Tarp Tipi" (tX-nxuG1Vfs), "The $50 DIY Winter Hot Tent" (X_okZcZ9Lsc). These are worth a retry once YouTube's rate limit clears (`yt-dlp --sleep-subtitles 5`, one video per call).

Gap to be aware of: I could not read the Far North video, so the exact corner-use and door steps of the 16x20 version are **not** confirmed from a transcript. Steps in section 2 marked [page] come from the Backwoods Home article, [video] from Mark Davies / Walk Wild.

## 2. The method, step by step

### 2.1 Semicircle method (the classic, Backwoods Home and Mark Davies)

1. Lay the tarp flat. The semicircle's straight edge runs along one long side, centred on that side. [page, Backwoods Home: "Peg a cord at the middle of one long side, stretch it across the tarp, and use it to draw a semi-circle on the tarp as wide as the tarp is."]
2. Peg the string at the midpoint of the long edge. Tie a marker at distance R. Sweep the arc through 180 degrees. R = half the long side, unless the short side is shorter (see 3.5). [page, video]
3. At the centre point, mark a 12 in "W" and cut out the two "V" notches. Fold the remaining central tab up and over and sew or glue it as a loop. A 4 ft cord through the loop ties the apex to the lifting pole. That reinforcement is the apex attachment, not an open hole. [page]
4. Cut the semicircle out. Hem the curved edge over a light cord, grommets or cord loops every 12 to 18 in for stakes. [page; grommet spacing from Appalachian Outfitters page]
5. Corners and leftover: cut two smoke flaps from the leftover corner material, attached to the straight edge with the widest part next to the "W". Top tip gets a pocket for a vent pole, bottom tip a grommet for a 15 ft rope. [page]
6. Closing: the two straight edges meet at the front and are tied with grommets or lacing. The door is on that seam, with a separate flap that overlaps both edges by 4 to 6 in. [page, Appalachian Outfitters]
7. Mark Davies' "modified" version also removes a triangle (wedge) from the cut shape and joins the raw edges, which reduces the effective sector angle, makes the tent lower and wider. [video, he does it on paper and says the tarp cut is a follow-up video that I could not confirm exists]
8. Pole: the lifting pole attached to the apex is the distance from the hem to the apex attachment, plus a little if poles sink into the ground. [page]

### 2.2 "Pac-Man" variant (Far North / Walk Wild)

Centre point is not on an edge but moved in from the long side. The string compass sweeps more than 180 degrees, and the missing wedge points at the door. This is the sector with theta > 180 degrees in section 3. [video, Walk Wild, no numbers given]

### 2.3 Use of the extra corners and leftover strip (semicircle on a long side)

Leftover from a W x L tarp when R = L/2: a (W - R) x L strip along the opposite long edge, plus two spandrels (corner pieces) of area R^2 (1 - pi/4) each.

For 16 x 20 ft: strip 6 x 20 ft (120 sq ft) plus two spandrels of 21.5 sq ft each. Uses, in order of value: door flap (4 to 6 in overlap each side), stove-jack patch (≥ 18 in square, heat-proof fabric normally, not tarp), a sod skirt or storm flap strip around the base (circumference 2 pi r ≈ 31 ft, so a 1 ft skirt needs 31 sq ft), smoke flaps from the spandrels. [page for smoke flaps and door flap; skirt use is [general]]

### 2.4 Without cutting (Coalcracker, baseline)

Square tarp side S: pole length about S/2, pegged corners and edge midpoints. Enclosed by folding the last corner over as a door. Good for the "no-cut" option in the calculator, not a true cone. [video]

## 3. The maths

Notation: R = slant height (the radius of the cut sector), theta = sector angle, r = base (floor) radius, h = cone height, alpha = wall angle from horizontal, D = 2r.

### 3.1 Developable cone [calc, confirmed by the cone-development pages]

The rim of the floor circle becomes the arc of the sector, so arc length is preserved:

- R * theta = 2 pi r  →  **r = R * theta / (2 pi)**
- **h = sqrt(R^2 - r^2)** = R * sqrt(1 - (theta / 2 pi)^2)
- **alpha = arccos(r / R) = arccos(theta / 2 pi)** (wall angle from horizontal)
- Half apex angle of the cone: sin(beta) = r / R, so beta = 90 degrees - alpha.
- Floor area **A = pi r^2**.
- Wall circumference at height z: 2 pi r (1 - z/h).

Semicircle (theta = pi): r = R/2, h = R * sqrt(3)/2 ≈ 0.866 R, alpha = 60 degrees, D = R, A = pi R^2 / 4.
Rule of thumb: for any pure sector the wall angle depends only on theta. A larger theta lowers and widens the tent. theta = 240 degrees: alpha = 48.2 degrees. theta = 270 degrees: alpha = 41.4 degrees.

### 3.2 Overlap and seam closure [calc]

Closing needs the straight edges to cross, not just meet. If the edges overlap by arc length o at the hem, the effective angle is

theta_eff = theta - o / R, then r = (R theta - o) / (2 pi).

The overlap is a radial strip, so it tapers: at distance s from the apex its width is (o / R) * s. A 12 in hem overlap on R = 10 ft gives 6 in at half height and 0 at the apex. So size the overlap for the narrowest point you need sealed, and put the door where the overlap is widest, near the hem. Seam allowance for a sewn seam is the same idea: a flat-felled seam costs about 1 to 1.5 in of width on each piece [general].

Hem loss: a turned hem along the arc reduces R by the hem depth (1 to 2 in). Cut R = finished R + hem allowance. Use finished R in the formulas.

If the straight edges instead have a door gap (arc g left open at the hem, closed by a separate flap): theta_eff = theta + g / R.

### 3.3 Apex truncation (smoke hole, stove-pipe, or pole cap) [calc]

Cut a small arc of radius a (slant distance) from the apex. Then:

- Top opening radius: r_a = r * a / R (a = 0.5 ft in a R = 10 ft tent gives 0.25 ft, 3 in radius).
- Height of the truncated top above the floor: **h_t = h * (1 - a / R)**.
- The fabric is a frustum. Pole to the cut-off apex: h (full cone) if the pole goes to the notional apex through a cord, h_t if the pole ends in a cap or ring under the fabric.
- Pole length = h_t + cap/stick-out allowance (+ ground sink, say 0.5 ft). The Backwoods Home page keeps the apex as an intact loop tied to the pole, no hole [page].

### 3.4 Tilted pole or off-centre cut [snippet]

Traditional tipis are built lopsided: the circle centre sits about 30 in away from the top point, making an egg-shaped floor, with the front (door, smoke flaps) slope shallower and the back steeper [snippet, Backpacking Light thread; Appalachian Outfitters and Backwoods Home pages agree on "steeper in the back"]. Not needed for a first version of the calculator. Note it as an advanced option.

### 3.5 Where the tarp limits R [calc]

For a W x L tarp (W ≤ L), a sector of radius R and angle theta, apex positioned optimally, has a bounding box:

- theta ≤ 180 degrees: width 2 R sin(theta/2), depth R
- theta > 180 degrees: width 2R, depth **R (1 + |cos(theta / 2)|)**

It fits if (width ≤ L and depth ≤ W) (or rotated). Hence:

- Semicircle: **R = min(L / 2, W)**.
- Full circle minus a door wedge, theta near 360 degrees: R = min(W, L) / 2.
- General: solve for the largest R satisfying the two inequalities (monotonic, so a bisection works, as in the scripts below).

So for a 16 x 20 ft tarp the long side limits (R = 10), but the short side (16) is not used up (6 ft is spare). To use the width, increase theta: more of the tarp is used and the floor widens, at the cost of height. If W < L/2 (a long thin tarp like 10 x 20), the short side limits R = W and the long side is under-used.

### 3.6 Position of the stove jack [calc]

A hole at slant distance s from the apex has horizontal offset rho = r * s / R from the centre line and height z = h * (1 - s / R) above the floor.

A vertical pipe through that point goes through a sloped plane, so the hole is an ellipse: minor axis = hole diameter d_h across the slope, major axis = **d_h / cos(alpha)** along the slope. At alpha = 60 degrees the major axis is twice the minor, e.g. 6 in hole needs 12 in of slope length. Add the pipe-to-fabric gap (flashing, heat-resistant fabric, at least 18 in square of fireproof jack material per a canvas tent maker [snippet], and keep the flap tied back from the pipe [snippet]).

Placing the stove: for stove half width w_s, stove top at height z_s, required clearance c to the wall:

rho ≤ r * (1 - z_s / h) - w_s - c

(wall horizontal position at height z_s is r (1 - z_s / h)).
In a cone the wall closes in as you go up, so the pipe-to-fabric gap is set by the jack patch and the hole ellipse, not by rho.

The usual choice is stove at the centre or slightly towards the door, with the pipe through the apex truncation (section 3.3). For a centre-pole cone the pole and stove conflict: use a tripod/bipod, a hanging ridge cord from a tree, or put the stove offset by 1 to 3 ft and the jack in the wall. [Backwoods Home: put the fireplace "a little nearer the door than true centre".]

### 3.7 Door [calc]

The door is a wedge of angle phi opening at the hem, closed by a flap. The opening width at slant distance s from the hem is phi * (R - s); its vertical height is s * sin(alpha).

Example, semicircle, R = 10 ft, alpha = 60 degrees, 2.5 ft wide at the hem and 5 ft tall: s = 5 / 0.866 = 5.77 ft, phi = 2.5 / 10 = 0.25 rad (14.3 degrees), top width = 0.25 * (10 - 5.77) = 1.06 ft. So a pure sector door is a tall narrow triangle; crawl-in sized. For a walk-in door, use a lower alpha (theta > 180 degrees) or add a vertical door frame made from corner leftover.

### 3.8 Standing room [calc]

Fabric height at distance rho from the centre is z = h * (1 - rho / r). To stand at head height H_s, you need rho ≤ r * (1 - H_s / h). The standing circle radius is therefore r (1 - H_s / h).
For the 16 x 20 semicircle (r = 5, h = 8.66): a 6 ft head clearance needs rho ≤ 1.54 ft. A circle of just 3 ft diameter. For a 5 ft 9 in person with hat, 5.75 ft: 1.68 ft.

## 4. Worked examples (fabric in feet, finished R, no hem loss)

Method: bisection solution of section 3.5 (script appendix A). "ov 1 ft" = 1 ft of hem-arc overlap, "ht" = cone height with an apex cut of 0.5 ft slant.

### 16 x 20 ft

| theta | R | D (no overlap) | h | alpha | floor area sq ft | with 1 ft overlap: D, h, area |
|---|---|---|---|---|---|---|
| 180 | 10.00 | 10.0 | 8.66 | 60.0 | 78.5 | 9.7 / 8.75 / 73.6 |
| 200 | 10.00 | 11.1 | 8.31 | 56.3 | 97.0 | 10.8 / 8.42 / 91.5 |
| 220 | 10.00 | 12.2 | 7.92 | 52.3 | 117.3 | 11.9 / 8.04 / 111.3 |
| 240 | 10.00 | 13.3 | 7.45 | 48.2 | 139.6 | 13.0 / 7.59 / 133.0 |
| 270 | 9.37 | 14.1 | 6.20 | 41.4 | 155.2 | 13.7 / 6.38 / 148.3 |
| 300 | 8.57 | 14.3 | 4.74 | 33.6 | 160.4 | 14.0 / 4.97 / 153.3 |

Semicircle layout: R = 10 on a 20 ft edge, depth 10 of the 16 ft, spare 6 x 20 ft strip for flaps, skirt, jack patch.
Recommended: theta about 220 to 240 degrees: D 12 to 13 ft, h 7.5 to 8 ft.

### 12 x 16 ft

| theta | R | D | h | alpha | area sq ft |
|---|---|---|---|---|---|
| 180 | 8.00 | 8.0 | 6.93 | 60.0 | 50.3 |
| 220 | 8.00 | 9.8 | 6.33 | 52.3 | 75.1 |
| 240 | 8.00 | 10.7 | 5.96 | 48.2 | 89.4 |
| 270 | 7.03 | 10.5 | 4.65 | 41.4 | 87.3 |

(R = L/2 = 8 limits the semicircle; the extra 4 ft of width allows theta up to 240 degrees at full R.)

### 20 x 30 ft

| theta | R | D | h | alpha | area sq ft |
|---|---|---|---|---|---|
| 180 | 15.00 | 15.0 | 12.99 | 60.0 | 176.7 |
| 220 | 14.90 | 18.2 | 11.80 | 52.3 | 260.6 |
| 240 | 13.33 | 17.8 | 9.94 | 48.2 | 248.2 |
| 270 | 11.72 | 17.6 | 7.75 | 41.4 | 242.6 |

Best floor area is at theta about 220 degrees. A 13 ft pole is hard to find; theta = 240 to 270 gives 8 to 10 ft.

### 10 x 12 ft

| theta | R | D | h | alpha | area sq ft |
|---|---|---|---|---|---|
| 180 | 6.00 | 6.0 | 5.20 | 60.0 | 28.3 |
| 220 | 6.00 | 7.3 | 4.75 | 52.3 | 42.2 |
| 240 | 6.00 | 8.0 | 4.47 | 48.2 | 50.3 |
| 270 | 5.86 | 8.8 | 3.87 | 41.4 | 60.6 |

A 10 x 12 tent is a sitting shelter, 4.5 ft high. A small stove here is tight (see 5).

Reality checks: nominal tarp sizes are usually 3 to 6 in smaller when finished [general]. Subtract that from W and L before using the tables. Poly tarps stretch little and a stove can melt them; stove tents use silicone-nylon, canvas or a flame-retardant jack patch, and poly stays well away from the pipe.

## 5. The reverse direction

Given a floor diameter D (r = D/2), choose theta, then R = 2 pi r / theta, h = sqrt(R^2 - r^2), and the minimum tarp from section 3.5.
Given D and height h: **R = sqrt(r^2 + h^2)**, **theta = 2 pi r / R** (in degrees: 360 r / R), then the tarp.

Minimum tarp (short x long) by D and theta, from the script:

| D (ft) | theta 180 | theta 240 | theta 270 |
|---|---|---|---|
| 8 | 8 x 16 (h 6.9) | 9.0 x 12.0 (h 4.5) | 9.1 x 10.7 (h 3.5) |
| 10 | 10 x 20 (h 8.7) | 11.2 x 15.0 (h 5.6) | 11.4 x 13.3 (h 4.4) |
| 12 | 12 x 24 (h 10.4) | 13.5 x 18.0 (h 6.7) | 13.7 x 16.0 (h 5.3) |
| 14 | 14 x 28 (h 12.1) | 15.7 x 21.0 (h 7.8) | 15.9 x 18.7 (h 6.2) |
| 16 | 16 x 32 (h 13.9) | 18.0 x 24.0 (h 8.9) | 18.2 x 21.3 (h 7.1) |

Add hem and overlap: R_cut = R + hem; theta_cut = theta + o/R if overlapping.

Given D = 12 ft and a height: h 6 → R 8.49, theta 255, tarp 13.6 x 17.0; h 7 → R 9.22, theta 234, tarp 13.4 x 18.4; h 8 → R 10.0, theta 216, tarp 13.1 x 20.0; h 10 → R 11.66, theta 185, tarp 12.2 x 23.3.

### Two tarps or sewn panels

- Join along a long edge: the joined width is W1 + W2 minus about 1 in seam allowance, then use the same fit rule. Two 16 x 20 tarps joined along the 20 ft side give about 32 x 20: a semicircle would be R = 16 (D = 16 ft) but h = 13.9 ft, too tall to pitch. At theta = 270 degrees the box is 2R wide by 1.71 R deep, so R = 11.7, D = 17.6 ft, h = 7.7 ft [calc].
- Radial seam (gore) construction, N panels of apex angle phi = theta / N: hem chord c = 2 R sin(phi/2). Fits if c ≤ fabric width and R ≤ roll length. The seam is on a radius, so with straight hems the floor is an N-gon rather than a circle; circumradius r_n = c / (2 sin(pi / N_total)) where N_total = 360 / phi, nearly equal to r. For standard 60 in poly or 10 oz canvas rolls, R = 10 ft needs gores of at most about 5 ft chord, so phi ≤ 28.9 degrees, N ≥ 7 gores for a semicircle [calc].
- Seam position: put radial seams at the door edge and away from the stove side. Tape (Gorilla Tape or waterproof gaffer tape, as in the Far North method copied by Walk Wild [video]) or flat-felled seams. Double-stitched flat-felled minimum for door edges [page, Appalachian Outfitters].

## 6. Practical constraints for the 3D scene

### Stove clearance and size [snippet unless noted]

- Winnerwell Nomad (medium): keep at least 18 in (46 cm) from any combustible. A heat shield can halve it. [snippet, two retailer pages]
- Small Winnerwell Nomad View: body listed around 12.6 x 5.9 x 5.9 in packed; assembled with pipe about 14.8 x 18 x 71.8 in (L x W x H with pipe); firebox about 450 cu in. [snippet; retailer figures inconsistent, treat as approximate]
- Medium and large: 1500 cu in firebox on the large. [snippet]
- Typical small tent stove, **[general]**: 14 to 20 in long, 8 to 12 in wide, 10 to 16 in high on legs about 6 in; pipe 2.5 to 3 in diameter. Use these as scene defaults until measured from the real stove.
- Spark arrestor too close to the roof burned holes; use an extension and a double-wall section through the jack. [snippet]
- Jack: at least 18 in square of fireproof material. [snippet, canvas tent maker]

### Cot [general]

- US Army folding cot: 6 ft 3 in x 2 ft 3 in x about 17 in high (190 x 68 x 43 cm).
- Typical camp cot: 74 to 80 in x 25 to 32 in x 15 to 20 in high (188 to 203 x 64 to 81 x 38 to 51 cm).
- Suggested default scene object: 190 x 68 x 45 cm.

### Standing adult [general]

- US adult male average about 5 ft 9 in (175 cm), female about 5 ft 4 in (162 cm). Use a 6 ft (183 cm) reference figure with 2 in for a hat.
- Shoulder width: bideltoid about 18 to 19 in (46 to 48 cm); biacromial about 15 to 16 in (38 to 41 cm). Hip/body width sitting about 14 in (36 cm).
- Use the standing circle formula in 3.8 to show where the figure can stand.

### Fit check the 3D scene should run

For every object (cot, stove, person), check each corner: radial distance rho_c and height z_c satisfy z_c ≤ h (1 - rho_c / r), and the stove distance to the wall at its top height ≥ clearance.

For a 16 x 20 semicircle (D = 10 ft = 3.05 m, h = 8.66 ft = 2.64 m): a 190 x 68 cm cot centred has a corner radius of about 1.01 m, comfortably inside r = 1.52 m; a stove with top at 0.46 m has the wall about 1.26 m from centre at that height. A small stove on the centre line needs the pole replaced by a tripod or apex hole.

## 7. Standard tarp sizes [general, verify at retail; sizes are nominal, finished is about 3 to 6 in smaller]

US (ft): 5x7, 6x8, 8x10, 10x10, 10x12, 10x14, 10x20, 12x16, 12x20, 12x24, 15x20, 16x20, 16x24, 20x20, 20x30, 20x40, 30x40, 40x60.
Metric (m): 2x3, 3x3, 3x4, 4x4, 4x5, 4x6, 5x5, 5x6, 6x8. Conversion 1 ft = 0.3048 m (16 x 20 ft = 4.88 x 6.10 m).
Mark Davies uses 5 x 5 m canvas for a large hot-tent version. [video]

## 8. Suggested calculator contract

1. Forward: inputs W, L (finished), theta (or "auto-best"), hem, overlap, apex-cut a, door width/height, stove size/clearance, pole allowance. Outputs R, theta_eff, r, D, h, h_t, alpha, area, standing radius, tarp fit and leftover layout, pole length, jack position (s, rho, z) and ellipse, door wedge, overlap width at height, and warnings (R > pole stock, alpha < 35 degrees, stove clearance, fit false).
2. Reverse: inputs D or (D, h), theta preference, stock tarp list, panel width, outputs minimum tarp, nearest standard tarp, and gore plan.
3. Guards: theta in [90, 330] degrees; r ≤ R; clamp theta so the box fits; if W < L / 2, show "short side limits R = W".

## Appendix A. Reference script (matches the numbers above)

```python
import math
def box(R, th):                      # bounding box (width, depth) of a sector, apex on the edge
    if th <= math.pi: return 2*R*math.sin(th/2), R
    return 2*R, R*(1+abs(math.cos(th/2)))
def cone(R, th, ov=0.0, a=0.0):      # ov = hem overlap arc, a = apex cut (slant)
    te = th - ov/R
    r = R*te/(2*math.pi); h = math.sqrt(R*R - r*r)
    return dict(r=r, D=2*r, h=h, alpha=math.degrees(math.acos(r/R)),
                area=math.pi*r*r, ht=h*(1-a/R), ra=r*a/R)
def maxR(W, L, th):                  # bisection
    lo, hi = 0, 2*max(W, L)
    for _ in range(60):
        m = (lo+hi)/2; w, d = box(m, th)
        ok = (w <= L and d <= W) or (w <= W and d <= L)
        lo, hi = (m, hi) if ok else (lo, m)
    return lo
```

## Sources

Opened:
- Backwoods Home, "Make a Quick and Easy Tipi" (Van Putten), https://www.backwoodshome.com/?p=86785 (opened, full text)
- Appalachian Outfitters, "How to Make a Teepee Tent for Camping", https://www.appalachianoutfitters.com/blogs/news/how-to-make-a-teepee-tent-for-camping (opened). Note: its worked example has an arithmetic slip (says the slant is about 10.4 ft, then computes 11.7 ft).
- Backpacking Light thread on catenary cut and tipi panels, https://backpackinglight.com/forums/topic/108009/ (opened, partially relevant)
- YouTube transcripts read: UX76nBTlfs8, Ym-ZQAl0dYU, TRumBOh0qVM, gV_XT30JZmM, fXarzXFtWm4 (saved in transcripts/)

Snippet only:
- https://backpackinglight.com/forums/topic/107253/ and https://backpackinglight.com/forums/topic/any-success-with-diy-hot-tents-expensive-stove-and-cheap-tarp/ (off-centre tipi cut, hot tarp warnings)
- https://backpackinglight.com/forums/topic/designing-a-large-tipi
- https://opentextbc.ca/patterndevelopment/chapter/right-cone/ and https://opentextbc.ca/patterndevelopment/chapter/frustum-of-a-cone/ (cone and frustum development)
- https://raw.org/fab/templates/printable-cone-template-generator/ (sector to cone)
- https://library.uniteddiversity.coop/Ecological_Building/How-to-Make-a-Tipi.pdf (tipi layout)
- https://frontierbushcraft.com/2011/12/04/tarp-tipi-a-modern-take-on-a-classic-shelter-design/ (tarp tipi, fire risk)
- https://thehomesteadsurvival.com/how-to-make-a-hot-tarp-tent-tipi-with-homemade-wood-stove/ (fetch returned nothing)
- https://bushcraftuk.com/community/threads/tipi-out-of-tarps.39529/latest (fetch returned nothing)
- https://familycamptents.com/winnerwell-nomad-medium-tent-stove-review/ and Winnerwell retailer pages (northriveroutdoors.com, backcountry.com, sportsmans.com) for clearance and sizes
- https://walltentshop.com/products/hot-tent (stove jack 18 in square, 16x20 tent peak 9 ft 3 in with a 5 ft wall)
- YouTube, not transcribed: wtLdMIaIIFw (Far North), flvum--D3YA (Jordan Jonas), H1516IAqihQ (It's Good in the Woods), eVu-qV4vPPo, m6KypzEoaNA, tlqxTnneQyg, tX-nxuG1Vfs, X_okZcZ9Lsc
