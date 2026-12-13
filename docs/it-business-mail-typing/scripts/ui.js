function openMailFrame(id,src,label,onClose) {
    if(document.getElementById(id))return;
    const modal=document.createElement('div');modal.id=id;modal.className='training-modal';
    modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label',label);
    const inner=document.createElement('div');inner.className='frame-content';
    const close=document.createElement('button');close.className='frame-close';close.textContent=label;
    close.onclick=()=>{modal.remove();onClose?.();};
    const frame=document.createElement('iframe');frame.src=src;frame.title=src.startsWith('guide')?'ガイド':'研修';
    inner.append(close,frame);modal.append(inner);document.body.append(modal);close.focus();
}
function showHowtoModal() { openMailFrame('howto-modal','guide.html','閉じる'); }

// --- トレーニングモーダル ---
function showTrainingModal(gameType) {
    // 既存のモーダルがあれば削除
    const existingModal = document.getElementById('training-modal');
    if (existingModal) {
        document.body.removeChild(existingModal);
    }

    openMailFrame('training-modal', 'training-'+gameType+'.html', '研修を閉じる', ()=>{
        document.getElementById(gameType==='reactor'?'training-a-btn':'training-b-btn').focus();
        if(window.soundManager)window.soundManager.play('bgm-main');
    });
    // メインBGMを停止
    if (window.soundManager) {
        window.soundManager.stop('bgm-main');
    }
}

function closeTrainingModal() {
    const modal = document.getElementById('training-modal');
    if (modal) {
        document.body.removeChild(modal);
    }
    
    // メインBGMを再開（音量設定を再確認してから再生）
    if (window.soundManager) {
        const volumeSettings = JSON.parse(localStorage.getItem('typingGameVolumeSettings') || '{"bgm":30,"se":80}');
        window.soundManager.setBgmVolume(volumeSettings.bgm / 100);
        window.soundManager.setSeVolume(volumeSettings.se / 100);
        window.soundManager.play('bgm-main');
    }
}

// 各種ボタンイベント登録
document.addEventListener('DOMContentLoaded', () => {
    // --- 遊び方ボタンイベント登録 ---
    const howtoBtn = document.getElementById('howto-btn');
    if (howtoBtn) {
        howtoBtn.addEventListener('click', showHowtoModal);
    }

    // キャリアボタンイベント登録
    addCareerUIevent();
    
    // トレーニングボタンイベント登録
    const trainingABtn = document.getElementById('training-a-btn');
    if (trainingABtn) {
        trainingABtn.addEventListener('click', () => {
            showTrainingModal('reactor');
        });
    }
    
    const trainingBBtn = document.getElementById('training-b-btn');
    if (trainingBBtn) {
        trainingBBtn.addEventListener('click', () => {
            showTrainingModal('character');
        });
    }
    
    // 勤怠ボタンイベント登録
    const timecardBtn = document.getElementById('timecard-btn');
    if (timecardBtn) {
        timecardBtn.addEventListener('click', showTimecardModal);
    }

    // ログインボーナス時のタイムカード自動表示
    try {
        if (localStorage.getItem('show_timecard_on_startup') === 'true') {
            showTimecardModal();
            localStorage.removeItem('show_timecard_on_startup');
        }
    } catch(e) {}
});

function addCareerUIevent() {
    const careerBtn = document.getElementById('career-btn');
    const careerModal = document.getElementById('career-modal');
    const careerClose = document.getElementById('career-modal-close');
    if (careerBtn && careerModal && careerClose) {
        careerBtn.addEventListener('click', function() {
            careerModal.style.display = 'flex';
            document.body.style.overflow = 'hidden';
            
            // iframeの中身をリロードして最新の状態を反映
            const careerIframe = document.getElementById('career-iframe');
            if (careerIframe) {
                careerIframe.src = 'career.html';
            }
        });
        careerClose.addEventListener('click', function() {
            careerModal.style.display = 'none';
            document.body.style.overflow = '';
        });
        // モーダル外クリックで閉じる
        careerModal.addEventListener('click', function(e) {
            if (e.target === careerModal) {
                careerModal.style.display = 'none';
                document.body.style.overflow = '';
            }
        });
    }
}


