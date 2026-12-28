/** Plain-sentence marking-out and cutting steps, in build order. */
import { formatLength } from './format.js';
import { MM_PER_FT, type TeepeeModel } from './types.js';

const rad = (d: number): number => (d * Math.PI) / 180;

export function markingSteps(model: TeepeeModel): string[] {
  const { cone, layout, door, jack, inputs, reverse } = model;
  const units = inputs.units;
  const L = (mm: number): string => formatLength(mm, units, mm >= MM_PER_FT ? 'big' : 'small');
  const steps: string[] = [];

  const theta = cone.cutAngle;
  const R = cone.cutRadius;
  const { sheetAlong, apex, edgeA, edgeB } = layout;

  if (reverse) {
    steps.push(
      `Start from a sheet at least ${L(reverse.minTarp.short)} × ${L(reverse.minTarp.long)}.`,
    );
  }

  if (!reverse && layout.seams.length > 0) {
    const where = layout.seams
      .map((s) =>
        s.axis === 'across'
          ? `${L(s.offset)} from the left-hand end of the base edge`
          : `${L(s.offset)} in from the base edge`,
      )
      .join(' and ');
    steps.push(
      `Sew the ${inputs.tarp_count} tarps together edge to edge along their ${inputs.join_edge} edges with a ${L(inputs.seam_allowance)} seam allowance on each piece. The finished sheet is ${L(layout.sheetAlong)} × ${L(layout.sheetAcross)}, with the seam ${layout.seams.length > 1 ? 'lines' : 'line'} ${where}.`,
    );
  }

  const inFromEdge = apex.y > 0 ? ` and ${L(apex.y)} in from it` : ', on the edge itself';
  steps.push(
    `Lay the sheet flat with its ${L(sheetAlong)} edge nearest you; this is the base edge. Mark the centre ${L(apex.x)} along the base edge from the left-hand corner${inFromEdge}.`,
  );

  steps.push(
    `Tie a string to the centre mark and set a marker at R = ${L(R)}. Sweep the arc as a ${theta.toFixed(1)}° sector centred on the line running straight in from the base edge.`,
  );

  if (theta > 180 + 1e-6) {
    steps.push(
      `Snap two straight lines from the centre to the marks on the base edge: one ${L(edgeA.x)} from the left-hand corner and one ${L(sheetAlong - edgeB.x)} from the right-hand corner. Each line runs to where the arc meets the edge.`,
    );
  } else if (Math.abs(theta - 180) <= 1e-6) {
    steps.push(
      'The two straight edges are the tarp edge itself, so there are no cut lines to snap: the arc ends at the two ends of the sector on the base edge.',
    );
  } else {
    const a = 90 - theta / 2;
    steps.push(
      `Snap two straight lines from the centre out to the arc, each at ${a.toFixed(1)}° to the base edge, one rising to the right and one to the left.`,
    );
  }

  if (inputs.apex_cut > 0) {
    steps.push(
      `Swing a second, small arc at ${L(inputs.apex_cut)} from the centre. This piece is cut away to leave the smoke hole or pole opening.`,
    );
  } else {
    steps.push(
      'Leave the centre point whole. Sew a small loop or a grommet there for the pole or a hanging line.',
    );
  }

  if (inputs.hem > 0) {
    steps.push(
      `Mark the hem fold with a third arc at ${L(cone.slant)} from the centre, ${L(inputs.hem)} inside the cut arc. Fold the strip up along this line.`,
    );
  }

  if (inputs.overlap > 0) {
    const ang = theta - cone.effectiveAngle;
    steps.push(
      `Mark the overlap line ${ang.toFixed(1)}° in from the left-hand cut edge, running from the centre out to the arc (${L(inputs.overlap)} of overlap along the hem). The left-hand edge laps over the right-hand edge up to this line.`,
    );
  }

  steps.push(
    `Mark the door top on both straight cut edges ${L(door.topFromApex)} from the centre, measured along the edge. The door opening is ${L(inputs.door_width)} wide at the hem and ${L(door.height)} high, narrowing to ${L(door.topWidth)} at the top.`,
  );

  if (jack) {
    if (jack.throughApex) {
      steps.push(
        `The stove jack is not needed on the wall: the pipe rises close enough to the centre line (or inside the cut-away apex) that it leaves through the apex opening. Make the apex opening big enough for the pipe and a heat-proof collar.`,
      );
    } else {
      const bearing = ((jack.bearing % 360) + 360) % 360;
      const arcDistance = jack.slantFromApex * rad((bearing / 360) * cone.effectiveAngle);
      steps.push(
        `Mark the stove jack ${L(jack.slantFromApex)} from the centre, and ${L(arcDistance)} from the right-hand cut edge measured along the arc at that radius. Draw a ${L(jack.holeMinor)} × ${L(jack.holeMajor)} hole there (the long side runs up and down the slope) and a ${L(jack.patchSize)} square heat-proof patch around it.`,
      );
    }
  }

  steps.push(
    'Cut the sector out along the marked lines. Sew the heat-proof patch on before you cut the stove jack hole.',
  );

  for (const lo of model.leftovers) {
    steps.push(
      `Keep the ${lo.count > 1 ? `${lo.count} ` : ''}${lo.label.toLowerCase()} (${lo.id === 'corners' ? 'each within ' : ''}${L(lo.width)} × ${L(lo.length)}). ${lo.use}.`,
    );
  }

  steps.push(
    `The finished tent is ${L(cone.diameter)} across the floor and ${L(cone.height)} high. Cut the pole ${L(model.poleLength)} long, from the ground to the fabric top.`,
  );

  return steps;
}
