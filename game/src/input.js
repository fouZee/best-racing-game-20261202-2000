// input.js — keyboard, mouse and touch for APEX CIRCUIT GP. Arrows or WASD
// drive, Space is the handbrake, Shift spends nitro; the mouse runs the hub
// and results screens; touch halves steer with top and bottom for pedals.

function newInput() {
  return {
    keys: new Set(), clicks: [], touches: new Map(),
    pressed: new Set(), pointer: { x: 0, y: 0 },
  };
}

function attachInput(input, canvas, toLogical) {
  window.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) e.preventDefault();
    if (!input.keys.has(key)) input.pressed.add(key);
    input.keys.add(key);
  });
  window.addEventListener("keyup", (e) => input.keys.delete(e.key.toLowerCase()));
  window.addEventListener("blur", () => input.keys.clear());
  canvas.addEventListener("pointerdown", (e) => {
    const p = toLogical(e.clientX, e.clientY);
    input.clicks.push(p);
    input.touches.set(e.pointerId, p);
  });
  canvas.addEventListener("pointermove", (e) => {
    input.pointer = toLogical(e.clientX, e.clientY);
    if (input.touches.has(e.pointerId)) input.touches.set(e.pointerId, input.pointer);
  });
  const release = (e) => input.touches.delete(e.pointerId);
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
}

function wasPressed(input, key) {
  return input.pressed.has(key);
}

function clearFrameInput(input) {
  input.pressed.clear();
  input.clicks.length = 0;
}

// The driving input for this frame, from keys or held touches.
function driveInput(input, view) {
  const k = input.keys;
  const out = { throttle: 0, brake: 0, steer: 0, handbrake: false, nitro: false };
  if (k.has("arrowup") || k.has("w")) out.throttle = 1;
  if (k.has("arrowdown") || k.has("s")) out.brake = 1;
  if (k.has("arrowleft") || k.has("a")) out.steer -= 1;
  if (k.has("arrowright") || k.has("d")) out.steer += 1;
  if (k.has(" ")) out.handbrake = true;
  if (k.has("shift")) out.nitro = true;
  for (const p of input.touches.values()) {
    if (p.y < view.h * 0.45) out.throttle = 1;
    else if (p.y > view.h * 0.75) out.brake = 1;
    if (p.x < view.w * 0.4) out.steer -= 1;
    else if (p.x > view.w * 0.6) out.steer += 1;
  }
  out.steer = GP.clamp(out.steer, -1, 1);
  return out;
}

function hitRegion(regions, point) {
  for (const r of regions) {
    if (point.x >= r.x && point.x <= r.x + r.w && point.y >= r.y && point.y <= r.y + r.h) return r.id;
  }
  return null;
}

GP.newInput = newInput;
GP.attachInput = attachInput;
GP.wasPressed = wasPressed;
GP.clearFrameInput = clearFrameInput;
GP.driveInput = driveInput;
GP.hitRegion = hitRegion;
