import { BOX_X_PROCEDURE } from './boxX.js';
import { BUCKLE_TAB_FOLDS, PATCH_RULES } from './calculators.js';
import { SOURCES } from './sources.js';
import { TENSION_CASES, TENSION_PAGE } from './tension.js';
import type { RefPoint, RefTopic, SourceId, TopicId } from './types.js';

export const SAFETY_NOTE =
  'These figures come from manuals for certificated parachute materials and for military canvas, webbing and clothing repair. They are good shop practice to learn from, not a strength rating for anything you sew. Do not use them to build gear for climbing, fall protection, lifting or jumping.';

/** Shown on any topic or calculator that uses an Army figure. */
export const ARMY_NOTE =
  'The Army figures here were written for cotton duck, cotton webbing and clothing. They are not nylon pack figures.';

/** 2.5 prints as 2 1/2", the way the manuals write it. */
export function inchFraction(n: number): string {
  const whole = Math.floor(n);
  const sixteenths = Math.round((n - whole) * 16);
  if (sixteenths === 0) return `${whole}"`;
  if (sixteenths === 16) return `${whole + 1}"`;
  const g = [8, 4, 2, 1].find((d) => sixteenths % d === 0)!;
  const frac = `${sixteenths / g}/${16 / g}`;
  return whole === 0 ? `${frac}"` : `${whole} ${frac}"`;
}

const PATCH_ROWS = Object.values(PATCH_RULES);

const stated = (page: string, text: string, source?: SourceId): RefPoint => ({ basis: 'stated', page, text, ...(source ? { source } : {}) });
const derived = (page: string, text: string, source?: SourceId): RefPoint => ({ basis: 'derived', page, text, ...(source ? { source } : {}) });
const shop = (text: string): RefPoint => ({ basis: 'shop', text });

