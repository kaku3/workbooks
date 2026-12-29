import { cloudEnabled, cloudRequest, ensureCloudSession, getCloudSession } from './cloud-save.js';

function applicationKey(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64), character => character.charCodeAt(0));
}

export function setupNotificationSettings(dialog) {
  const panel = document.createElement('fieldset');
  panel.className = 'notification-settings';
  panel.innerHTML = `<legend>通知</legend>
    <label><input type="checkbox" data-setting="enabled">通知を受け取る</label>
    <fieldset class="notification-topics">
      <legend class="sr-only">通知の種類</legend>
      <label><input type="checkbox" data-setting="card" checked>公園にカードが置かれたとき</label>
      <label><input type="checkbox" data-setting="ranking" checked>ランキングで自己ベストを上回る記録が登録されたとき</label>
    </fieldset>
    <button type="button">通知設定を保存</button>
    <p role="status"></p>`;
  dialog.insertBefore(panel, dialog.querySelector('#install'));
  const enabled = panel.querySelector('[data-setting="enabled"]');
  const card = panel.querySelector('[data-setting="card"]');
  const ranking = panel.querySelector('[data-setting="ranking"]');
  const topics = panel.querySelector('.notification-topics');
  const save = panel.querySelector('button');
  const status = panel.querySelector('[role="status"]');
  let manager, subscription, key, busy = false;

  function render() {
    enabled.disabled = busy || !key;
    topics.disabled = enabled.disabled || !enabled.checked;
    save.disabled = enabled.disabled;
  }

  async function open() {
    if (busy) return;
    key = undefined;
    enabled.checked = false;
    card.checked = ranking.checked = true;
    render();
    if (!cloudEnabled || !isSecureContext || !('Notification' in window) || !('PushManager' in window)
        || !('serviceWorker' in navigator)) {
      status.textContent = 'この環境ではプッシュ通知を利用できません。';
      return;
    }
    status.textContent = '通知設定を確認しています…';
    try {
      const [registration, config] = await Promise.all([
        navigator.serviceWorker.getRegistration(location.href),
        cloudRequest('/notifications/config', { public: true }),
      ]);
      if (!registration?.active || !config.publicKey) {
        status.textContent = config.publicKey ? '通知の準備中です。ページを開き直してお試しください。'
          : 'プッシュ通知は現在準備中です。';
        return;
      }
      manager = registration.pushManager;
      subscription = await manager.getSubscription();
      const session = await getCloudSession();
      let saved;
      if (subscription && session) {
        saved = await cloudRequest('/me/notifications/status', { method: 'POST', body: { endpoint: subscription.endpoint } })
          .catch(error => { if (error.status !== 401) throw error; });
      }
      if (saved?.enabled) {
        enabled.checked = true;
        card.checked = saved.card;
        ranking.checked = saved.ranking;
      }
      key = applicationKey(config.publicKey);
      status.textContent = '設定はこの端末のブラウザに適用されます。';
    } catch {
      status.textContent = '通知設定を読み込めませんでした。';
    } finally {
      render();
    }
  }

  save.onclick = async () => {
    if (busy || !key) return;
    if (enabled.checked && !card.checked && !ranking.checked) {
      status.textContent = '受け取る通知を1つ以上選んでください。';
      return;
    }
    const wantsNotifications = enabled.checked;
    busy = true;
    render();
    try {
      if (wantsNotifications) {
        // Start subscribe from the click so browsers can present their permission prompt.
        subscription ??= await manager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
        await ensureCloudSession();
        await cloudRequest('/me/notifications/save', { method: 'POST', body: {
          ...subscription.toJSON(), card: card.checked, ranking: ranking.checked,
        } });
        status.textContent = '通知設定を保存しました。';
      } else {
        if (subscription) {
          if (await getCloudSession()) {
            await cloudRequest('/me/notifications/disable', { method: 'POST', body: { endpoint: subscription.endpoint } })
              .catch(error => { if (error.status !== 401) throw error; });
          }
          await subscription.unsubscribe();
          subscription = null;
        }
        status.textContent = 'このブラウザの通知を停止しました。';
      }
    } catch (error) {
      status.textContent = error.name === 'NotAllowedError' || Notification.permission === 'denied'
        ? 'ブラウザのサイト設定で通知を許可してください。'
        : '通知設定を保存できませんでした。接続を確認してもう一度お試しください。';
    } finally {
      busy = false;
      render();
    }
  };
  enabled.onchange = render;
  document.querySelector('#settings-open').addEventListener('click', () => void open());
  render();
}
