const radiansPerPixel = .012;
const coastTime = 135;
const arrowTurns = {
  ArrowLeft: [-.18, 0],
  ArrowRight: [.18, 0],
  ArrowUp: [0, -.18],
  ArrowDown: [0, .18],
};

export function bindModelOrbit(canvas, reducedMotion, redraw) {
  let displayed;
  let angles;
  let drag;
  let coast;

  function angleAt(now) {
    if (!coast) return angles;
    const elapsed = Math.min(coastTime * 5, Math.max(0, now - coast.start));
    const travel = coastTime * (1 - Math.exp(-elapsed / coastTime));
    return { yaw: angles.yaw + coast.yaw * travel, pitch: angles.pitch + coast.pitch * travel };
  }

  function stopCoasting() {
    angles = angleAt(performance.now()) ?? displayed;
    coast = null;
  }

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag || !displayed) return;
    stopCoasting();
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, yaw: 0, pitch: 0 };
    canvas.setPointerCapture(event.pointerId);
    canvas.focus({ preventScroll: true });
    event.preventDefault();
    redraw();
  });

  canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const yaw = (event.clientX - drag.x) * radiansPerPixel;
    const pitch = (event.clientY - drag.y) * radiansPerPixel;
    if (!yaw && !pitch) return;
    const elapsed = Math.max(12, event.timeStamp - drag.time);
    angles = { yaw: angles.yaw + yaw, pitch: angles.pitch + pitch };
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.time = event.timeStamp;
    drag.yaw = Math.max(-.024, Math.min(.024, yaw / elapsed));
    drag.pitch = Math.max(-.024, Math.min(.024, pitch / elapsed));
    redraw();
  });

  function endDrag(event) {
    if (drag?.id !== event.pointerId) return;
    if (event.type === 'pointerup' && !reducedMotion.matches && event.timeStamp - drag.time < 85 && (drag.yaw || drag.pitch)) {
      coast = { yaw: drag.yaw, pitch: drag.pitch, start: performance.now() };
    }
    drag = null;
    redraw();
  }

  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', endDrag);
  canvas.addEventListener('keydown', event => {
    const turn = arrowTurns[event.key];
    if (!turn || !displayed) return;
    event.preventDefault();
    stopCoasting();
    angles = { yaw: angles.yaw + turn[0], pitch: angles.pitch + turn[1] };
    redraw();
  });
  reducedMotion.addEventListener('change', () => {
    if (coast && reducedMotion.matches) stopCoasting();
    redraw();
  });

  return {
    view(now, automatic) {
      displayed = angleAt(now) ?? automatic;
      if (coast && now - coast.start >= coastTime * 5) {
        angles = displayed;
        coast = null;
      }
      return { ...displayed, moving: Boolean(coast || !angles) };
    },
    reset() {
      const pointer = drag?.id;
      drag = null;
      if (pointer !== undefined && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
      displayed = undefined;
      angles = null;
      coast = null;
    },
  };
}
