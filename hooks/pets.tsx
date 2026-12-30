import type { ClientModule, ClientSurface } from 'claude-code';

// Two dogs and two cats over the theme bar. They stroll, rest and now and then
// hop, each as it likes, and every so often they pass a ball around. A spot beside the message box holds no pictures, only boxes. A small
// box with round corners is a circle or a pill, so the pets are made of those.
//
// They are drawn in points, on the app's grid of characters: a cell is about 8
// points wide and 16 tall.
const ACROSS = 1 / 8;
const DOWN = 1 / 16;
const WIDTH = 44;
const TALL = 36;
/** In rows: a pet, and room over it for its highest hop. */
const HEIGHT = 4;
const TOP = HEIGHT / DOWN - TALL;

const TICK = 33;

/** A circle or a pill. */
type Part = readonly [
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
];

type Pet = {
  coat: string;
  /** The legs on the far side, and stripes. */
  shade: string;
  paw: string;
  belly: string;
  tail: {
    color: string;
    tip: string;
    /** How thick it is, how many circles long, and how much each one turns. */
    size: number;
    count: number;
    bend: number;
    /** Which way it starts, in radians: 0 is back, and more is up. */
    from: number;
    /** How far it swings. */
    swing: number;
  };
  /** Behind the head, facing right. */
  ears: readonly Part[];
  /** On the head, under the eyes. */
  face: readonly Part[];
  eye: string;
  /** Over the eyes. */
  over: readonly Part[];
};

const INK = '#2b2024';
const PINK = '#f59a9c';
const MILK = '#fff8ee';

/** A pointed ear with a soft tip. Only `x` differs between the two. */
const pointed = (x: number, coat: string): readonly Part[] => [
  [x, 0, 9, 10, coat],
  [x + 1, -2, 7, 10, coat],
  [x + 2, -3.6, 5, 9, coat],
  [x + 2.9, -4.8, 3.2, 7, coat],
  [x + 2.7, 0.2, 3.6, 7, PINK],
];

const cheeks: readonly Part[] = [
  [20.4, 13.6, 4.2, 2.6, PINK],
  [36.4, 13.6, 4.2, 2.6, PINK],
];

const catOf = (coat: string, shade: string, eye: string): Pet => ({
  coat,
  shade,
  paw: MILK,
  belly: MILK,
  tail: { color: coat, tip: shade, size: 4.6, count: 9, bend: -0.16, from: 1.7, swing: 0.13 },
  ears: [...pointed(18, coat), ...pointed(33, coat)],
  face: [
    [29.4, 1.6, 2, 5.4, shade],
    [25.6, 2.2, 2, 4.2, shade],
    [33.2, 2.2, 2, 4.2, shade],
    [24.4, 12, 12.4, 8.4, MILK],
    ...cheeks,
  ],
  eye,
  over: [[29.2, 12.6, 2.8, 2.2, '#ee7f89']],
});

const PETS: readonly Pet[] = [
  {
    coat: '#ec9a4c',
    shade: '#c97632',
    paw: MILK,
    belly: MILK,
    tail: { color: '#f3ac68', tip: MILK, size: 6.4, count: 7, bend: -0.62, from: 2.3, swing: 0.1 },
    ears: [...pointed(18, '#ec9a4c'), ...pointed(33, '#ec9a4c')],
    face: [
      [20.6, 11, 9, 8.6, MILK],
      [31.4, 11, 9, 8.6, MILK],
      [24.6, 10.6, 12, 10, MILK],
      [24.4, 4.8, 3, 2, MILK],
      [33.6, 4.8, 3, 2, MILK],
      ...cheeks,
    ],
    eye: INK,
    over: [
      [28.6, 11.6, 4, 2.9, INK],
      [29.6, 15.6, 2, 2, '#c98a7a'],
    ],
  },
  catOf('#f4b05c', '#d5852f', INK),
  {
    coat: '#fdf1de',
    shade: '#dcc5a5',
    paw: '#fffaf2',
    belly: '#fffaf2',
    tail: { color: '#f3e2c8', tip: '#9a6240', size: 4.8, count: 6, bend: -0.12, from: 0.9, swing: 0.2 },
    ears: [],
    face: [
      [31, 4, 9.4, 10.4, '#b57a50'],
      [24.6, 11.4, 12, 9, '#fffaf2'],
      ...cheeks,
      [15.4, 3.4, 7, 15, '#9a6240'],
      [38.6, 3.4, 7, 15, '#9a6240'],
    ],
    eye: INK,
    over: [
      [29, 16, 3.4, 5.4, '#f0717a'],
      [28.2, 12, 4.8, 3.6, INK],
    ],
  },
  catOf('#807b98', '#5d5872', '#f3df72'),
];

