export function bindPush(button, activate) {
  button.addEventListener('pointerdown', event => {
    if (event.isPrimary && event.button === 0 && !button.disabled) activate();
  });
  button.addEventListener('click', event => {
    if (event.detail === 0 && !button.disabled) activate();
  });
}