const inboxBtn = document.getElementById('inbox-btn');
const inboxListPanel = document.getElementById('inbox-list-panel');
const receivedEmailFull = document.getElementById('received-email-full');
const replyBtn = document.getElementById('reply-btn');

// Game Modal elements
const gameModal = document.getElementById('game-modal');
const cancelGameBtn = document.getElementById('cancel-game-btn');
const sendBtn = document.getElementById('send-btn');
const modalReceivedSubject = document.getElementById('modal-received-subject');
const modalReceivedBody = document.getElementById('modal-received-body');



function setupUIEventListeners() {
    installModalFocus();
    const tabs=[document.querySelector('#rank-tab'),document.querySelector('#history-tab')];
    function selectTab(tab) {
        tabs.forEach(button=>{
            const active=button===tab;
            button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;
            document.getElementById(button.getAttribute('aria-controls')).hidden=!active;
        });
        if(tab.id==='history-tab'&&currentQuestion)showHistoryPanel(currentQuestion.id);
    }
    tabs.forEach((tab,index)=>{
        tab.addEventListener('click',()=>selectTab(tab));
        tab.addEventListener('keydown',event=>{
            if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
            event.preventDefault();
            const next=tabs[event.key==='Home'?0:event.key==='End'?1:1-index];
            selectTab(next);next.focus();
        });
    });
    if (inboxBtn) {
        inboxBtn.addEventListener('click', () => {
            inboxListPanel.classList.remove('hidden');
            // 履歴パネル削除済みのため、他は何もしない
            inboxBtn.classList.add('active');
        });
    }


    if (replyBtn) {
        replyBtn.addEventListener('click', () => {
            if (currentQuestion) {
                showGameModal(currentQuestion);
            }
        });
    }


    // モーダルを閉じてメイン画面に戻す共通処理
    function handleModalClose() {
        document.getElementById('result-modal').style.display = 'none';
        // ゲーム完了後にお題リストの表示を更新
        updateQuestionList(window.questions, (questionId) => {
            currentQuestion = window.questions.find(q => q.id === questionId);
            if (currentQuestion) {
                displayQuestionDetails(currentQuestion);
            }
        });
        // 選択状態を復元
        if (currentQuestion) {
            // 一覧のli要素でcurrentQuestion.idと一致するものにactiveを付与
            document.querySelectorAll('#question-selector li').forEach(item => {
                if (item.dataset.questionId === String(currentQuestion.id)) {
                    item.classList.add('active');
                } else {
                    item.classList.remove('active');
                }
            });
            showHistoryPanel(currentQuestion.id);
        }
        // メイン画面のBGMを再生（音量設定を再確認してから再生）
        if (window.soundManager) {
            const volumeSettings = JSON.parse(localStorage.getItem('typingGameVolumeSettings') || '{"bgm":30,"se":80}');
            window.soundManager.setBgmVolume(volumeSettings.bgm / 100);
            window.soundManager.setSeVolume(volumeSettings.se / 100);
            window.soundManager.play('bgm-main');
        }
    }

    cancelGameBtn.addEventListener('click', () => {
        if (confirm('ゲームを中断して閉じますか？記録は保存されません。')) {
            hideGameModal();
            stopGame();
            resetGameStats();
            // メイン画面の選択状態・詳細も復元
            handleModalClose();
        }
    });

    sendBtn.addEventListener('click', () => {
        // このボタンはゲームクリア後にのみ有効化される
        hideGameModal();
        // 結果モーダル表示
        showResultModal();
    });
    // 結果モーダル閉じる
    const resultCloseBtn = document.getElementById('result-close-btn');
    if (resultCloseBtn) {
        resultCloseBtn.addEventListener('click', handleModalClose);
    }
    // リトライボタン
    const resultRetryBtn = document.getElementById('result-retry-btn');
    if (resultRetryBtn) {
        resultRetryBtn.addEventListener('click', () => {
            document.getElementById('result-modal').style.display = 'none';
            // ゲームモーダルを再表示
            if (currentQuestion) {
                showGameModal(currentQuestion);
            }
        });
    }
}

