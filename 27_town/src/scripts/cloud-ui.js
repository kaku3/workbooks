import {
  cloudEnabled, cloudRequest, completeGoogle, endCloudSession, getCloudSession,
  hasCloudGuest, importCloudSave, legacyCloudSave, mergeCloudGuest, refreshCloudSave,
  replaceExpiredCloudSession, restoreCloudGuest, startGoogle,
} from './cloud-save.js';

function element(tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}

function button(text, action) {
  const node = element('button', text);
  node.type = 'button';
  node.onclick = action;
  return node;
}

function countItems(items) {
  return Object.values(items ?? {}).reduce((sum, count) => sum + count, 0);
}

function cloudSettingsHelp() {
  const dialog = element('dialog');
  dialog.id = 'cloud-settings-help';
  dialog.setAttribute('aria-labelledby', 'cloud-settings-help-title');
  const title = element('h2', 'アカウントと同期の使い方');
  title.id = 'cloud-settings-help-title';
  const actions = element('dl');
  for (const [label, description] of [
    ['クラウドの記録を削除', '現在のプレイヤーのクラウド保存とランキング掲載を削除します。'],
    ['この端末のゲスト記録を統合', 'このブラウザでゲストとしてクラウドに保存した記録を、ログイン中の Google アカウントにまとめます。'],
    ['この端末の記録を引き継ぐ', 'クラウド保存を使う前に、このブラウザと URL に保存していた記録をコピーします。'],
  ]) actions.append(element('dt', label), element('dd', description));
  const close = button('閉じる', () => dialog.close());
  close.autofocus = true;
  dialog.append(title, element('p', '同じ Google アカウントでログインした端末は、同じクラウド保存を使います。'), actions, close);
  document.body.append(dialog);
  const open = button('?', () => dialog.showModal());
  open.className = 'cloud-help-open';
  open.setAttribute('aria-label', 'アカウントと同期のヘルプ');
  open.setAttribute('aria-haspopup', 'dialog');
  open.setAttribute('aria-controls', dialog.id);
  return open;
}