export const TOPICS: RefTopic[] = [
  {
    id: 'stitch-length',
    title: 'Stitch length (stitches per inch)',
    summary: 'Container fabric is sewn at 7 to 11 stitches per inch and heavy webbing at 5 to 7. More stitches is not always stronger: too many holes weaken the cloth.',
    points: [
      stated('2-25', 'Stitches per inch depends on thread size and stitch type. Too many stitches per inch perforates the material and weakens the seam.'),
      stated('2-25', 'More rows of stitching generally adds strength, until the rows perforate the material too.'),
      stated('7-15', 'Set the tension on a scrap of similar material and thickness before sewing the real piece.'),
      stated('7-15', 'To repair a broken seam, overstitch at least 4 to 6 inches past each end of the damage. For zigzag work, 1/4" past each end is standard.'),
    ],
    tables: [{
      caption: 'Stitches per inch by job',
      columns: ['Job', 'Stitch', 'Stitches per inch'],
      rows: [
        ['Velcro on a container', '301 straight', '7 to 11'],
        ['Plastic stiffener in a flap', '301 straight', '7 to 9'],
        ['Side flap, deployment bag', '301 straight; binding with a double needle', '5 to 9'],
        ['Pockets, leg pads', '301 straight; binding with a double needle', '7 to 11'],
        ['Zigzag tacking', '308 zigzag', '7 to 11'],
        ['Harness webbing, 5-cord thread', 'Harness machine', '5 to 7 (4 to 6 on one job)'],
        ['Bar tack', 'Bar tacker', '1" long, 42 stitches'],
      ],
      page: '7-43 to 7-46, 7-54, 7-58, 7-74, 7-82, 7-85',
    }],
    gaps: ['The handbook names no stitch count at which a seam starts to lose strength.'],
    tags: ['spi', 'stitch', 'density', 'tension', 'seam'],
  },
  {
    id: 'stitch-patterns',
    title: 'Box-X, W-W and bar tacks',
    summary: 'Use a box-X or bar tack where a strap meets a panel. Mark the pattern before you sew it, and keep the tack outboard of any seam it would otherwise hang on.',
    points: [
      stated('2-25', 'Stitch pattern and its length both affect strength. A W-W pattern is stronger than a box-X.'),
      stated('7-52, 7-60', 'Harness joints are glued in place and the pattern points marked before any heavy stitching.'),
      stated('7-46, 7-82', 'The standard bar tack is 1" long with 42 stitches.'),
      stated('6-15', 'No bar tacker: a zigzag machine with the stitch regulator turned down makes an acceptable bar tack.'),
      stated('2-25', 'How many times webbing is re-sewn affects the joint. Get it right the first time rather than unpicking and sewing through the same place.'),
      stated('2-10, 2-11', 'A strap that runs continuously through a junction is stronger than one pieced in steps, and it still wraps the load if the stitching fails.'),
      stated('13-4', 'The Army manual sews a box-X as one continuous line of stitching, in the order shown above.', 'tm-4-42-21'),
      derived('13-4', 'Following that order, the two short sides are sewn twice.', 'tm-4-42-21'),
      stated('13-5', 'For a tab that gets pulled hard, the Army manual adds a second piece of webbing across it, sewn the same way.', 'tm-4-42-21'),
      stated('0038-4', 'On clothing, a belt loop tack sits 1/8" in from the edge.', 'tm-10-8400'),
    ],
    tables: [{
      caption: 'Bar tack sizes: clothing and parachute gear',
      columns: ['For', 'Where', 'Size', 'Stitches'],
      rows: [
        ['Clothing', 'Default', '3/8" x 1/8"', '28'],
        ['Clothing', 'Belt loops, pocket ends, flap ends (cold-weather trousers)', '1/2" long', 'Not stated on that page'],
        ['Clothing', 'Suspender loops, zipper pulls', '3/4" long', 'Not stated on that page'],
        ['Parachute gear', 'Containers', '1" long', '42'],
      ],
      rowCites: [
        { source: 'tm-10-8400', page: '0015-4' },
        { source: 'tm-10-8400', page: '0022-3' },
        { source: 'tm-10-8400', page: '0022-3' },
        { source: 'faa', page: '7-46, 7-82' },
      ],
    }],
    diagram: 'box-x',
    procedure: BOX_X_PROCEDURE,
    related: ['buckle-tabs'],
    gaps: [
      'The Army manual gives the sewing order for a box-X, but no source here gives the box length.',
      'No source lays out a W-W pattern, and none says how much stronger it is than a box-X.',
      'No joint strength percentages are given, so StitchSmith does not calculate one.',
      'The clothing manual prints a tolerance for its 3/8" tack on p. 0015-4, but the print is garbled, so it is left out.',
      'No stitch count is given for the 1/2" and 3/4" clothing tacks.',
    ],
    tags: ['box-x', 'box x', 'bartack', 'bar tack', 'w-w', 'reinforce', 'webbing', 'tack', 'belt loop', 'pocket'],
  },
  {
    id: 'strap-ends',
    title: 'Strap ends and cut length',
    summary: 'Every fold uses webbing, so cut length is finished length plus the folds. A free end that runs through an adjuster needs a folded stop so it cannot pull out.',
    points: [
      shop('Folding over a buckle or ladderlock takes 1.25" per end. StitchSmith adds it to the cut.'),
      stated('7-53', 'Folded stop: mark 3.50" from the cut end, fold the end to the mark, fold once more for three layers, then sew across the center. The loose fold jams against the adapter if the strap slips.'),
      derived('7-53', 'Three equal layers of a 3.50" mark are 1.75" each, so the stop takes 3.50" off the finished length. That matches the handbook\'s own 3.50" allowance.'),
      stated('7-54', 'Strap with an adjustable V-ring: first mark at 2", then two more folds for four layers.'),
      stated('7-60', 'When rebuilding a main strap the handbook adds 5" for the end fold-back and at least 6" spare. Trim the scrap; you cannot add length back.'),
    ],
    calculator: 'strap-length',
    related: ['buckle-tabs'],
    gaps: ['3.50" was sized for harness webbing and hardware. Fold one in your own webbing and try to pull it through your adjuster.'],
    tags: ['fold', 'fold back', 'tail', 'ladderlock', 'tri-glide', 'buckle', 'stop', 'cut length', 'strap'],
  },
  {
    id: 'buckle-tabs',
    title: 'Buckle tabs (chapes)',
    summary: 'A chape is a webbing tab that holds a buckle or ring. How you fold it sets the cut length: two to four times the finished length.',
    points: [
      stated('13-2', 'The Army manual folds a buckle tab one of four ways. L is the finished length of the tab.', 'tm-4-42-21'),
      stated('13-5', 'For a tab that gets pulled hard, the manual adds a second piece of webbing across it, sewn with the same box-X.', 'tm-4-42-21'),
      shop('A buckle tab is a separate short part that is sewn down to a panel. It is not a strap end. A StitchSmith strap that folds back over a buckle or ladderlock still takes 1.25" per fold, and the strap calculator adds that for you.'),
    ],
    tables: [{
      caption: 'Cut length by fold type',
      columns: ['Fold', 'Cut length', 'What you get'],
      rows: BUCKLE_TAB_FOLDS.map((f) => [`Type ${f.fold}`, f.cut, f.result]),
      source: 'tm-4-42-21',
      page: '13-2',
    }],
    calculator: 'buckle-tab',
    related: ['strap-ends', 'stitch-patterns'],
    gaps: [
      'The manual gives no webbing width, strength or box size for these tabs.',
      'The manual is for canvas items. Fold one tab in your own webbing before you cut a batch.',
      'For type 3 the manual gives 1" to 2" of overlap. The calculator starts at 1 1/2", which is our midpoint, not a printed figure.',
    ],
    tags: ['chape', 'buckle tab', 'd-ring tab', 'ring', 'tab', 'fold', 'cut length', 'webbing', 'hardware'],
  },
  {
    id: 'webbing',
    title: 'Webbing and tape types',
    summary: 'As a rule of thumb, 1" or wider and over 1,000 lb is webbing; anything less is tape. Named types tell you width, weave and rated strength.',
    points: [
      stated('3-4', 'Needle-woven webbing can fail suddenly once an edge is nicked under tension, so parachute makers use shuttle-woven webbing for harnesses.'),
      stated('3-3', 'Resin-treated webbing (condition R) is stiffer than untreated (condition U).'),
      stated('3-7, 3-8', 'Type 7 webbing is 1/16" thick and Type 13 is 3/32" thick. No other thickness is printed.'),
    ],
    tables: [
      {
        caption: 'Webbing (PIA-W-4088)',
        columns: ['Type', 'Width', 'Rated strength', 'Common use'],
        rows: [
          ['1', '9/16"', '500 lb', 'Stow band loops'],
          ['4', '3"', '1,800 lb', 'Wraps, container reinforcing'],
          ['6', '1 23/32"', '2,500 lb', 'Buffer strips'],
          ['7', '1 23/32"', '6,000 lb', 'Sport harness, risers'],
          ['8', '1 23/32"', '4,000 lb', 'Main risers, harness'],
          ['12', '1 23/32"', '1,200 lb', 'Harness buffers, wraps'],
          ['13', '1 23/32"', '7,000 lb', 'Sport and military harness'],
          ['17', '1"', '2,500 lb', 'Chest straps, carry handles'],
        ],
        page: '3-7, 3-8',
      },
      {
        caption: 'Tape (PIA-T-5038)',
        columns: ['Type', 'Widths', 'Rated strength', 'Common use'],
        rows: [
          ['3 (binding tape)', '3/8", 3/4", 1"', '200, 400, 525 lb', 'Edge binding, reinforcing'],
          ['4 (square weave)', '1/2", 1", 1 1/2"', '550, 1,000, 1,500 lb', 'Bridles, reinforcing'],
        ],
        page: '3-9',
      },
    ],
    gaps: ['Ratings belong to certified, traceable webbing. Craft and hardware-store webbing has no rating unless its maker gives one.'],
    tags: ['type 7', 'type 8', 'type 17', 'tape', 'strength', 'width', 'mil-spec', 'nylon'],
  },
  {
    id: 'thread-needle',
    title: 'Thread and needles',
    summary: 'Lighter fabric takes smaller thread and a smaller needle. For size E (69) bonded nylon, the machine must take at least a size 18 needle.',
    points: [
      stated('6-15', 'A machine must take at least a size 18 needle to handle size E (69) thread. E thread does most of a rigger\'s sewing.'),
      stated('2-25', 'The lighter the fabric, the smaller the thread and the needle, so the needle does not damage the weave.'),
      stated('2-25', 'Bigger needles make bigger holes. A blunt or damaged point does more harm to webbing and weakens it, so change the needle before a webbing job.'),
      stated('6-21', 'Round points are for cloth: they part the fibers. Diamond points cut, and are for leather.'),
      stated('172', 'The Navy manual pairs size E nylon thread with a size 21 or 22 needle (its Table 11-1). The FAA handbook says only that the machine must take at least size 18. Both are shown here; neither is a rule for your machine.', 'navy-pr-3-2'),
    ],
    related: ['thread-tension'],
    tables: [{
      caption: 'Nylon thread (V-T-295)',
      columns: ['Size', 'Strength, single thread', 'Common use'],
      rows: [
        ['E', '8.5 lb', 'General sewing'],
        ['FF', '16 lb', 'Container reinforcing'],
        ['3 cord', '24 lb', 'Light harness work'],
        ['5 cord', '40 lb', 'General harness work'],
      ],
      page: '3-14',
    }],
    gaps: ['No needle size is given for any thread but E. Use your machine manual for the others.'],
    tags: ['needle', 'thread', 'bonded nylon', 'size 69', 'v69', 'size 18'],
  },
  {
    id: 'troubleshooting',
    title: 'Fix a bad stitch',
    summary: 'Look up what the machine is doing and work down the causes. The chart is for a light-duty, drop-feed machine.',
    points: [
      stated('6-23', 'If the machine jams, do not force it.'),
      stated('6-23', 'Brush out lint at least weekly and keep the shuttle race oiled.'),
      stated('6-23', 'Leave a scrap under the presser foot when you finish, so the feed dogs do not wear the foot.'),
    ],
    tables: [{
      caption: 'Trouble, cause and remedy',
      columns: ['Trouble', 'Probable cause', 'Remedy'],
      rows: [
        ['Needle breaks', 'Wrong needle class or variety', 'Use the correct needle'],
        ['Needle breaks', 'Needle loose in clamp', 'Tighten the clamp screw'],
        ['Needle breaks', 'Needle too small for the fabric', 'Use a larger needle'],
        ['Needle breaks', 'Pulling on the fabric', 'Let the machine feed it'],
        ['Needle thread breaks', 'Thread too heavy for the needle', 'Larger needle or smaller thread'],
        ['Needle thread breaks', 'Right-twist thread', 'Use left-twist thread'],
        ['Needle thread breaks', 'Threaded wrong', 'Check the threading'],
        ['Needle thread breaks', 'Needle tension too tight', 'Loosen it'],
        ['Needle thread breaks', 'Take-up spring out of adjustment', 'Adjust it'],
        ['Needle thread breaks', 'Burr on bobbin case, shuttle point or tension discs', 'Smooth with emery cloth'],
        ['Needle thread breaks', 'Thread rubbing the presser foot', 'Adjust the presser foot'],
        ['Needle thread breaks', 'Needle bent or blunt', 'Replace it'],
        ['Bobbin thread breaks', 'Bobbin tension too tight', 'Adjust it'],
        ['Bobbin thread breaks', 'Bobbin threaded wrong', 'Thread it to revolve clockwise'],
        ['Bobbin thread breaks', 'Bobbin wound too full', 'Remove some thread'],
        ['Bobbin thread breaks', 'Thread lapped over itself on the bobbin', 'Rewind it straight'],
        ['Bobbin thread breaks', 'Dirty bobbin case', 'Clean and lubricate it'],
        ['Skipped stitches', 'Machine out of time', 'Time the needle to the shuttle'],
        ['Skipped stitches', 'Thread controller spring out of adjustment', 'Adjust it'],
        ['Seam draws up', 'Needle and bobbin tension both too tight', 'Loosen both'],
        ['Stitches pile up', 'Stitch regulator out of adjustment', 'Adjust it'],
        ['Stitches pile up', 'Too much presser foot pressure', 'Loosen the pressure screw'],
        ['Feed dog hits the throat plate', 'Feed dog set too high', 'Lower it'],
      ],
      page: '6-23',
    }],
    related: ['thread-tension'],
    tags: ['skipped stitches', 'puckering', 'thread breaks', 'needle breaks', 'bobbin', 'jam', 'timing'],
  },
  {
    id: 'thread-tension',
    title: 'Thread tension, by picture',
    summary: 'Look at where the two threads lock. In the middle of the fabric is right. If one thread lies straight along a face, adjust the needle tension first.',
    points: [
      stated(TENSION_PAGE, 'The Navy manual describes these three seams for a Singer 31-15 lockstitch machine.', 'navy-pr-3-2'),
      stated(TENSION_PAGE, 'Set the needle tension only with the presser foot down.', 'navy-pr-3-2'),
      stated(TENSION_PAGE, 'On that machine, turning the needle tension clockwise tightens it. Check your own machine\'s manual.', 'navy-pr-3-2'),
      stated(TENSION_PAGE, 'Once the bobbin tension is set for a thread it seldom needs changing, so adjust the needle tension first.', 'navy-pr-3-2'),
      stated('7-15', 'Set the tension on a scrap of similar material and thickness before sewing the real piece.'),
    ],
    diagram: 'thread-tension',
    tables: [{
      caption: 'What the seam shows',
      columns: ['What you see', 'Cause', 'Fix'],
      rows: TENSION_CASES.map((c) => [c.see, c.cause, c.fix]),
      source: 'navy-pr-3-2',
      page: TENSION_PAGE,
    }],
    related: ['troubleshooting', 'thread-needle'],
    gaps: ['No manual here gives thread tension as a number. Sew a scrap of the same layers and look at it.'],
    // Search words only: the manual does not use every one of these terms.
    tags: ['tension', 'loops', 'looping', 'loose', 'bird nest', 'birdnest', 'nest', 'bobbin', 'needle thread', 'balanced', 'lockstitch'],
  },
  {
    id: 'machines',
    title: 'Which machine for which job',
    summary: 'Drop feed is for light fabric, needle feed for medium work, and compound feed for thick stacks.',
    points: [
      stated('6-15', 'A small shop starts with three: a light single needle, a double needle with a binder, and a medium zigzag.'),
      stated('6-15', 'On a budget, buy the double needle first. Take out one needle and bobbin and it works as a single needle.'),
      stated('6-15', 'Old machines are fine if they are not worn out and parts are available. Get the operator and parts manuals.'),
      stated('6-16', 'Repairing a container calls for a medium-duty single needle with compound feed.'),
    ],
    tags: ['walking foot', 'compound feed', 'drop feed', 'zigzag', 'industrial', 'double needle'],
  },
  {
    id: 'seams-binding',
    title: 'Seams, grain and edge binding',
    summary: 'Binding hides and protects a raw edge, and on a joined seam it carries load too. Cut on the bias where you want stretch.',
    points: [
      stated('6-16', 'Binding with a single needle takes two passes and a tape folder. Sew the inner stitch first.'),
      stated('7-47', 'On an inside seam closed by binding, a second row goes directly on top of the inside row. The handbook calls this very important.'),
      stated('7-83', 'Bind the mouth of a bag while it is flat. Bind the inside seam after the bag is sewn, leave a 2" tail, double it back and bar tack it.'),
      stated('7-86', 'On a pocket, start the binding at a bottom corner opposite the mouth.'),
      stated('2-25', 'Parachute panels are joined with a French fell seam and a 301 straight stitch.'),
      stated('2-25', 'Reinforcing tape adds strength to a seam but can take away its stretch.'),
      stated('2-6', 'Fabric cut on the bias stretches more under load than fabric cut square to the grain.'),
    ],
    gaps: [
      'No seam allowance widths are given for these seams. Use the allowance in your pattern.',
      'Inner row first is the handbook\'s order for flat tape work. A padded strap in StitchSmith sews the outside row first, so the second row can compress the foam. Follow the pattern step.',
    ],
    tags: ['binding', 'edge tape', 'french seam', 'flat felled', 'bias', 'grain', 'grosgrain'],
  },
  {
    id: 'velcro',
    title: 'Sewing Velcro',
    summary: 'Sew around the edge, 1/8" in. Add a row down the center on any piece 1" or wider.',
    points: [
      stated('7-44', 'Stitch the perimeter 0.12" from the edge.'),
      stated('7-44', 'On any piece 1" or wider, sew a row down the center. It stops the middle lifting and loading the outside row.'),
      stated('7-44', 'The loop side may be wider than the hook for protection, for example 3/4" hook on 1" loop.'),
      stated('7-43', 'Cut it with scissors, not a hot knife.'),
      stated('7-43', 'Put it where it can be replaced without taking the whole piece apart.'),
      shop('Long runs draw in as you sew: about 1/2" over 46". Cut long and trim after.'),
    ],
    gaps: ['Shops disagree on the center row. Some production sewers add one only where the load pulls on the Velcro. The handbook\'s width rule is the cautious choice.'],
    tags: ['hook and loop', 'hook', 'loop', 'center row', 'centre line'],
  },
  {
    id: 'grommets-stiffeners',
    title: 'Grommets and stiffeners',
    summary: 'A stiffener spreads a grommet\'s load along its length. Cut the stiffener hole larger than the grommet shank, or it will crack when you set it.',
    points: [
      stated('7-44', 'Plastic stiffeners are commonly 0.025", 0.040" or 0.060" thick. MDS nylon is the most used; HDPE and polycarbonate also work.'),
      stated('7-45', 'Clip the sharp corners and sand rough edges before the stiffener goes in.'),
      stated('7-45', 'Drill a 3/8" hole for the example grommet. Too small a hole is the common mistake: the plastic cracks as the grommet sets.'),
      stated('7-46', 'Check the set with a feeler gauge. The gap under the rim should be no more than 0.010"; if it is more, strike the set again.'),
      stated('7-43', 'To reuse a damaged hole, zigzag around it, sear the frayed edge, then set the new grommet.'),
    ],
    gaps: ['Hole sizes are not given for other grommet sizes.'],
    tags: ['grommet', 'eyelet', 'stiffener', 'hdpe', 'plastic', 'backing'],
  },
  {
    id: 'shrinkage',
    title: 'Sewing shrinks the piece',
    summary: 'Stitching draws material in. Mark long, cut longer, and trim after sewing.',
    points: [
      stated('7-60, 7-61', 'A webbing strap with four stitched areas loses about 3/4" in total, so it is marked 3/4" longer than the finished length.'),
      derived('7-60, 7-61', 'That averages about 3/16" per stitched area, though the handbook says most of it comes from two of the four.'),
      stated('7-22', 'Hold a little tension on the seam as you sew to reduce it.'),
      shop('Edge taping draws a panel in by about 1/4".'),
      shop('Cut PALS rows 1" long and trim them flush after sewing.'),
    ],
    tags: ['take-up', 'pucker', 'draw in', 'cut long', 'trim'],
  },
  {
    id: 'patching',
    title: 'Patch a tent, tarp or pack',
    summary: 'A sewn patch covers the damage plus 2" on every side, with a 1/2" allowance turned under. Canvas takes a wider turn. Tape is the quick field fix.',
    points: [
      stated('7-18', 'Allow 2" from each edge of the damage. A 7" square makes a 6" finished patch with a 1/2" allowance.'),
      stated('7-18', 'Line up the patch\'s ripstop grid with the fabric\'s.'),
      stated('7-18', 'Work around the patch so the bulk of the fabric stays out from under the machine arm, and oversew 4 to 6" past the start.'),
      stated('7-16', 'Tape for a hole: 2" square. Tape for a tear: about 2" longer than the tear. Use one piece on each side for a tear, and round the corners to about 1/8".'),
      stated('7-17', 'To make a tape patch permanent, sew about 1/8" in from its edge.'),
      derived('9-2', 'For canvas and clothing, the overlap left is the cut past the damage minus the turn under: 2".', 'tm-4-42-21'),
      stated('14', 'Canvas patch on a tent slope: shape the top edge to a point so it sheds water. The 1948 Army manual gives 22 1/2 degrees for the angle.', 'tm-10-269'),
    ],
    tables: [{
      caption: 'Turned-edge patch by fabric',
      columns: ['Fabric', 'Cut past damage, each side', 'Turn under', 'Overlap left', 'Stitch from fold'],
      rows: PATCH_ROWS.map((r) => [
        r.label,
        inchFraction(r.cutPastIn),
        inchFraction(r.turnUnderIn),
        // The FAA prints the 2" itself; for the Army rows it is cut minus turn under.
        `${inchFraction(r.cutPastIn - r.turnUnderIn)}${SOURCES[r.cites[0].source].army ? ' (worked out)' : ''}`,
        r.stitchFromFold ?? 'Not stated',
      ]),
      rowCites: PATCH_ROWS.map((r) => ({ source: r.cites[0].source, page: r.cites.map((c) => c.page).join(', ') })),
    }],
    calculator: 'patch',
    gaps: [
      'The nylon figures are canopy methods and the canvas and clothing figures are for cotton. Coated and laminated fabrics are not covered: they may need tape or glue made for them.',
      'The manual gives the angle for a pointed canvas patch but StitchSmith does not draw one. The calculator gives the rectangle only.',
    ],
    tags: ['repair', 'ripstop', 'hole', 'tear', 'tape', 'tent', 'tarp', 'canvas', 'clothing', 'duck'],
  },
  {
    id: 'cord-loops',
    title: 'Spliced cord loops',
    summary: 'Hollow braided cord can be threaded back inside itself to make a neat, knot-free loop.',
    points: [
      stated('7-82', 'For a cord with an eye at each end: mark the finished length X in the middle, and leave half of X plus 2" at each end.'),
      derived('7-82', 'Total cut length is therefore twice X plus 4".'),
      stated('7-82', 'Feed each tail inside the cord until it comes out about 1" past the center, pull it snug, then bar tack or zigzag the eyes and the center.'),
      stated('7-81', 'For a single loop, marks 1" apart give an eye of about 1/2".'),
    ],
    calculator: 'cord-loop',
    gaps: ['This needs hollow braid. Cord with a core will not take it until the core is removed.'],
    tags: ['finger trap', 'splice', 'cord', 'loop', 'dyneema', 'amsteel', 'eye'],
  },
  {
    id: 'care',
    title: 'Clean and dry nylon gear',
    summary: 'Wash as little as possible, by hand with mild soap, and hang it to dry. Rinse out salt water the same day.',
    points: [
      stated('7-11', 'Washing can weaken nylon, make it more porous and shrink it. Spot clean first. Do not dry clean or wring it.'),
      stated('7-10', 'Salt water dries to crystals that damage fabric and cord. Rinse several times in warm fresh water, within 8 hours.'),
      stated('7-10', 'Mildew: mild soap and water, rinse well, hang to dry.'),
      stated('7-10', 'Acid leaves dull or white spots that turn powdery. Neutralize with ammonia and distilled water, then cut out and patch the area.'),
      stated('7-11', 'Hang it full length to dry, or the seams can shrink unevenly.'),
    ],
    gaps: ['This is advice for uncoated parachute nylon. Follow the maker\'s care label on coated fabric.'],
    tags: ['wash', 'mildew', 'salt', 'clean', 'dry', 'acid', 'stain'],
  },
];

export const TOPIC_BY_ID = new Map<TopicId, RefTopic>(TOPICS.map((t) => [t.id, t]));

export function isTopicId(v: unknown): v is TopicId {
  return typeof v === 'string' && TOPIC_BY_ID.has(v as TopicId);
}

export function topicHref(id: TopicId): string {
  return `#/reference?topic=${id}`;
}

/** `#/reference?topic=velcro` gives `velcro`; anything else gives null. */
export function topicFromHash(hash: string): TopicId | null {
  const m = /^#\/?reference\?(.*)$/.exec(hash);
  const id = m ? new URLSearchParams(m[1]).get('topic') : null;
  return isTopicId(id) ? id : null;
}

/** Every word must appear somewhere in the topic. */
export function searchTopics(query: string): RefTopic[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return TOPICS;
  return TOPICS.filter((t) => {
    const hay = [t.title, t.summary, ...t.tags, ...t.points.map((p) => p.text), ...(t.gaps ?? []), ...(t.procedure ? [t.procedure.title, ...t.procedure.steps] : []), ...(t.tables ?? []).flatMap((x) => [x.caption, ...x.rows.flat()])].join(' ').toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}
