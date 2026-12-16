const creditsLink = document.querySelector('#credits-open');
const creditsDialog = document.querySelector('#credits-dialog');
const creditsStatus = document.querySelector('#credits-status');
const creditsDetails = document.querySelector('#credits-details');
const creditsFallback = document.querySelector('#credits-fallback');
let creditsRequest;

async function loadCredits() {
  creditsStatus.textContent = '読み込み中…';
  creditsFallback.hidden = true;
  try {
    const response = await fetch(creditsLink.href);
    if (!response.ok) throw new Error('Credits page unavailable');
    const page = new DOMParser().parseFromString(await response.text(), 'text/html');
    const content = page.querySelector('#credits-content');
    if (!content) throw new Error('Credits content missing');
    creditsDetails.replaceChildren(...content.children);
    creditsStatus.textContent = '';
  } catch {
    creditsStatus.textContent = 'クレジットを読み込めませんでした。';
    creditsFallback.hidden = false;
  }
}

creditsLink.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  creditsDialog.showModal();
  if (!creditsDetails.childElementCount) {
    creditsRequest ??= loadCredits().finally(() => { creditsRequest = undefined; });
  }
});

creditsDialog.addEventListener('close', () => creditsLink.focus());