// Points a tick. A pet eases into its speed, and its legs keep step with it.
const STROLL = 0.75;
const TROT = 1.9;

const HOP = 16;
/** Ticks a pet stays low after a hop. */
const LAND = 6;
const KICK = 12;
/** When in a kick the foot meets the ball. */
const TOUCH = 5;

const BALL = 13;
const GRAVITY = 0.28;
const ROLL = 0.985;

type Pose = 'rest' | 'walk' | 'hop' | 'chase' | 'kick';

type Move = {
  x: number;
  heading: 1 | -1;
  pose: Pose;
  /** Ticks since the pose began. */
  age: number;
  /** How long a rest is, where a walk ends, how far a hop goes. */
  goal: number;
  /** How high it hops. */
  high: number;
  /** Hops left. */
  left: number;
  speed: number;
  /** Where its legs are in their step, in radians. */
  stride: number;
};

type Ball = {
  /** Its middle, and how high it is off the ground. */
  x: number;
  y: number;
  goesX: number;
  goesY: number;
  turned: number;
};

type Play = {
  tick: number;
  seed: number;
  moves: readonly Move[];
  ball: Ball;
  /** Who goes for the ball, or who had it last while nobody does. */
  player: number;
  /** Ticks until somebody goes for it, and passes left in this game. */
  wait: number;
  passes: number;
};

const clamp = (value: number, low: number, high: number) =>
  Math.min(Math.max(low, high), Math.max(low, value));

const START: Omit<Move, 'x' | 'heading' | 'goal'> = {
  pose: 'rest',
  age: 0,
  high: 0,
  left: 0,
  speed: 0,
  stride: 0,
};

/** They start spread out, around the ball. `room` is how far a pet can go. */
const begin = (room: number, count: number): Play => ({
  tick: 0,
  seed: 4001,
  moves: Array.from({ length: count }, (_, i) => ({
    ...START,
    x: (room * (i + 0.5)) / count,
    heading: i % 2 === 0 ? 1 : -1,
    goal: 15 + i * 25,
  })),
  ball: { x: (room + WIDTH) / 2, y: 0, goesX: 0, goesY: 0, turned: 0 },
  player: 0,
  wait: 130,
  passes: 5,
});

const roll = (ball: Ball, width: number): Ball => {
  const edge = BALL / 2;
  let { goesX, goesY } = ball;
  let x = ball.x + goesX;
  let y = ball.y + goesY;

  if (x < edge || x > width - edge) {
    x = clamp(x, edge, width - edge);
    goesX *= -0.7;
  }

  if (y <= 0) {
    y = 0;
    goesY = goesY < -0.9 ? goesY * -0.58 : 0;
    goesX = Math.abs(goesX) < 0.06 ? 0 : goesX * ROLL;
  } else {
    goesY -= GRAVITY;
  }

  return { x, y, goesX, goesY, turned: ball.turned + (x - ball.x) / edge };
};

/** Where a pet stands to kick the ball that way: right behind it. */
const behind = (ball: Ball, way: 1 | -1) =>
  way === 1 ? ball.x - BALL / 2 - 38 : ball.x + BALL / 2 + 38 - WIDTH;