// Restrict keyboard focus to the foreground dialog, and return to its opener.
function installModalFocus() {
    let foreground=null;
    const openers=new Map(),observed=new WeakSet();
    const selector='.modal,.training-modal,#howto-modal';
    const focusable='button:not(:disabled),a[href],input:not(:disabled),textarea:not(:disabled),iframe,[tabindex="0"]';
    const visible=element=>!!element.getClientRects().length;
    function sync() {
        const all=[...document.querySelectorAll(selector)];
        all.forEach(modal=>{
            if(!observed.has(modal)) {
                observed.add(modal);observer.observe(modal,{attributes:true,attributeFilter:['style','class']});
                modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
            }
        });
        const active=all.filter(visible).sort((a,b)=>(Number(getComputedStyle(a).zIndex)||0)-(Number(getComputedStyle(b).zIndex)||0)).at(-1)||null;
        if(active===foreground)return;
        const previous=foreground;foreground=active;
        for(const element of document.querySelectorAll('.app-header,.main-wrapper,.app-footer'))element.inert=!!active;
        all.forEach(modal=>{modal.inert=!!active&&modal!==active;});
        if(active) {
            if(!openers.has(active))openers.set(active,document.activeElement);
            if(!active.contains(document.activeElement))active.querySelector(focusable)?.focus();
        } else if(previous) {
            const opener=openers.get(previous);openers.delete(previous);
            if(opener?.isConnected&&!opener.closest('[inert]'))opener.focus();
        }
    }
    const observer=new MutationObserver(sync);
    observer.observe(document.body,{childList:true});sync();
    document.addEventListener('keydown',event=>{
        if(event.key!=='Tab'||!foreground)return;
        const items=[...foreground.querySelectorAll(focusable)].filter(visible);
        if(!items.length)return;
        if(event.shiftKey&&document.activeElement===items[0]){event.preventDefault();items.at(-1).focus();}
        else if(!event.shiftKey&&document.activeElement===items.at(-1)){event.preventDefault();items[0].focus();}
    });
}

