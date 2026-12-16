export const LEFT_EDGE = -6;

export function createMovement(count, canvas, board, onPick) {
  let position = 0;
  let goal = 0;
  let drag = null;
  let suppressClick = false;
  let lastInput = -Infinity;
  const max = (count - 1) * 12;
  const clamp = value => Math.max(LEFT_EDGE, Math.min(max, value));
  const blocked = () => document.body.classList.contains('is-entering') || !!document.querySelector('dialog[open],#town-arrival:not(.is-running)');

  function setGoal(value) {
    goal = clamp(value);
    lastInput = performance.now();
  }

  function goTo(index) { setGoal(index * 12); }

  function down(event) {
    if (event.button !== 0 || blocked()) return;
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY, start: goal, moved: false};
    suppressClick = false;
    if (event.currentTarget === canvas) {
      try { canvas.setPointerCapture(event.pointerId); } catch { /* Synthetic input has no active pointer. */ }
    }
  }

  function move(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy)) drag.moved = true;
    if (drag.moved) {
      event.preventDefault();
      setGoal(drag.start - dx * 12 / Math.max(220, innerWidth * .65));
    }
  }

  function finish(event) {
    if (!drag || drag.id !== event.pointerId) return;
    suppressClick = drag.moved || event.type === 'pointercancel' ||
      Math.hypot(event.clientX - drag.x,event.clientY - drag.y) > 7;
    drag = null;
  }

  canvas.addEventListener('pointerdown', down);
  board.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move, {passive: false});
  window.addEventListener('pointerup', finish);
  window.addEventListener('pointercancel', finish);
  board.addEventListener('click', event => {
    if (!suppressClick) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    suppressClick = false;
  }, true);
  canvas.addEventListener('click', event => {
    if (suppressClick) { suppressClick = false; return; }
    onPick(event);
  });

  window.addEventListener('wheel', event => {
    if (blocked() || event.ctrlKey) return;
    if (event.target instanceof Element && event.target.closest('[data-no-pan]')) return;
    const panel = event.target instanceof Element ? event.target.closest('.ribbon-panel') : null;
    if (panel && panel.scrollHeight > panel.clientHeight + 1 &&
        Math.abs(event.deltaY) > Math.abs(event.deltaX)) return;
    event.preventDefault();
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerWidth : 1;
    setGoal(goal + delta * scale * 12 / Math.max(220, innerWidth * .65));
  }, {passive: false});
  window.addEventListener('keydown', event => {
    if (blocked() || event.target.matches('input,textarea,select,[contenteditable="true"]')) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    if (event.key === 'ArrowRight' && goal < 0) goTo(0);
    else goTo(Math.round(goal / 12) + (event.key === 'ArrowRight' ? 1 : -1));
  });

  return {
    goTo,
    jumpTo(index) { position=goal=clamp(index*12); },
    get position() { return position; },
    get goal() { return goal; },
    update(dt, now) {
      const difference = goal - position;
      position += difference * (1 - Math.exp(-dt * 9));
      if (Math.abs(goal - position) < .005) position = goal;
      return Math.abs(goal - position) > .005 || !!drag?.moved || now - lastInput < 140;
    }
  };
}