/** Everything one tick later. */
const next = (play: Play, room: number): Play => {
  let { seed, player, wait, passes } = play;

  const pick = (from: number, to: number) => {
    seed = (seed * 16807) % 2147483647;

    return from + (seed / 2147483647) * (to - from);
  };
  let ball = roll(play.ball, room + WIDTH);
  const count = play.moves.length;
  wait = Math.max(0, wait - 1);
  const isPlaying = play.moves.some(({ pose }) => pose === 'chase' || pose === 'kick');

  if (wait === 0 && !isPlaying) {
    // Whoever is nearest to where the ball will stop, but not the last one again.
    const stop = clamp(ball.x + ball.goesX / (1 - ROLL), 0, room + WIDTH) - WIDTH / 2;
    const far = (i: number) =>
      Math.abs((play.moves[i]?.x ?? 0) - stop) +
      (i === player && count > 1 ? 1e6 : 0) +
      (play.moves[i]?.pose === 'hop' ? 1e5 : 0);
    player = play.moves.reduce((best, _, i) => (far(i) < far(best) ? i : best), 0);
  }
  const isCalled = wait === 0 && !isPlaying;

  /** Somewhere else, away from the others. */
  const spot = (self: number) => {
    const others = play.moves.filter((_, i) => i !== self);
    const space = (x: number) => Math.min(...others.map((one) => Math.abs(one.x - x)), 90);

    return [0, 1, 2]
      .map(() => pick(0, room))
      .reduce((best, x) => (space(x) > space(best) ? x : best));
  };

  const moves = play.moves.map((was, i): Move => {
    const move: Move = { ...was, age: was.age + 1 };
    const become = (pose: Pose, goal = 0): Move => ({ ...move, pose, goal, age: 0 });
    /** One step toward a place, or standing there. */
    const go = (to: number, pace: number): Move => {
      const away = to - move.x;
      const isThere = Math.abs(away) < 1;
      // Slower as it gets there.
      const want = isThere ? 0 : Math.min(pace, 0.3 + Math.abs(away) * 0.09);
      const speed = move.speed + (want - move.speed) * 0.16;
      const by = Math.sign(away) * Math.min(Math.abs(away), speed);

      return {
        ...move,
        x: clamp(move.x + by, 0, room),
        heading: isThere ? move.heading : away > 0 ? 1 : -1,
        speed,
        stride: move.stride + speed * (speed > 1.1 ? 0.35 : 0.5),
      };
    };
    const slow = { ...move, speed: move.speed * 0.75 };

    if (isCalled && i === player && move.pose !== 'hop') {
      return become('chase');
    }

    switch (move.pose) {
      case 'rest': {
        // Of two that stand in the same place, one makes room.
        const isCrowded = play.moves.some(
          (one, at) => at < i && Math.abs(one.x - move.x) < 34 && one.pose !== 'walk',
        );

        if (isCrowded && move.age > 6) {
          return become('walk', spot(i));
        }

        if (move.age < move.goal) {
          // It watches the ball while the others play.
          const isMoving = Math.abs(ball.goesX) > 0.5 && move.age > 8;
          const toBall = ball.x > move.x + WIDTH / 2 ? 1 : -1;

          return { ...slow, heading: isMoving ? toBall : move.heading };
        }
        const mood = pick(0, 1);

        if (mood < 0.68) {
          return become('walk', spot(i));
        }

        if (mood < 0.8) {
          return { ...become('hop', 26), high: pick(9, 18), left: Math.floor(pick(1, 3.99)) };
        }

        return become('rest', pick(40, 130));
      }

      case 'walk': {
        const walked = go(move.goal, STROLL);

        return Math.abs(move.goal - move.x) < 1
          ? { ...slow, pose: 'rest', goal: pick(50, 190), age: 0 }
          : walked;
      }

      case 'hop': {
        const ahead = move.x + move.heading * move.goal;
        const isPast = move.age === 1 && (ahead < 0 || ahead > room);
        const heading = isPast ? (move.heading === 1 ? -1 : 1) : move.heading;
        const by = move.age <= HOP ? (heading * move.goal) / HOP : 0;
        const hopped = { ...slow, heading, x: clamp(move.x + by, 0, room) };

        if (move.age < HOP + LAND) {
          return hopped;
        }

        return move.left > 1
          ? { ...hopped, age: 0, left: move.left - 1 }
          : { ...hopped, pose: 'rest', goal: pick(30, 110), age: 0 };
      }

      case 'chase': {
        // It kicks toward the side with more friends, if there is room behind the ball.
        const side = play.moves.reduce(
          (sum, one, at) => sum + (at === i ? 0 : Math.sign(one.x + WIDTH / 2 - ball.x)),
          0,
        );
        const liked = move.goal !== 0 ? Math.sign(move.goal) : side || move.heading;
        const wish = liked > 0 ? 1 : -1;
        const from = behind(ball, wish);
        const way = from < 0 || from > room ? (wish === 1 ? -1 : 1) : wish;
        const to = clamp(behind(ball, way), 0, room);
        const isReady =
          Math.abs(to - move.x) < 2.5 && ball.y < 5 && Math.abs(ball.goesX) < 1.6;

        return isReady
          ? { ...slow, pose: 'kick', age: 0, heading: way }
          : { ...go(to, TROT), goal: way };
      }

      case 'kick': {
        if (move.age === TOUCH) {
          ball = {
            ...ball,
            goesX: move.heading * pick(2.4, 5),
            goesY: pick(1.4, 4),
          };
          passes -= 1;
          wait = Math.round(pick(14, 34));

          if (passes <= 0) {
            // Enough for now. They wander off, until the next game.
            passes = Math.floor(pick(4, 9.99));
            wait = Math.round(pick(200, 420));
          }
        }

        if (move.age < KICK) {
          return slow;
        }

        // Now and then it hops for joy.
        return pick(0, 1) < 0.35
          ? { ...become('hop'), high: pick(7, 12), left: 2 }
          : become('rest', pick(20, 70));
      }
    }
  });

  return { tick: play.tick + 1, seed, moves, ball, player, wait, passes };
};