export function setupCloudSettings() {
  if (!cloudEnabled) return;
  const panel = element('fieldset');
  panel.className = 'cloud-settings';
  const status = element('p');
  status.setAttribute('role', 'status');
  const recordActions = element('div');
  recordActions.className = 'cloud-record-actions';
  const recovery = element('div');
  recovery.className = 'cloud-recovery';
  const controls = element('div');
  const legend = element('legend', 'アカウントと同期');
  legend.append(cloudSettingsHelp());
  const management = element('div');
  management.className = 'cloud-management';
  management.append(recordActions, recovery);
  panel.append(legend, status, controls, management);
  document.querySelector('#town-settings').insertBefore(panel, document.querySelector('#install'));
  let busy = false;

  function action(label, perform) {
    return button(label, async () => {
      if (busy) return;
      busy = true;
      controls.inert = true;
      management.inert = true;
      status.textContent = '確認中…';
      try { await render(await perform()); }
      catch (error) {
        const message = error.status === 401 ? 'セッションの有効期限が切れています。'
          : error.message === 'invalid_legacy_save' ? '旧データの一部をクラウドに取り込めませんでした。元の保存データは端末に残っています。'
          : error.message === 'stale_preview' || error.message.includes('stale_revision')
            ? '記録が更新されました。もう一度内容を確認してください。'
            : 'クラウドに接続できませんでした。少し待ってからもう一度お試しください。';
        if (error.status === 401) await render(message).catch(() => { status.textContent = message; });
        else status.textContent = message;
      } finally { busy = false; controls.inert = false; management.inert = false; }
    });
  }

  async function renderRecovery() {
    recovery.replaceChildren();
    let legacy;
    try { legacy = await legacyCloudSave(); }
    catch {
      recovery.append(element('p', 'このブラウザの旧データを読み取れませんでした。'));
      return;
    }
    const { cards, wallet, records } = legacy;
    const hasLegacy = cards || wallet || records.length;
    const summary = [
      `職業カード ${countItems(cards?.countsById)}枚`,
      `ガチャ景品 ${countItems(wallet?.owned)}個`,
      `コイン ${wallet?.coins ?? 0}枚`,
      `ゲーム記録 ${records.length}件`,
    ].join('、');
    if (hasLegacy) recovery.append(element('p', `このブラウザの旧データ：${summary}`));
    recovery.append(action('この端末の記録を引き継ぐ', async () => {
      if (!hasLegacy) return 'このブラウザに旧データが見つかりません。以前遊んだときと同じ URL・ブラウザで確認してください。';
      if (!confirm(`${summary}を、現在のプレイヤーにコピーしますか？ 元のデータは端末に残ります。`)) return '';
      const result = await importCloudSave(legacy);
      return result.walletCredit === 'over_limit'
        ? '収集物とゲーム記録を引き継ぎました。元のコイン残高は移行上限を超えたため端末に残っています。'
        : 'この端末の記録を引き継ぎました。';
    }));
  }

  async function render(message = '') {
    recordActions.replaceChildren();
    await renderRecovery();
    const session = await getCloudSession();
    let me;
    if (session) {
      try { me = await cloudRequest('/me'); }
      catch (error) {
        if (error.status !== 401) throw error;
        status.textContent = message || 'セッションの有効期限が切れています。';
      }
    }
    controls.replaceChildren();
    if (!me) {
      status.textContent = message || (session ? 'セッションの有効期限が切れています。' : 'Google でログインすると、別の端末でも同じ記録を開けます。');
      controls.append(action('Google でログイン', () => startGoogle('login')));
      if (session) controls.append(action('新しいゲストで始める', async () => {
        if (!confirm('新しいゲストを作成します。Google 連携済みの記録は、あとから Google でログインして開けます。')) return '';
        await replaceExpiredCloudSession();
        return '新しいゲストで保存できます。';
      }));
      if (!session && await hasCloudGuest()) controls.append(action('この端末のゲストに戻る', async () => { await restoreCloudGuest(); }));
    } else if (!me.linked) {
      status.textContent = message || 'ゲストで保存中です。ブラウザデータを消す前に Google と連携してください。';
      controls.append(action('Google アカウントと連携', () => startGoogle('link')),
        action('Google でログイン', () => startGoogle('login')));
    } else {
      status.textContent = message || 'Google 連携済み';
      const name = element('input');
      name.maxLength = 24;
      name.value = me.nickname ?? '';
      const nameLabel = element('label', 'ランキング名');
      nameLabel.className = 'cloud-ranking-name';
      nameLabel.append(name);
      const listed = element('input');
      listed.type = 'checkbox';
      listed.checked = me.listed;
      const listing = element('label', 'ランキングに掲載する ');
      listing.prepend(listed);
      controls.append(nameLabel, listing, action('掲載設定を保存', async () => {
        if (listed.checked && !name.value.trim()) return '掲載するにはランキング名を入力してください。';
        await cloudRequest('/me/profile', { method: 'PATCH', body: { nickname: name.value, listed: listed.checked } });
        return '掲載設定を保存しました。';
      }));
      controls.append(action('ログアウト', async () => { await endCloudSession(); return 'ログアウトしました。'; }));
    }
    if (me) {
      const remove = action('クラウドの記録を削除', async () => {
        if (!confirm('このプレイヤーの収集物、ゲーム記録、ランキング掲載を削除しますか？')) return '';
        await endCloudSession(true);
        return 'クラウドの記録を削除しました。';
      });
      remove.className = 'cloud-delete-records';
      recordActions.append(remove);
      if (me.linked && await hasCloudGuest()) recordActions.append(action('この端末のゲスト記録を統合', async () => {
        const preview = await mergeCloudGuest();
        if (!preview) return '統合できる記録はありません。';
        const summary = ({ cards, wallet }) =>
          `職業カード ${countItems(cards.countsById)}枚、景品 ${countItems(wallet.owned)}個、コイン ${wallet.coins}枚`;
        if (!confirm(`この端末のゲスト：${summary(preview.source)}\nGoogle 側：${summary(preview.target)}\n同じ種類のカード・景品の個数とコイン残高は、多い方を引き継ぎます。統合しますか？`)) return '';
        await mergeCloudGuest(preview);
        return 'ゲストの記録を統合しました。';
      }));
    }
  }

  document.querySelector('#settings-open').addEventListener('click', () => {
    void render().catch(() => { status.textContent = 'アカウントの状態を確認できませんでした。'; });
  });
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.has('townAuth') || hash.has('townAuthError')) {
    void completeGoogle().then(() => render('Google の認証が完了しました。'))
      .catch(() => render('Google の認証を完了できませんでした。'))
      .finally(() => {
        const settings = document.querySelector('#town-settings');
        if (!settings.open) settings.showModal();
      }).catch(() => {});
  } else {
    void refreshCloudSave().catch(() => {});
  }
}

