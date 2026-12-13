export function createWorkbookHelp(contentURL) {
  const dialog = document.querySelector('#workbook-help');
  const close = dialog.querySelector('#workbook-help-close');
  const title = dialog.querySelector('#workbook-help-title');
  const summary = dialog.querySelector('#workbook-help-summary');
  const frame = dialog.querySelector('#workbook-help-frame');
  let active = null;

  function helpURL(item) {
    if (item.help) return new URL(contentURL(item.help));
    const workbook = new URL(contentURL(item.href));
    if (!workbook.pathname.endsWith('/') && !/\.[a-z0-9]+$/i.test(workbook.pathname)) workbook.pathname += '/';
    return new URL('help.html', workbook);
  }

  async function open(item, workbook, opener) {
    active?.controller.abort();
    const request = {controller: new AbortController(), workbook, opener};
    active = request;
    const url = helpURL(item);
    title.textContent = item.title;
    summary.querySelector('p').textContent = [item.description].flat().filter(Boolean).join(' ') || '教材を開いて内容をご確認いただけます。';
    summary.hidden = false;
    frame.hidden = true;
    frame.removeAttribute('src');
    frame.title = `${item.title}の使い方`;
    if (!dialog.open) dialog.showModal();
    if (url.origin !== location.origin) return;
    try {
      const response = await fetch(url, {signal: request.controller.signal});
      if (!response.ok || !response.headers.get('content-type')?.includes('text/html') ||
          new URL(response.url).origin !== location.origin || active !== request || !dialog.open) return;
      if (url.pathname.endsWith('/howto.html')) url.searchParams.set('embedded', '1');
      frame.src = url.href;
    } catch {
      // The short description is already visible if the guide is missing or offline.
    }
  }

  close.onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    const opener = active?.opener;
    active?.controller.abort();
    active = null;
    frame.hidden = true;
    frame.removeAttribute('src');
    opener?.focus({preventScroll: true});
  });
  frame.addEventListener('load', () => {
    const guide = frame.contentDocument;
    if (!active || !dialog.open || !guide || guide.URL === 'about:blank') return;
    frame.hidden = false;
    summary.hidden = true;
    guide.addEventListener('keydown', event => {
      if (event.key === 'Escape') dialog.close();
    });
  });
  window.addEventListener('message', event => {
    if (!active || !dialog.open || event.origin !== location.origin || event.source !== frame.contentWindow) return;
    const action = /^(?:layer-howto|junban-howto|organize-howto|guide)-(close|start|tab-boundary)$/.exec(event.data?.type)?.[1];
    if (action === 'tab-boundary') close.focus();
    if (action === 'close') dialog.close();
    if (action === 'start') {
      const {workbook} = active;
      dialog.close();
      workbook.click();
    }
  });
  return (item, workbook) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'workbook-help-button';
    button.setAttribute('aria-label', `${item.title}の使い方`);
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', dialog.id);
    const icon = document.createElement('span');icon.textContent = '?';icon.setAttribute('aria-hidden','true');
    button.append(icon);
    button.onclick = () => { void open(item, workbook, button); };
    return button;
  };
}
