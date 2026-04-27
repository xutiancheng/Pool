const assert = require("assert");
const core = require("./game-core.js");

function approx(actual, expected, epsilon = 0.01) {
  assert.ok(Math.abs(actual - expected) <= epsilon, `expected ${actual} ~= ${expected}`);
}

function testCollisionTransfersVelocity() {
  const a = core.createBall({ id: 0, x: 100, y: 100, vx: 6, vy: 0 });
  const b = core.createBall({ id: 1, x: 121, y: 100, vx: 0, vy: 0 });
  core.resolveBallCollision(a, b);
  assert.ok(a.vx < 1.2, `cue ball should slow after head-on collision, got ${a.vx}`);
  assert.ok(b.vx > 4.5, `object ball should receive velocity, got ${b.vx}`);
}

function testPocketDetection() {
  const table = core.createTable();
  const ball = core.createBall({ id: 3, x: table.pockets[0].x + 2, y: table.pockets[0].y + 1 });
  assert.equal(core.detectPocket(ball, table)?.index, 0);
}

function testAiChoosesLegalShot() {
  const table = core.createTable();
  const balls = [
    core.createBall({ id: 0, x: 230, y: 280 }),
    core.createBall({ id: 2, x: 500, y: 280 }),
    core.createBall({ id: 9, x: 620, y: 360 }),
  ];
  const shot = core.chooseAiShot({ balls, table, targetGroup: "solids" });
  assert.ok(shot.power >= 0.25 && shot.power <= 1, `power out of range: ${shot.power}`);
  assert.ok(Number.isFinite(shot.angle), "angle should be finite");
  assert.equal(shot.targetBall.id, 2);
}

function testRackHasSixteenBalls() {
  const balls = core.createRack(core.createTable());
  assert.equal(balls.length, 16);
  assert.equal(balls.filter((ball) => ball.id === 0).length, 1);
  approx(balls[0].x, 260);
}

testCollisionTransfersVelocity();
testPocketDetection();
testAiChoosesLegalShot();
testRackHasSixteenBalls();

console.log("All pool core tests passed");
