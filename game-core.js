(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  root.PoolCore = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  const BALL_RADIUS = 11;
  const MAX_SHOT_SPEED = 18;
  const MIN_SPEED = 0.035;
  const FRICTION = 0.985;
  const CUSHION_RESTITUTION = 0.86;

  function createTable() {
    const width = 1000;
    const height = 560;
    const rail = 44;
    const pocketRadius = 28;
    return {
      width,
      height,
      rail,
      pocketRadius,
      left: rail,
      right: width - rail,
      top: rail,
      bottom: height - rail,
      pockets: [
        { x: rail, y: rail },
        { x: width / 2, y: rail - 3 },
        { x: width - rail, y: rail },
        { x: rail, y: height - rail },
        { x: width / 2, y: height - rail + 3 },
        { x: width - rail, y: height - rail },
      ],
    };
  }

  function groupForId(id) {
    if (id === 0) return "cue";
    if (id === 8) return "eight";
    return id < 8 ? "solids" : "stripes";
  }

  function createBall(options) {
    return {
      id: options.id,
      x: options.x,
      y: options.y,
      vx: options.vx || 0,
      vy: options.vy || 0,
      pocketed: Boolean(options.pocketed),
      group: groupForId(options.id),
    };
  }

  function createRack(table) {
    const balls = [createBall({ id: 0, x: 260, y: table.height / 2 })];
    const ids = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15];
    const startX = 690;
    const startY = table.height / 2;
    const gap = BALL_RADIUS * 2 + 0.9;
    let index = 0;

    for (let col = 0; col < 5; col += 1) {
      for (let row = 0; row <= col; row += 1) {
        balls.push(
          createBall({
            id: ids[index],
            x: startX + col * gap * 0.88,
            y: startY + (row - col / 2) * gap,
          })
        );
        index += 1;
      }
    }

    return balls;
  }

  function distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function speed(ball) {
    return Math.hypot(ball.vx, ball.vy);
  }

  function detectPocket(ball, table) {
    if (ball.pocketed) return null;
    for (let index = 0; index < table.pockets.length; index += 1) {
      const pocket = table.pockets[index];
      if (Math.hypot(ball.x - pocket.x, ball.y - pocket.y) < table.pocketRadius) {
        return { ...pocket, index };
      }
    }
    return null;
  }

  function isNearPocketMouth(ball, table) {
    return table.pockets.some((pocket) => Math.hypot(ball.x - pocket.x, ball.y - pocket.y) < table.pocketRadius + BALL_RADIUS);
  }

  function resolveBallCollision(a, b) {
    if (a.pocketed || b.pocketed) return false;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 0.001;
    const minDist = BALL_RADIUS * 2;
    if (dist >= minDist) return false;

    const nx = dx / dist;
    const ny = dy / dist;
    const overlap = minDist - dist;
    a.x -= nx * overlap * 0.5;
    a.y -= ny * overlap * 0.5;
    b.x += nx * overlap * 0.5;
    b.y += ny * overlap * 0.5;

    const impulse = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (impulse <= 0) return true;
    a.vx -= impulse * nx;
    a.vy -= impulse * ny;
    b.vx += impulse * nx;
    b.vy += impulse * ny;
    return true;
  }

  function applyCushions(ball, table) {
    if (ball.pocketed || isNearPocketMouth(ball, table)) return;
    if (ball.x - BALL_RADIUS < table.left) {
      ball.x = table.left + BALL_RADIUS;
      ball.vx = Math.abs(ball.vx) * CUSHION_RESTITUTION;
    }
    if (ball.x + BALL_RADIUS > table.right) {
      ball.x = table.right - BALL_RADIUS;
      ball.vx = -Math.abs(ball.vx) * CUSHION_RESTITUTION;
    }
    if (ball.y - BALL_RADIUS < table.top) {
      ball.y = table.top + BALL_RADIUS;
      ball.vy = Math.abs(ball.vy) * CUSHION_RESTITUTION;
    }
    if (ball.y + BALL_RADIUS > table.bottom) {
      ball.y = table.bottom - BALL_RADIUS;
      ball.vy = -Math.abs(ball.vy) * CUSHION_RESTITUTION;
    }
  }

  function stepPhysics(balls, table) {
    const events = { pocketed: [], collisions: 0, railHits: 0 };

    for (const ball of balls) {
      if (ball.pocketed) continue;
      ball.x += ball.vx;
      ball.y += ball.vy;

      const beforeVx = ball.vx;
      const beforeVy = ball.vy;
      applyCushions(ball, table);
      if (beforeVx !== ball.vx || beforeVy !== ball.vy) events.railHits += 1;
    }

    for (let i = 0; i < balls.length; i += 1) {
      for (let j = i + 1; j < balls.length; j += 1) {
        if (resolveBallCollision(balls[i], balls[j])) events.collisions += 1;
      }
    }

    for (const ball of balls) {
      if (ball.pocketed) continue;
      const pocket = detectPocket(ball, table);
      if (pocket) {
        ball.pocketed = true;
        ball.vx = 0;
        ball.vy = 0;
        ball.x = pocket.x;
        ball.y = pocket.y;
        events.pocketed.push(ball);
      } else {
        ball.vx *= FRICTION;
        ball.vy *= FRICTION;
        if (speed(ball) < MIN_SPEED) {
          ball.vx = 0;
          ball.vy = 0;
        }
      }
    }

    return events;
  }

  function allStopped(balls) {
    return balls.every((ball) => ball.pocketed || speed(ball) === 0);
  }

  function applyShot(cueBall, angle, power) {
    const clamped = Math.max(0, Math.min(1, power));
    cueBall.vx = Math.cos(angle) * MAX_SHOT_SPEED * clamped;
    cueBall.vy = Math.sin(angle) * MAX_SHOT_SPEED * clamped;
  }

  function activeTargets(balls, targetGroup) {
    const living = balls.filter((ball) => !ball.pocketed);
    if (targetGroup === "solids" || targetGroup === "stripes") {
      return living.filter((ball) => ball.group === targetGroup);
    }
    return living.filter((ball) => ball.id !== 0 && ball.id !== 8);
  }

  function clampPointToTable(point, table) {
    return {
      x: Math.max(table.left + BALL_RADIUS, Math.min(table.right - BALL_RADIUS, point.x)),
      y: Math.max(table.top + BALL_RADIUS, Math.min(table.bottom - BALL_RADIUS, point.y)),
    };
  }

  function chooseAiShot({ balls, table, targetGroup }) {
    const cue = balls.find((ball) => ball.id === 0 && !ball.pocketed);
    const targets = activeTargets(balls, targetGroup);
    let best = null;

    if (!cue || targets.length === 0) {
      const angle = -Math.PI / 8;
      return { angle, power: 0.55, targetBall: cue || balls[0], confidence: 0 };
    }

    for (const target of targets) {
      for (const pocket of table.pockets) {
        const toPocket = Math.atan2(pocket.y - target.y, pocket.x - target.x);
        const ghost = clampPointToTable(
          {
            x: target.x - Math.cos(toPocket) * BALL_RADIUS * 2.15,
            y: target.y - Math.sin(toPocket) * BALL_RADIUS * 2.15,
          },
          table
        );
        const cueAngle = Math.atan2(ghost.y - cue.y, ghost.x - cue.x);
        const alignment = Math.abs(Math.atan2(Math.sin(cueAngle - toPocket), Math.cos(cueAngle - toPocket)));
        const cueDistance = Math.hypot(ghost.x - cue.x, ghost.y - cue.y);
        const pocketDistance = Math.hypot(pocket.x - target.x, pocket.y - target.y);
        const score = alignment * 210 + cueDistance * 0.25 + pocketDistance * 0.18;

        if (!best || score < best.score) {
          best = {
            angle: cueAngle,
            power: Math.max(0.34, Math.min(0.92, (cueDistance + pocketDistance) / 900)),
            targetBall: target,
            pocket,
            score,
            confidence: Math.max(0.1, Math.min(1, 1 - alignment / Math.PI)),
          };
        }
      }
    }

    return best;
  }

  return {
    BALL_RADIUS,
    MAX_SHOT_SPEED,
    createTable,
    createBall,
    createRack,
    groupForId,
    distance,
    speed,
    detectPocket,
    resolveBallCollision,
    stepPhysics,
    allStopped,
    applyShot,
    chooseAiShot,
    activeTargets,
  };
});