const mix = (from: number, to: number, share: number) => from + (to - from) * share;

/** A chain of circles that starts at the back of the body. */
const tailOf = ({ tail }: Pet, sway: number): readonly Part[] => {
  const { color, tip, size, count, bend, from, swing } = tail;
  let x = 9.5;
  let y = 20;
  let angle = from;

  return Array.from({ length: count }, (_, i) => {
    const part: Part = [x - size / 2, y - size / 2, size, size, i < count - 2 ? color : tip];
    x -= Math.cos(angle) * size * 0.46;
    y -= Math.sin(angle) * size * 0.46;
    angle += bend + sway * swing;

    return part;
  });
};

type Gait = {
  /** 0 on the ground, and 1 stretched out in a hop. */
  air: number;
  /** Where the legs are in their step, and how far they swing. */
  stride: number;
  swing: number;
  /** How far the front foot is out for a kick, from 0 to 1. */
  kick: number;
};

const legsOf = (
  { coat, shade, paw }: Pet,
  { air, stride, swing, kick }: Gait,
): readonly Part[] => {
  const leg = (stand: number, reach: number, color: string, phase: number, out = 0) => {
    const isFront = stand > 20;
    const flat = Math.max(air, out * 0.7);
    const forth = Math.sin(stride + phase) * swing * (1 - air);
    // The foot is up while it comes forward.
    const up = Math.max(0, Math.cos(stride + phase)) * swing * 0.55 * (1 - air) + out * 3.5;
    const x = mix(stand + forth, reach, air) + out * 5;
    const y = mix(25, 25.4, flat) - (flat > 0 ? up : 0);
    const width = mix(5.8, 11, flat);
    const height = mix(11, 5.4, flat) - (flat > 0 ? 0 : up);
    const parts: readonly Part[] = [
      [x, y, width, height, color],
      [
        isFront ? x + width - mix(5.8, 4.6, flat) : x,
        y + height - mix(4, 5.2, flat),
        mix(6.4, 4.8, flat),
        mix(4, 5, flat),
        paw,
      ],
    ];

    return parts;
  };

  return [
    ...leg(12.5, 3, shade, Math.PI),
    ...leg(23.5, 27, shade, 0),
    ...leg(7, -1, coat, 0),
    ...leg(28.5, 31, coat, Math.PI, kick),
  ];
};

/** A football, with spots that turn as it rolls. */
const ballOf = ({ x, y, turned }: Ball): readonly Part[] => {
  const left = x - BALL / 2;
  const top = TALL - BALL - y;
  const spot = (away: number, angle: number, size: number): Part => [
    x + Math.cos(angle) * away - size / 2,
    top + BALL / 2 + Math.sin(angle) * away - size / 2,
    size,
    size,
    '#3a3d52',
  ];

  return [
    [left, top, BALL, BALL, '#f7f8fc'],
    spot(0.6, turned, 4.2),
    ...Array.from({ length: 5 }, (_, i) => spot(4.7, turned + (i * Math.PI) / 2.5, 2.7)),
  ];
};

