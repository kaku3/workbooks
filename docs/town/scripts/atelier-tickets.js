// Capture the stub before the drill switches from the start view to the quiz.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

document.addEventListener('click', (event) => {
  if (!event.isTrusted || reducedMotion.matches) return;
  const button = event.target.closest('button.atelier-ticket:not(:disabled)');
  const stub = button?.querySelector('.atelier-ticket-stub');
  if (!stub) return;

  const bounds = stub.getBoundingClientRect();
  const colors = getComputedStyle(stub);
  const piece = stub.cloneNode();
  piece.classList.add('atelier-ticket-tear');
  Object.assign(piece.style, {
    left: `${bounds.left}px`,
    top: `${bounds.top}px`,
    width: `${bounds.width}px`,
    height: `${bounds.height}px`,
    backgroundColor: colors.backgroundColor,
    color: colors.color,
  });
  document.body.append(piece);
  const tear = piece.animate([
    { transform: 'translate(0, 0) rotate(0)', opacity: 1, offset: 0 },
    { transform: 'translate(10px, 0) rotate(9deg)', opacity: 1, offset: .38 },
    { transform: 'translate(25px, 36px) rotate(24deg)', opacity: 0, offset: 1 },
  ], { duration: 360, easing: 'ease-out' });
  tear.finished.then(() => piece.remove(), () => piece.remove());
}, { capture: true });
