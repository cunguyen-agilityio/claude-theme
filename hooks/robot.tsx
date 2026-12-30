import type { ClientModule, ClientSurface } from 'claude-code';

// A small robot of square pixels that runs from one end of its room to the
// other, looks around there, and runs back. It is drawn on the app's grid of
// characters, whose cells are twice as tall as they are wide.
const ACROSS = 0.375;
const DOWN = 0.1875;
const WIDTH = 14 * ACROSS;
// Two pixels more than the robot, for its bounce.
const HEIGHT = 16 * DOWN;

const CLAY = '#d97757';
const SHADE = '#b85c3f';
const SCREEN = '#2e211b';
const LIGHT = '#fbe3d6';

const TICK = 33;
const STEP = 0.25;
const REST = 30;

type Part = readonly [
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
];

// Facing right, in pixels, from the back to the front.
const BODY: readonly Part[] = [
  [6, 0, 2, 1, LIGHT],
  [6, 1, 2, 1, SHADE],
  [0, 7, 1, 2, CLAY],
  [13, 7, 1, 2, CLAY],
  [1, 8, 12, 1, CLAY],
  [2, 2, 10, 8, CLAY],
  [2, 10, 10, 1, SHADE],
  [4, 4, 8, 4, SCREEN],
  [6, 5, 1, 2, LIGHT],
  [9, 5, 1, 2, LIGHT],
];

const STANDING: readonly Part[] = [
  [3, 11, 2, 3, SHADE],
  [9, 11, 2, 3, SHADE],
];

const STRIDES: readonly (readonly Part[])[] = [
  [
    [3, 11, 2, 1, SHADE],
    [2, 12, 2, 2, SHADE],
    [9, 11, 2, 1, SHADE],
    [10, 12, 3, 1, SHADE],
  ],
  [
    // From higher up, since the body bounces on this step.
    [4, 10, 2, 3, SHADE],
    [8, 10, 2, 3, SHADE],
    [6, 12, 2, 2, SHADE],
  ],
];

type Run = {
  x: number;
  heading: 1 | -1;
  /** Ticks left to stand still. */
  rest: number;
  tick: number;
};

const START: Run = { x: 0, heading: 1, rest: REST, tick: 0 };

const next = (run: Run, room: number): Run => {
  const tick = run.tick + 1;

  if (run.rest > 0) {
    // It turns halfway through its rest.
    const isTurning = run.rest === REST / 2;
    const isAtEnd = run.heading === 1 ? run.x >= room : run.x <= 0;
    const heading = isTurning && isAtEnd ? (run.heading === 1 ? -1 : 1) : run.heading;

    return { ...run, heading, rest: run.rest - 1, tick };
  }
  const x = Math.min(room, Math.max(0, run.x + run.heading * STEP));
  const isAtEnd = run.heading === 1 ? x >= room : x <= 0;

  return { ...run, x, rest: isAtEnd ? REST : 0, tick };
};

const Robot: ClientModule<null, Run> = (
  _,
  surface: ClientSurface<Run>,
) => {
  const { Box } = surface.elements;

  if (surface.state === undefined) {
    surface.setState(START);
    surface.every(TICK, () => {
      if (surface.isWindowFocused && !surface.isMotionReduced) {
        const room = Math.max(0, surface.columns - WIDTH);
        surface.setState(next(surface.state ?? START, room));
      }
    });
  }
  const { x, heading, rest, tick } = surface.state ?? START;
  const isRunning = rest === 0 && !surface.isMotionReduced;
  const stride = Math.floor(tick / 5) % 2;
  const legs = (isRunning && STRIDES[stride]) || STANDING;
  const lift = isRunning && stride === 1 ? 0 : 1;

  const draw = ([left, top, width, height, color]: Part, down: number) => (
    <Box
      position="absolute"
      left={(heading === 1 ? left : 14 - left - width) * ACROSS}
      top={(top + down) * DOWN}
      width={width * ACROSS}
      height={height * DOWN}
      backgroundColor={color}
    />
  );

  return (
    <Box width="100%" height={HEIGHT}>
      <Box position="absolute" left={x} top={0} width={WIDTH} height={HEIGHT}>
        {legs.map((part) => draw(part, 2))}
        {BODY.map((part) => draw(part, 1 + lift))}
      </Box>
    </Box>
  );
};

export default Robot;
