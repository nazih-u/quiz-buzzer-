const $ = s => document.querySelector(s);
const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
let state = { questions: [], current: 0, started: false, winner: null };
function emit(type, data = {}) { if (socket.readyState === 1) socket.send(JSON.stringify({ type, ...data })); }
function render() {
  const q = state.questions[state.current] || { text: 'No question yet', answer: '' };
  if ($('#questionText')) $('#questionText').textContent = q.text;
  if ($('#answerText')) $('#answerText').textContent = q.answer || 'No answer added';
  if ($('#questionNumber')) $('#questionNumber').textContent = String(state.current + 1).padStart(2, '0');
  if ($('#counter')) $('#counter').textContent = `${state.current + 1} / ${state.questions.length}`;
  if ($('#questionView')) $('#questionView').classList.toggle('hidden', !state.started);
  if ($('#lobbyView')) $('#lobbyView').classList.toggle('hidden', state.started);
  if ($('#startNextBtn')) $('#startNextBtn').classList.toggle('hidden', state.started);
  if ($('#answerBox')) $('#answerBox').classList.add('hidden');
  if ($('#showAnswerBtn')) $('#showAnswerBtn').classList.remove('hidden');
}
function form() { if (!$('#questionsForm')) return; $('#questionsForm').innerHTML = state.questions.map((q, i) => `<div class="q-row"><label>${i + 1}</label><input data-k="text" data-i="${i}" value="${q.text.replaceAll('"', '&quot;')}"><input data-k="answer" data-i="${i}" value="${(q.answer || '').replaceAll('"', '&quot;')}" placeholder="Answer (optional)"></div>`).join(''); }
function renderPlayers(players = []) { if ($('#playerCount')) $('#playerCount').textContent = players.length; if ($('#playerList')) $('#playerList').innerHTML = players.length ? players.map(p => `<span class="player-chip">${p.name}</span>`).join('') : '<span class="empty-players">Waiting for players...</span>'; }
socket.onmessage = e => { const m = JSON.parse(e.data); if (m.type === 'state') { state = m; render(); form(); renderPlayers(m.players); } if (m.type === 'players' || m.type === 'presence') renderPlayers(m.players); if (m.type === 'buzz') { state.winner = m.winner; } };
if ($('#startNextBtn')) $('#startNextBtn').onclick = () => emit('next');
if ($('#nextBtn')) $('#nextBtn').onclick = () => emit('next');
if ($('#showAnswerBtn')) $('#showAnswerBtn').onclick = () => { $('#answerBox').classList.remove('hidden'); $('#showAnswerBtn').classList.add('hidden'); };
if ($('#settingsBtn')) $('#settingsBtn').onclick = () => $('#settingsPanel').classList.remove('hidden');
if ($('#closeSettingsBtn')) $('#closeSettingsBtn').onclick = () => $('#settingsPanel').classList.add('hidden');
if ($('#saveBtn')) $('#saveBtn').onclick = () => { const questions = state.questions.map((q, i) => ({ text: document.querySelector(`[data-k="text"][data-i="${i}"]`).value, answer: document.querySelector(`[data-k="answer"][data-i="${i}"]`).value })); emit('setQuestions', { questions }); $('#settingsPanel').classList.add('hidden'); };
if ($('#miniQr')) new QRCode($('#miniQr'), { text: `${location.origin}/play.html`, width: 150, height: 150, colorDark: '#18212f', colorLight: '#ffffff' });
