const joinUrl = `${location.origin}/play.html`;
document.querySelector('#joinUrl').textContent = joinUrl;
new QRCode(document.querySelector('#qrcode'), { text: joinUrl, width: 230, height: 230, colorDark: '#18212f', colorLight: '#ffffff' });
const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
function renderPlayers(players = []) { if (document.querySelector('#playerCount')) document.querySelector('#playerCount').textContent = players.length; if (document.querySelector('#playerList')) document.querySelector('#playerList').innerHTML = players.length ? players.map(p => `<span class="player-chip">${p.name}</span>`).join('') : '<span class="empty-players">Waiting for players...</span>'; }
socket.onmessage = event => { const msg = JSON.parse(event.data); if(msg.type==='state'||msg.type==='language') localize(msg.language); if (msg.type === 'state' || msg.type === 'presence' || msg.type === 'players') {renderPlayers(msg.players || []);localize(battleLang);} };