// 結果モーダル表示処理
function showResultModal() {
    // 最新履歴から情報取得
    const history = JSON.parse(localStorage.getItem('typingGameHistory')) || [];
    const last = history[0];
    if (!last) return;
    // ランク・時間・設問ID
    const { rank, time, questionId } = last;
    // コメント取得
    let comment = '';
    let questionTitle = '';
    if (window.QUESTION_RATINGS) {
        const q = window.QUESTION_RATINGS.find(q => q.id === questionId);
        if (q && q.ratings) {
            const r = q.ratings.find(r => r.rank === rank);
            if (r) comment = r.comment;
        }
    }
    // お題名取得
    if (window.questions) {
        const qObj = window.questions.find(q => q.id === questionId);
        if (qObj && qObj.title) questionTitle = qObj.title;
    }
    // セット
    document.getElementById('result-rank').textContent = rank;
    document.getElementById('result-time').textContent = Number(time).toFixed(2);
    document.getElementById('result-comment').textContent = comment || '';
    // シェアボタンURL
    const url = encodeURIComponent(location.href.replace(/#.*$/, ''));
    const text = encodeURIComponent(`香ばしビジメ - 極タイピング\n${rank}ランク (${Number(time).toFixed(2)}秒)\n「${questionTitle}」でクリア！`);
    document.getElementById('result-share-fb').href = `https://www.facebook.com/sharer/sharer.php?u=${url}`;
    document.getElementById('result-share-x').href = `https://twitter.com/intent/tweet?url=${url}&text=${text}`;

    // ランクに応じたリザルトSE再生
    if (window.soundManager && typeof rank === 'string') {
        const lowerRank = rank.toLowerCase();
        const seMap = { 's': 'result-s', 'a': 'result-a', 'b': 'result-b', 'c': 'result-c', 'd': 'result-d', 'e': 'result-e' };
        if (seMap[lowerRank]) {
            window.soundManager.play(seMap[lowerRank]);
        }
    }
    // モーダル表示
    document.getElementById('result-modal').style.display = 'flex';
    // 昇給通知があれば表示
    try {
        const notice = JSON.parse(localStorage.getItem('wage_up_notice'));
        if (notice && notice.up && notice.now) {
            showWageUpNotice(notice.up, notice.now);
            // 一度表示したら削除
            localStorage.removeItem('wage_up_notice');
        }
    } catch(e) {}
}


function showGameModal(question) {
    // メインBGMを停止
    if (window.soundManager) {
        window.soundManager.stop('bgm-main');
    }
    // currentQuestionを必ずセット
    currentQuestion = question;

    const userInfo = loadUserInfo() || {};

    // モーダルの内容をセット
    modalReceivedSubject.textContent = question.from_customer.subject;
    modalReceivedBody.innerHTML = replacePlaceholders(question.from_customer.body, userInfo).replace(/\n/g, '<br>');

    // ゲームの準備
    prepareGame();

    // タイマーバーをリセット
    const bar = document.getElementById('time-progress-bar');
    if (bar) bar.style.width = '0%';
    // ランクラベル位置も初期化（updateTimeProgressBarで再配置される）
    updateTimeProgressBar(0); // ←ここでラベルを正しい位置に初期化

    // 入力欄リセット
    if (window.inputArea) {
        window.inputArea.value = '';
        window.inputArea.disabled = false;
        // IMEをONにする
        window.inputArea.style.imeMode = 'active';
        setTimeout(() => {
            window.inputArea.focus();
        }, 50);
    }
    // 送信ボタンを無効化
    const sendBtn = document.getElementById('send-btn');
    if (sendBtn) sendBtn.disabled = true;

    // モーダルを表示
    gameModal.style.display = 'flex';
    // Reset after display so reopening or retrying always starts at the top.
    gameModal.querySelectorAll('.modal-left-panel,#modal-received-body,#game-reply-body').forEach(panel=>{
        panel.scrollTop=0;
    });
}

function hideGameModal() {
    gameModal.style.display = 'none';
    replyBtn.focus();
}


function updateQuestionList(questions, onSelect) {
    onSelect ||= questionId=>{
        currentQuestion=questions.find(question=>question.id===questionId);
        if(currentQuestion){displayQuestionDetails(currentQuestion);resetGameStats();}
    };
    const questionSelector = document.getElementById('question-selector');
    const history = JSON.parse(localStorage.getItem('typingGameHistory')) || [];
    questionSelector.innerHTML = '';

    // 解放条件データ
    const unlocks = window.UNLOCK_CONDITIONS || [];
    // どの問題が解放済みかを判定
    function isUnlocked(q) {
        const cond = unlocks.find(u => u.id === q.id);
        if (!cond || !cond.required || cond.required.length === 0) return true; // 1問目など
        // ランク順序定義
        const rankOrder = ['E','D','C','B','A','S'];
        // いずれかの条件を満たせば解放
        return cond.required.some(req => {
            if (req.type === 'rank') {
                if (req.targetIds && Array.isArray(req.targetIds)) {
                    // targetIdsのすべてで条件を満たせばOK（AND）
                    return req.targetIds.every(tid => {
                        const h = history.filter(h => {
                            if (h.questionId !== tid || !h.rank) return false;
                            // Cランク以上: rankOrder.indexOf(h.rank) >= rankOrder.indexOf(req.value)
                            return rankOrder.indexOf(h.rank) >= rankOrder.indexOf(req.value);
                        });
                        return h.length > 0;
                    });
                } else if (req.targetId) {
                    const h = history.filter(h => {
                        if (h.questionId !== req.targetId || !h.rank) return false;
                        return rankOrder.indexOf(h.rank) >= rankOrder.indexOf(req.value);
                    });
                    return h.length > 0;
                }
            } else if (req.type === 'play') {
                if (req.targetIds && Array.isArray(req.targetIds)) {
                    // targetIdsのすべてで条件を満たせばOK（AND）
                    return req.targetIds.every(tid => {
                        const h = history.filter(h => h.questionId === tid);
                        return h.length >= req.value;
                    });
                } else if (req.targetId) {
                    const h = history.filter(h => h.questionId === req.targetId);
                    return h.length >= req.value;
                }
            }
            return false;
        });
    }

    questions.forEach(q => {
        const unlocked = window.DEBUG_UNLOCK_ALL || isUnlocked(q);
        if (!unlocked) return; // ロックされている問題は非表示

        const li = document.createElement('li');
        li.dataset.questionId = q.id;

        // このお題に関連する履歴を取得
        const questionHistory = history.filter(h => h.questionId === q.id);

        // 3桁固定表示（最大999）

        let playCount = questionHistory.length;
        if (playCount > 999) playCount = 999;


        let bestTime = playCount > 0 ? Math.min(...questionHistory.map(h => h.time)).toFixed(2) : '-';
        if (bestTime !== '-') {
            // 小数点以下切り捨て、最大999
            let bestTimeInt = Math.floor(Number(bestTime));
            if (bestTimeInt > 999) bestTimeInt = 999;
            bestTime = bestTimeInt.toString().padStart(3, '0');
        }
        // ★評価: 今までで一番良かったランク（S > A > ... > E）
        const rankOrder = ['S','A','B','C','D','E'];
        const bestRank = playCount > 0 ? questionHistory.reduce((best, current) => {
            const bestIdx = rankOrder.indexOf(best);
            const currIdx = rankOrder.indexOf(current.rank);
            return (currIdx !== -1 && (bestIdx === -1 || currIdx < bestIdx)) ? current.rank : best;
        }, 'E') : '-';

        const title=document.createElement('span');title.className='question-title';
        const number=document.createElement('span');number.className='question-id';number.textContent=String(q.id).padStart(2,'0');
        title.append(number,document.createTextNode(q.title));
        const select=document.createElement('button');
        select.type='button';select.className='question-select';
        select.appendChild(title);
        const stats=document.createElement('div');stats.className='question-stats';
        const state=document.createElement('span');state.className='question-state';state.textContent=playCount?'挑戦済み':'未挑戦';stats.append(state);
        if(playCount){
            const count=document.createElement('span');count.textContent=`${playCount}回`;
            const time=document.createElement('span');time.textContent=Number(bestTime)+'秒';
            const badge=document.createElement('span');badge.className='question-rank-badge';badge.dataset.rank=bestRank;
            badge.textContent=bestRank;badge.title=`最高ランク：${bestRank}`;badge.setAttribute('aria-label',badge.title);
            stats.append(count,time,badge);
        }
        select.appendChild(stats);li.replaceChildren(select);
        if(currentQuestion?.id===q.id){li.classList.add('active');select.setAttribute('aria-current','true');}
        select.addEventListener('click', () => {
            if (onSelect) {
                onSelect(q.id);
            }
            // アクティブな項目をハイライト
            document.querySelectorAll('#question-selector li').forEach(item => item.classList.remove('active'));
            li.classList.add('active');
            document.querySelectorAll('.question-select').forEach(button=>button.removeAttribute('aria-current'));
            select.setAttribute('aria-current','true');
        });
        questionSelector.appendChild(li);
    });
    document.querySelector('#mailbox-count').textContent=`${questionSelector.children.length} 通`;
    // 2段目: 解放条件表示
    let condDiv = document.getElementById('unlock-conditions-row');
    if (!condDiv) {
        condDiv = document.createElement('div');
        condDiv.id = 'unlock-conditions-row';
        questionSelector.parentNode.insertBefore(condDiv, questionSelector.nextSibling);
    }
    // 次に解放される問題の条件をすべて表示（複数同時ロック対応・現時点で達成可能なもののみ）
    const nextLockedList = questions.filter(q => {
        if (isUnlocked(q)) return false; // 既に解放済みは除外
        // 依存する前提問題が未解放なら除外
        const cond = unlocks.find(u => u.id === q.id);
        if (!cond || !cond.required || cond.required.length === 0) return true;
        // すべてのrequired条件のtargetId/targetIdsが解放済みか判定
        return cond.required.some(r => {
            // rank/play両対応
            let targets = [];
            if (r.targetIds && Array.isArray(r.targetIds)) {
                targets = r.targetIds;
            } else if (Array.isArray(r.targetId)) {
                targets = r.targetId;
            } else if (r.targetId) {
                targets = [r.targetId];
            }
            // 依存先がすべて解放済みならtrue
            return targets.every(tid => {
                const qDep = questions.find(q2 => q2.id === tid);
                return qDep && isUnlocked(qDep);
            });
        });
    });
    if (nextLockedList.length > 0) {
        function renderDesc(r) {
            let desc = r.desc;
            if (r.targetIds && Array.isArray(r.targetIds)) {
                desc = desc.replace(/\{targetIds\}/g, r.targetIds.join(','));
                desc = desc.replace(/\{targetId\}/g, r.targetIds.join(','));
            } else if (Array.isArray(r.targetId)) {
                desc = desc.replace(/\{targetIds\}/g, r.targetId.join(','));
                desc = desc.replace(/\{targetId\}/g, r.targetId.join(','));
            } else if (r.targetId) {
                desc = desc.replace(/\{targetId\}/g, r.targetId);
            }
            desc = desc.replace(/\{value\}/g, r.value);
            return desc;
        }
        let html = '<details><summary>次の問題を解放するには</summary>';
        html += nextLockedList.map(q => {
            const cond = unlocks.find(u => u.id === q.id);
            if (cond && cond.required && cond.required.length > 0) {
                return `<div class=\"unlock-cond-group\"><span class=\"unlock-cond-title\">${q.id}問目：</span>` +
                    cond.required.map(r => `<span class=\"unlock-cond\">${renderDesc(r)}</span>`).join('<span style=\"color:#aaa;\"> または </span>') +
                    '</div>';
            } else {
                return '';
            }
        }).filter(Boolean).join('');
        condDiv.innerHTML = html+'</details>';
    } else {
        condDiv.innerHTML = '';
    }
}

// 履歴グラフ描画
function showHistoryPanel(questionId) {
    if(document.querySelector('#history-tab').getAttribute('aria-selected')!=='true')return;
    const historyPanel = document.getElementById('history-panel');
    const canvas = document.getElementById('history-graph');
    const emptyMsg = document.getElementById('history-empty-msg');
    if (!historyPanel || !canvas || !emptyMsg) return;
    // 履歴取得
    const history = JSON.parse(localStorage.getItem('typingGameHistory')) || [];
    const qHistory = history.filter(h => h.questionId === questionId && typeof h.time === 'number');
    historyPanel.style.display = '';
    if (qHistory.length === 0) {
        canvas.style.display = 'none';
        emptyMsg.style.display = '';
        return;
    }
    canvas.style.display = '';
    emptyMsg.style.display = 'none';
    // グラフ描画（新しいものが右になるよう逆順）
    drawHistoryGraph(canvas, qHistory.map(h => h.time).reverse());
}

function drawHistoryGraph(canvas, times) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!times.length) return;
    // 軸
    const w = canvas.width, h = canvas.height;
    const padding = 32;
    const maxTime = Math.max(...times);
    const minTime = Math.min(...times);
    // 軸線
    ctx.strokeStyle = '#bbb';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padding, h - padding);
    ctx.lineTo(w - padding, h - padding);
    ctx.moveTo(padding, h - padding);
    ctx.lineTo(padding, padding);
    ctx.stroke();
    // 折れ線
    ctx.strokeStyle = '#315b78';
    ctx.lineWidth = 2;
    ctx.beginPath();
    times.forEach((t, i) => {
        const x = padding + (w - 2 * padding) * (i / Math.max(1, times.length - 1));
        const y = h - padding - (h - 2 * padding) * ((t - minTime) / Math.max(0.01, maxTime - minTime));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    ctx.stroke();
    // 点
    ctx.fillStyle = '#315b78';
    times.forEach((t, i) => {
        const x = padding + (w - 2 * padding) * (i / Math.max(1, times.length - 1));
        const y = h - padding - (h - 2 * padding) * ((t - minTime) / Math.max(0.01, maxTime - minTime));
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, 2 * Math.PI);
        ctx.fill();
    });
    // ラベル
    ctx.fillStyle = '#444';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('秒', padding - 4, padding + 2);
    ctx.textAlign = 'center';
    ctx.fillText('回数', w / 2, h - 4);
    // 最大・最小値
    ctx.textAlign = 'left';
    ctx.fillText(maxTime.toFixed(2), padding + 2, padding + 12);
    ctx.fillText(minTime.toFixed(2), padding + 2, h - padding);
}