/** `low` is how far it sinks as it lands, and `shut` how far the eyes are. */
const bodyOf = (pet: Pet, low: number, shut: number, breath: number): readonly Part[] => {
  const nod = low * 1.7 + breath;
  const down = (parts: readonly Part[]) =>
    parts.map(([x, y, width, height, color]): Part => [x, y + nod, width, height, color]);
  const open = mix(5, 1.2, shut);
  const eye = (x: number): readonly Part[] => [
    [x, 7.4 + (5 - open) / 2, 3.8, open, pet.eye],
    ...(pet.eye === INK || shut > 0 ? [] : [[x + 1, 7.8, 1.9, 4.2, INK] as const]),
    ...(shut > 0 ? [] : [[x + 1.9, 8, 1.4, 1.4, '#ffffff'] as const]),
  ];

  return [
    [6, 17 + low, 27, 13.6, pet.coat],
    [19, 19 + low, 13.6, 11.6, pet.belly],
    ...down(pet.ears),
    ...down([[18, 0.6, 25, 20.4, pet.coat]]),
    ...down(pet.face),
    ...down([...eye(24), ...eye(33.4)]),
    ...down(pet.over),
  ];
};

const Pets: ClientModule<null, Play> = (_, surface: ClientSurface<Play>) => {
  const { Box } = surface.elements;
  const isMoving = !surface.isMotionReduced;
  const roomOf = () => Math.max(0, surface.columns / ACROSS - WIDTH);
  // Fewer where there is little room.
  const countOf = () => clamp(Math.floor(surface.columns / 12), 1, PETS.length);

  if (surface.state === undefined) {
    surface.setState(begin(roomOf(), countOf()));
    surface.every(TICK, () => {
      if (!surface.isWindowFocused || surface.isMotionReduced) {
        return;
      }
      const was = surface.state;
      const isSame = was !== undefined && was.moves.length === countOf();
      surface.setState(next(isSame ? was : begin(roomOf(), countOf()), roomOf()));
    });
  }
  const { tick, moves, ball } = surface.state ?? begin(roomOf(), countOf());

  /** `flip` is the width to turn it around in, if it faces left. */
  const draw = ([left, top, width, height, color]: Part, flip = 0) => (
    <Box
      position="absolute"
      left={(flip > 0 ? flip - left - width : left) * ACROSS}
      top={(TOP + top) * DOWN}
      width={width * ACROSS}
      height={height * DOWN}
      // The corners are round for the border's sake. It takes no room.
      borderStyle="round"
      borderColor={color}
      padding={0}
      backgroundColor={color}
    />
  );

  return (
    <Box width="100%" height={HEIGHT}>
      {moves.map((move, i) => {
        const one = PETS[i];

        if (one === undefined) {
          return null;
        }
        const isHopping = isMoving && move.pose === 'hop';
        const share = Math.min(1, move.age / HOP);
        const arc = isHopping ? 4 * share * (1 - share) : 0;
        const landed = isHopping ? Math.max(0, move.age - HOP) / LAND : 0;
        const wink = (tick + i * 31) % 110;
        const shut = isMoving && wink < 6 ? 1 - Math.abs(wink - 3) / 3 : 0;
        const swing = Math.min(1, move.speed / 0.6) * (move.speed > 1.1 ? 4.6 : 3.2);
        // Two small bobs to a step, or its breath while it stands.
        const bob =
          move.speed > 0.15
            ? 0.18 * swing * Math.sin(move.stride * 2)
            : isMoving && !isHopping
              ? 0.45 * Math.sin(tick * 0.11 + i)
              : 0;
        const sway = isMoving
          ? Math.sin(tick * (move.pose === 'rest' && i % 2 === 0 ? 0.32 : 0.14) + i * 2)
          : 0;
        const low = 3 * Math.sin(Math.PI * landed);
        const kick = move.pose === 'kick' ? Math.sin((Math.PI * move.age) / KICK) : 0;
        const gait = {
          // Out quickly, and in again just before the ground.
          air: Math.min(1, arc * 2.2),
          stride: move.stride,
          swing,
          kick,
        };
        const parts = [
          ...tailOf(one, sway).map(([x, y, ...rest]): Part => [x, y + low, ...rest]),
          ...legsOf(one, gait),
          ...bodyOf(one, low, shut, bob),
        ];

        return (
          <Box
            position="absolute"
            left={move.x * ACROSS}
            top={0}
            width={WIDTH * ACROSS}
            height={HEIGHT}
          >
            {parts.map(([x, y, ...rest]) =>
              draw([x, y - arc * move.high, ...rest], move.heading === 1 ? 0 : WIDTH),
            )}
          </Box>
        );
      })}
      {ballOf(ball).map((part) => draw(part))}
    </Box>
  );
};

export default Pets;
