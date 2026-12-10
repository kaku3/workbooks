'use strict';
const $ = id => document.getElementById(id);
let data, current = 0, answers = [], deskVisited = false;
const labels = ['A', 'B', 'C'];
const write = (id, value) => { $(id).textContent = value; };
function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content) node.textContent = content;
  return node;
}
function portrait(character) {
  const frame = element('div', 'portrait');
  const img = document.createElement('img');
  const base = character.image.replace(/\.png$/, '-portrait');
  img.src = `${base}-88.png`;
  img.srcset = `${base}-88.png 1x, ${base}-176.png 2x, ${base}-264.png 3x`;
  img.alt = ''; img.width = 88; img.height = 88;
  frame.append(img); return frame;
}
function conversation(id, character, text) {
  const copy = element('div', 'speech');
  copy.append(element('p', 'speaker', `${character.name} · ${character.role}`), element('p', 'dialogue', text));
  $(id).replaceChildren(portrait(character), copy);
}
function show(id) {
  for (const name of ['home', 'practice', 'result']) $(name).hidden = name !== id;
  document.body.classList.toggle('is-practicing', id === 'practice');
  if (id !== 'practice') document.body.classList.remove('is-desk');
}
function focusHeading(id) {
  $(id).focus({ preventScroll: true });
  $(id).scrollIntoView({ block: 'start', behavior: 'instant' });
}
function start() { current = 0; answers = []; show('practice'); render(); }
function switchWorkspace(view, focus = true) {
  const desk = view === 'desk';
  if (desk) deskVisited = true;
  $('desk-panel').hidden = !desk; $('chat-panel').hidden = desk;
  $('chat-tab').setAttribute('aria-pressed', String(!desk));
  $('desk-tab').setAttribute('aria-pressed', String(desk));
  document.body.classList.toggle('is-desk', desk);
  $('answer-form').hidden = !deskVisited || answers.length > current;
  write('open-desk', deskVisited ? '整理デスクを見直す →' : '整理デスクを開く →');
  write('desk-bridge-copy', deskVisited ? '整理した情報をもとに、相手に伝わる返信を選びましょう。' : '手元の情報を整理してから、返信を考えましょう。');
  write('return-chat', answers.length > current ? 'チャットに戻ってやりとりを見る →' : 'チャットに戻って返信を選ぶ →');
  if (focus) focusHeading(desk ? 'desk-title' : 'chat-title');
}
$('chat-tab').addEventListener('click', () => switchWorkspace('chat'));
$('desk-tab').addEventListener('click', () => switchWorkspace('desk'));
$('open-desk').addEventListener('click', () => switchWorkspace('desk'));
$('return-chat').addEventListener('click', () => {
  switchWorkspace('chat', false);
  focusHeading(answers.length > current ? 'sent-title' : 'prompt');
});
let selectedCard = null, draggedCard = null;
const zones = [...document.querySelectorAll('.sort-zone')];
function zoneTitle(zone) { return zone.querySelector('h3').firstChild.textContent.trim(); }
function updateSorting() {
  for (const zone of zones) {
    zone.querySelector('.zone-count').textContent = `${zone.querySelectorAll('.fact-card').length}枚`;
    zone.querySelector('.place-card').disabled = !selectedCard || zone.contains(selectedCard);
  }
  for (const card of document.querySelectorAll('.fact-card')) {
    card.setAttribute('aria-pressed', String(card === selectedCard));
  }
  $('sort-hint').disabled = !selectedCard;
}
function explainCard(card, placedZone = null) {
  const q = data.problems[current], index = Number(card.dataset.fact);
  const note = q.sorting.notes[index], title = q.sorting.groups[note.zone].title;
  write('coach-label', placedZone ? 'この情報を置く理由' : 'このカードのヒント');
  const prefix = placedZone && placedZone !== note.zone ? `整理例では「${title}」にまとめています。` : `整理例：「${title}」。`;
  write('sort-explanation', `「${q.facts[index]}」\n${prefix}${note.reason}`);
}
function selectCard(card) {
  selectedCard = selectedCard === card ? null : card;
  updateSorting();
  if (selectedCard) {
    write('coach-label', 'この情報は、どの疑問に答える？');
    write('sort-explanation', `「${selectedCard.textContent}」\n迷ったら「選んだカードのヒント」で、整理の理由を見られます。`);
  }
  write('sort-status', selectedCard ? '移動先の「ここに置く」を押してください。ドラッグでも移動できます。' : 'カードを選ぶと、移動先を指定できます。');
}
function moveCard(card, zone, before = null) {
  if (!card) return;
  const list = zone.querySelector('.fact-cards');
  if (before && before !== card) list.insertBefore(card, before);
  else if (before !== card) list.append(card);
  selectedCard = null;
  updateSorting();
  write('sort-status', `「${zoneTitle(zone)}」に移動しました。自由に置き直せます。`);
  if (zone.dataset.zone !== 'source') explainCard(card, zone.dataset.zone);
  card.focus({ preventScroll: true });
}
function resetSorting(q) {
  selectedCard = null; draggedCard = null;
  for (const zone of zones) {
    zone.classList.remove('is-over');
    zone.querySelector('.fact-cards').replaceChildren();
    if (zone.dataset.zone !== 'source') {
      const group = q.sorting.groups[zone.dataset.zone];
      zone.querySelector('h3').firstChild.textContent = `${group.title} `;
      zone.querySelector('.zone-head p').textContent = group.hint;
    }
  }
  $('facts').replaceChildren(...q.facts.map((fact, index) => {
    const card = element('button', 'fact-card', fact);
    card.type = 'button'; card.draggable = true; card.dataset.fact = index;
    card.setAttribute('aria-pressed', 'false');
    return card;
  }));
  const example = $('facts').querySelector(`[data-fact="${q.sorting.exampleFact}"]`);
  const exampleZone = q.sorting.notes[q.sorting.exampleFact].zone;
  document.querySelector(`[data-zone="${exampleZone}"] .fact-cards`).append(example);
  explainCard(example, exampleZone);
  write('coach-label', 'まず1枚、例として置いてあります');
  write('sort-status', '残りのカードも、相手のどの疑問に答えるか考えてみましょう。');
  updateSorting();
}
document.querySelector('.sorting-board').addEventListener('click', event => {
  const card = event.target.closest('.fact-card');
  if (card) selectCard(card);
});
for (const zone of zones) {
  zone.querySelector('.place-card').addEventListener('click', () => moveCard(selectedCard, zone));
  zone.addEventListener('dragstart', event => {
    const card = event.target.closest('.fact-card');
    if (!card) return;
    draggedCard = card; selectedCard = card; updateSorting();
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', card.dataset.fact);
  });
  zone.addEventListener('dragover', event => {
    if (!draggedCard) return;
    event.preventDefault(); event.dataTransfer.dropEffect = 'move'; zone.classList.add('is-over');
  });
  zone.addEventListener('dragleave', event => {
    if (!zone.contains(event.relatedTarget)) zone.classList.remove('is-over');
  });
  zone.addEventListener('drop', event => {
    if (!draggedCard) return;
    event.preventDefault(); zone.classList.remove('is-over');
    moveCard(draggedCard, zone, event.target.closest('.fact-card'));
    draggedCard = null;
  });
  zone.addEventListener('dragend', () => {
    draggedCard = null; for (const target of zones) target.classList.remove('is-over');
  });
}
$('sort-reset').addEventListener('click', () => {
  resetSorting(data.problems[current]);
  write('sort-status', '最初の配置に戻しました。1枚目の例と理由を見ながら試せます。');
});
$('sort-hint').addEventListener('click', () => { if (selectedCard) explainCard(selectedCard); });
$('sort-model').addEventListener('click', () => {
  const q = data.problems[current];
  // Reuse the existing card nodes so the learner can keep editing this example.
  const cards = [...document.querySelectorAll('.fact-card')].sort((a, b) => Number(a.dataset.fact) - Number(b.dataset.fact));
  for (const card of cards) {
    const note = q.sorting.notes[Number(card.dataset.fact)];
    document.querySelector(`[data-zone="${note.zone}"] .fact-cards`).append(card);
  }
  selectedCard = null; updateSorting();
  write('coach-label', '整理例を置きました');
  write('sort-explanation', 'カードを選んで「選んだカードのヒント」を押すと、ここに置いた理由を確認できます。情報によっては別の置き方もできます。');
  write('sort-status', 'この整理例を使って、チャットの返信候補を比べてみましょう。');
});
function render() {
  const q = data.problems[current], character = data.characters[q.character];
  deskVisited = false;
  write('position', `${String(current + 1).padStart(2, '0')} / ${data.problems.length} 問`);
  $('progress').style.width = `${current / data.problems.length * 100}%`;
  write('category', q.category); write('question-title', q.title);
  conversation('request', character, q.request);
  $('player-portrait').replaceChildren(portrait(data.characters.player));
  write('desk-request', `${character.name}「${q.request}」`);
  for (const id of ['chat-task', 'desk-task', 'reply-task']) write(id, q.task);
  write('chat-title', `${character.name}とのやりとり`); write('chat-role', character.role);
  write('reader', q.reader); write('purpose', q.purpose); write('prompt', q.prompt);
  resetSorting(q);
  $('options').replaceChildren(...q.options.map((option, index) => {
    const label = element('label', 'option');
    const input = document.createElement('input');
    input.type = 'radio'; input.name = 'answer'; input.value = option.id; input.required = true;
    label.append(input, element('span', 'letter', labels[index]), element('span', 'option-text', option.text));
    return label;
  }));
  $('feedback').hidden = true; $('submit').disabled = true; $('submit').hidden = false;
  $('sent-message').hidden = true; $('reaction').hidden = true; $('desk-bridge').hidden = false;
  write('selection-note', '文章を1つ選んでください');
  switchWorkspace('chat', false);
  focusHeading('question-title');
}
$('answer-form').addEventListener('change', () => {
  $('submit').disabled = false; write('selection-note', '選び直してから解答できます');
});
$('answer-form').addEventListener('submit', event => {
  event.preventDefault();
  if (answers.length > current) return;
  const selected = $('answer-form').querySelector('input:checked');
  if (!selected) return;
  const q = data.problems[current], option = q.options.find(item => item.id === selected.value);
  const recommended = q.options.find(item => item.id === q.answer), correct = option.id === q.answer;
  answers.push(option.id);
  $('options').querySelectorAll('input').forEach(input => {
    input.disabled = true;
    input.closest('label').classList.toggle('is-selected', input.value === option.id);
    input.closest('label').classList.toggle('is-recommended', input.value === q.answer);
  });
  $('submit').disabled = true; $('submit').hidden = true;
  write('selection-note', '解答済み · 相手の返答と解説を確認しましょう');
  write('outcome', correct ? '○ 正解！ この場面に合う説明です' : '△ もう一歩。伝え方を比べてみましょう');
  $('outcome').className = correct ? 'correct' : 'review';
  conversation('reaction', data.characters[q.character], option.reaction);
  write('sent-text', option.text);
  $('sent-message').hidden = false; $('reaction').hidden = false;
  $('answer-form').hidden = true; $('desk-bridge').hidden = true;
  $('chosen-panel').hidden = correct;
  $('comparison').hidden = correct;
  $('comparison').classList.toggle('single', correct);
  write('recommended-label', correct ? 'あなたが選んだ文章' : 'この場面のおすすめ');
  write('chosen', option.text); write('recommended', recommended.text);
  write('reason-label', correct ? 'この書き方がよい理由' : 'どこが違う？');
  write('effect-label', correct ? '読み手にどう伝わる？' : 'どう直す？');
  write('difference', correct ? option.whyGood : option.difference);
  write('improvement', correct ? option.readingEffect : option.improvement);
  write('takeaway', q.takeaway);
  write('next', current === data.problems.length - 1 ? '4問の振り返りへ →' : '次の問題へ →');
  $('feedback').hidden = false; focusHeading('sent-title');
});
$('next').addEventListener('click', () => {
  if (answers.length !== current + 1) return;
  if (current < data.problems.length - 1) { current++; render(); return; }
  show('result');
  const score = data.problems.filter((q, i) => q.answer === answers[i]).length;
  write('score', `この場面のおすすめを選んだ数：${score} / ${data.problems.length}`);
  $('recap').replaceChildren(...data.problems.map((q, i) => {
    const card = element('details', 'recap-card');
    const chosen = q.options.find(option => option.id === answers[i]);
    card.append(element('summary', '', `${data.characters[q.character].name} · ${q.category}　${q.answer === answers[i] ? '○' : '△'}`));
    card.append(element('p', 'recap-tip', q.takeaway));
    const correct = q.answer === answers[i];
    card.append(element('h3', '', 'あなたが選んだ文章'), element('p', 'recap-text', chosen.text));
    if (!correct) card.append(element('h3', '', 'この場面のおすすめ'), element('p', 'recap-text', q.options.find(option => option.id === q.answer).text));
    card.append(element('h3', '', correct ? 'この書き方がよい理由' : '改善のヒント'), element('p', '', correct ? chosen.whyGood : chosen.improvement));
    return card;
  }));
  focusHeading('result-title');
});
function home() { show('home'); focusHeading('start'); }
$('quit').addEventListener('click', home); $('back').addEventListener('click', home);
$('retry').addEventListener('click', start); $('start').addEventListener('click', start);
fetch('data/problems.json').then(response => {
  if (!response.ok) throw new Error('問題データを取得できませんでした');
  return response.json();
}).then(value => {
  data = value;
  $('cast').replaceChildren(...data.problems.map(q => {
    const character = data.characters[q.character], card = element('div', 'cast-member');
    card.append(portrait(character), element('strong', '', character.name), element('span', '', q.category));
    return card;
  }));
  $('start').disabled = false; $('load-status').hidden = true;
}).catch(() => write('load-status', '問題を読み込めませんでした。Webサーバー経由で開き、再読み込みしてください。'));