function boardLabels(board) {
  const [game, mode = game] = board.label.split(' / ', 2);
  return { game, mode };
}

function formattedScore(board, row) {
  const value = board.unit === 'ms' ? `${(row.value / 1000).toFixed(2)}秒`
    : `${row.value.toLocaleString('ja-JP')}${board.unit}`;
  return board.game === 'tower-20' ? `${value}（${row.secondary}階）` : value;
}

function defaultRankingRecords(board) {
  const initials = ['ACE', 'JET', 'MAX', 'RIO', 'SKY', 'RAY', 'FOX', 'NEO', 'ASH', 'ZED'];
  return initials.map((nickname, index) => ({
    nickname,
    value: board.unit === 'ms' ? (5000 + index * 450) * board.count
      : board.game === 'jump-man' ? 1200 - index * 100 : 500 - index * 40,
    secondary: 5 - Math.floor(index / 2),
  }));
}

function renderRankingTabs(list, items, panel, activate) {
  list.replaceChildren(...items.map(({ key, label }, index) => {
    const tab = button(label, () => activate(key));
    tab.id = `${list.id}-${index}`;
    tab.dataset.key = key;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    return tab;
  }));
  list.onkeydown = event => {
    const tabs = [...list.children];
    const current = tabs.indexOf(event.target);
    if (current < 0) return;
    const next = { ArrowLeft: (current - 1 + tabs.length) % tabs.length, ArrowRight: (current + 1) % tabs.length,
      Home: 0, End: tabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    tabs[next].focus();
    tabs[next].click();
  };
}

function selectRankingTab(list, key, panel) {
  for (const tab of list.children) {
    const selected = tab.dataset.key === key;
    tab.tabIndex = selected ? 0 : -1;
    tab.setAttribute('aria-selected', String(selected));
    if (!selected) continue;
    panel.setAttribute('aria-labelledby', tab.id);
    const bounds = list.getBoundingClientRect();
    const active = tab.getBoundingClientRect();
    if (active.left < bounds.left) list.scrollLeft += active.left - bounds.left - 3;
    else if (active.right > bounds.right) list.scrollLeft += active.right - bounds.right + 3;
  }
}

export function setupParkRanking() {
  if (!cloudEnabled) return;
  const get = id => document.getElementById(id);
  const requested = new URL(location.href).searchParams.get('ranking');
  const dialog = get('ranking-board');
  const games = get('ranking-games');
  const gamePanel = get('ranking-game-panel');
  const modes = get('ranking-modes');
  const results = get('ranking-results');
  const modeTitle = get('ranking-mode-title');
  const entries = get('ranking-entries');
  const table = entries.closest('table');
  const scoreHeading = get('ranking-score-heading');
  const status = get('ranking-status');
  const personal = get('ranking-personal');
  const retry = get('ranking-retry');
  const groups = new Map();
  const selectedBoards = new Map();
  let board, catalog, generation = 0;

  function setStatus(message, canRetry = false) {
    status.textContent = message;
    status.hidden = !message;
    retry.hidden = !canRetry;
  }

  function selectBoard(next) {
    board = next;
    selectedBoards.set(board.game, board);
    modeTitle.textContent = boardLabels(board).mode;
    if (!modes.hidden) selectRankingTab(modes, board.id, results);
    return showRecords();
  }

  function selectGame(game) {
    selectRankingTab(games, game, gamePanel);
    const choices = groups.get(game);
    modes.hidden = choices.length === 1;
    results.setAttribute('role', modes.hidden ? 'region' : 'tabpanel');
    results.setAttribute('aria-labelledby', modeTitle.id);
    renderRankingTabs(modes, choices.map(item => ({ key: item.id, label: boardLabels(item).mode })),
      results, id => void selectBoard(choices.find(item => item.id === id)));
    return selectBoard(selectedBoards.get(game) ?? choices[0]);
  }

  async function showRecords() {
    const current = ++generation;
    const currentBoard = board;
    const id = encodeURIComponent(currentBoard.id);
    entries.replaceChildren();
    table.hidden = true;
    personal.hidden = true;
    setStatus('ランキングを読み込んでいます…');
    try {
      const { entries: records } = await cloudRequest(`/leaderboards/${id}`, { public: true });
      if (current !== generation) return;
      scoreHeading.textContent = currentBoard.unit === 'ms' ? 'TIME' : 'SCORE';
      const rows = records.length ? records.slice(0, 20) : defaultRankingRecords(currentBoard);
      entries.replaceChildren(...rows.map((row, index) => {
        const entry = element('tr');
        const rank = String(row.rank ?? index + 1).padStart(2, '0');
        entry.append(element('td', rank), element('td', row.nickname), element('td', formattedScore(currentBoard, row)));
        return entry;
      }));
      table.hidden = false;
      setStatus('');
      if (!await getCloudSession().catch(() => null) || current !== generation) return;
      const mine = await cloudRequest(`/me/leaderboards/${id}`).catch(() => null);
      if (current !== generation || !mine?.personal) return;
      personal.textContent = `自己ベスト ${formattedScore(currentBoard, mine.personal)}` +
        (mine.published ? ` ／ 掲載順位 ${mine.published.rank}位（${formattedScore(currentBoard, mine.published)}）` : '');
      personal.hidden = false;
    } catch {
      if (current === generation) setStatus('ランキングを読み込めませんでした。', true);
    }
  }

  async function loadRanking() {
    if (board) return showRecords();
    const current = ++generation;
    setStatus('ランキングを読み込んでいます…');
    try {
      catalog ??= cloudRequest('/leaderboards', { public: true }).catch(error => {
        catalog = undefined;
        throw error;
      });
      const { boards } = await catalog;
      if (current !== generation) return;
      if (!boards.length) {
        catalog = undefined;
        setStatus('公開中のランキングはまだありません。', true);
        return;
      }
      for (const item of boards) {
        if (!groups.has(item.game)) groups.set(item.game, []);
        groups.get(item.game).push(item);
      }
      renderRankingTabs(games, [...groups].map(([key, [first]]) => ({ key, label: boardLabels(first).game })),
        gamePanel, game => void selectGame(game));
      const initial = boards.find(item => item.id === requested) ?? boards[0];
      selectedBoards.set(initial.game, initial);
      gamePanel.hidden = false;
      await selectGame(initial.game);
    } catch {
      if (current === generation) setStatus('ランキングを読み込めませんでした。', true);
    }
  }

  function openRanking() {
    if (dialog.open) return;
    dialog.showModal();
    dialog.querySelector('.ranking-content').scrollTop = 0;
    void loadRanking();
  }

  for (const id of ['park-ranking-open', 'ranking-menu-open']) {
    const opener = get(id);
    opener.hidden = false;
    opener.onclick = openRanking;
  }
  get('ranking-close').onclick = () => dialog.close();
  retry.onclick = () => void loadRanking();
  dialog.addEventListener('close', () => { if (!dialog.open) generation++; });
  if (requested) queueMicrotask(openRanking);
}