// ランク条件を表示
function showRankPanel(questionId) {
    const rankPanel = document.getElementById('rank-panel');
    if (!rankPanel) return;
    // QUESTION_RATINGSから該当問題のランク条件を取得
    const ratingObj = (window.QUESTION_RATINGS || []).find(r => r.id === questionId);
    if (!ratingObj || !ratingObj.ratings) {
        rankPanel.style.display = 'none';
        return;
    }
    // S~E条件をセット
    const conds = ratingObj.ratings.map(r => r.time);
    const labels = ['s','a','b','c','d','e'];
    for (let i=0; i<labels.length; ++i) {
        const el = document.getElementById(`rank-${labels[i]}-cond`);
        if (!el) continue;
        el.textContent = `～${conds[i]}秒`;
    }
    rankPanel.style.display = '';
}

function displayQuestionDetails(question) {
    const userInfo = loadUserInfo() || {};
    const receivedSubject = document.getElementById('received-subject-full');
    const receivedBody = document.getElementById('received-body-full');
    const replyPointPanel = document.getElementById('reply-point-panel');
    const replyPointText = document.getElementById('reply-point-text');
    const historyPanel = document.getElementById('history-panel');

    receivedSubject.textContent = question.from_customer.subject;
    receivedBody.innerHTML = replacePlaceholders(question.from_customer.body, userInfo).replace(/\n/g, '<br>');

    // 返信のポイント表示
    if (replyPointPanel && replyPointText && question.point) {
        replyPointText.textContent = question.point;
        replyPointPanel.style.display = '';
    } else if (replyPointPanel) {
        replyPointPanel.style.display = 'none';
    }
    // 評価パネル表示
    showRankPanel(question.id);
    // 履歴パネル表示
    if (historyPanel) showHistoryPanel(question.id);
    receivedEmailFull.classList.remove('hidden');
    document.querySelector('.content-area').scrollTop=0;
}

function replacePlaceholders(text, userInfo) {
    return text
        .replace(/{{user_company}}/g, userInfo.company || 'あなたの会社名')
        .replace(/{{user_name}}/g, userInfo.name || 'あなたの名前')
        .replace(/{{customer_company}}/g, userInfo.customer_company || '相手の会社名')
        .replace(/{{customer_name}}/g, userInfo.customer_name || '相手の名前');
}
