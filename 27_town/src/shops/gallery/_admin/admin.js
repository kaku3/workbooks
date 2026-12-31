const find = id => document.getElementById(id);
const token = document.querySelector('meta[name="admin-token"]').content;
const feedback = find('feedback');
const list = find('applications');
const status = find('status');
const previous = find('previous');
const next = find('next');
const dateFormat = new Intl.DateTimeFormat('ja-JP', {dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tokyo'});
const actions = {
  pending: [['approved', '承認する'], ['rejected', '却下する']],
  approved: [['published', '配信済みにする'], ['pending', '審査待ちに戻す']],
  rejected: [['pending', '審査待ちに戻す']],
  published: [['withdrawn', '掲載を終了する']],
  withdrawn: [['approved', '承認済みに戻す']],
};
let page = 0;
let busy = false;
let hasMore = false;

async function api(path, data) {
  const headers = {'X-Admin-Token': token};
  if (data !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(path, {
    method: data === undefined ? 'GET' : 'POST',
    headers,
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

function announce(text, error = false) {
  feedback.textContent = text;
  feedback.toggleAttribute('data-error', error);
}

function button(text, action) {
  const control = document.createElement('button');
  control.type = 'button';
  control.textContent = text;
  control.onclick = action;
  return control;
}

function rowCard(row) {
  const item = document.createElement('li');
  item.className = 'application';
  const preview = document.createElement('canvas');
  preview.width = preview.height = 32;
  preview.setAttribute('aria-hidden', 'true');
  const bytes = Uint8ClampedArray.from(atob(row.rgba_base64), byte => byte.charCodeAt(0));
  preview.getContext('2d').putImageData(new ImageData(bytes, 32, 32), 0, 0);
  const info = document.createElement('div');
  const title = document.createElement('h2');
  title.textContent = row.title;
  const details = document.createElement('p');
  details.className = 'details';
  details.textContent = `${row.display_name} · ${dateFormat.format(row.submitted_at)} · 受付番号 ${row.id}`;
  const note = document.createElement('label');
  note.className = 'note';
  note.textContent = '審査メモ（このPC内）';
  const editor = document.createElement('textarea');
  editor.maxLength = 1000;
  editor.value = row.note;
  note.append(editor);
  const buttons = document.createElement('div');
  buttons.className = 'actions';
  for (const [to, text] of actions[row.status]) {
    const control = button(text, () => {
      if (to === 'published' && !confirm('書き出した公開データのサイトへの配信は完了しましたか？')) return;
      if (to === 'withdrawn' && !confirm('掲載を終了し、次の書き出しからこの作品を外しますか？')) return;
      update(async () => {
        await api('/api/status', {id: row.id, from: row.status, to});
        await load();
        announce(to === 'withdrawn' ? '掲載終了にしました。公開データを書き出して反映してください。' : '状態を更新しました。');
      });
    });
    control.disabled = to === 'published' && !row.exported;
    if (to === 'approved' || to === 'published') control.classList.add('primary');
    buttons.append(control);
  }
  buttons.append(button('メモを保存', () => update(async () => {
    await api('/api/notes', {id: row.id, note: editor.value});
    announce('このPCに審査メモを保存しました。');
  })));
  if (row.can_reset_today) {
    buttons.append(button('本日の応募枠を解除', () => {
      if (!confirm(`受付番号 ${row.id} の応募者が、今日もう一度応募できるようにしますか？作品と審査状態はそのまま残ります。`)) return;
      update(async () => {
        await api('/api/reset-today', {id: row.id});
        await load();
        announce('この応募者の本日分の応募枠を解除しました。');
      });
    }));
  }
  info.append(title, details, note, buttons);
  item.append(preview, info);
  return item;
}

function syncControls() {
  // Inert keeps the existing enabled/disabled states of the individual row buttons.
  list.inert = busy;
  status.disabled = find('refresh').disabled = find('export').disabled = busy;
  previous.disabled = busy || page === 0;
  next.disabled = busy || !hasMore;
}

async function load() {
  let result = await api(`/api/applications?status=${status.value}&page=${page}`);
  if (!result.rows.length && page > 0) {
    page--;
    result = await api(`/api/applications?status=${status.value}&page=${page}`);
  }
  hasMore = result.hasMore;
  find('page').textContent = `${page + 1} ページ`;
  list.replaceChildren(...result.rows.map(rowCard));
  announce(result.rows.length ? '' : '該当する応募はありません。');
}

async function update(action) {
  if (busy) return;
  busy = true;
  syncControls();
  announce('処理中…');
  try {
    await action();
  } catch (error) {
    announce(error.message, true);
  } finally {
    busy = false;
    syncControls();
  }
}

status.onchange = () => { page = 0; update(load); };
find('refresh').onclick = () => update(load);
previous.onclick = () => { page--; update(load); };
next.onclick = () => { page++; update(load); };
find('export').onclick = () => update(async () => {
  const {count} = await api('/api/export', {});
  await load();
  announce(`${count}件を書き出しました。公開には町のビルドとサイトへの配信が必要です。`);
});
update(load);
