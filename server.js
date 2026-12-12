import http from 'node:http';
import { WebSocketServer } from 'ws';
import { readFile } from 'node:fs/promises';
import { createReadStream, existsSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const root = join(fileURLToPath(new URL('.', import.meta.url)), 'public');
const port = Number(process.env.PORT || 3000);
const state = {
  questions: [
    { text: 'ما هي عاصمة المملكة العربية السعودية؟', answer: 'الرياض' },
    { text: 'كم عدد كواكب المجموعة الشمسية؟', answer: 'ثمانية' },
    { text: 'من هو مخترع المصباح الكهربائي؟', answer: 'توماس إديسون' }
  ], current: 0, started: false, finished: false, winner: null, connected: 0, players: []
};
const clients = new Set();
const players = new Map();
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };

function send(ws, type, data = {}) { if (ws.readyState === 1) ws.send(JSON.stringify({ type, ...data })); }
function broadcast(type, data = {}) { for (const ws of clients) send(ws, type, data); }
function snapshot() { return { ...state, connected: clients.size, players: [...players.values()] }; }

const server = http.createServer(async (req, res) => {
  const path = req.url?.split('?')[0] || '/';
  const file = path === '/' ? 'index.html' : path.slice(1);
  const target = join(root, file);
  if (!target.startsWith(root) || !existsSync(target)) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': mime[extname(target)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(target).pipe(res);
});

const wss = new WebSocketServer({ server });
wss.on('connection', (ws) => {
  clients.add(ws); let playerId = null; send(ws, 'state', snapshot()); broadcast('presence', { connected: clients.size, players: [...players.values()] });
  ws.on('message', raw => {
    let msg; try { msg = JSON.parse(raw); } catch { return; }
    if (msg.type === 'claim') {
      if (!state.winner) { state.winner = { id: msg.id, name: String(msg.name || 'متسابق').slice(0, 30) }; broadcast('buzz', { winner: state.winner }); }
      else send(ws, 'busy', { winner: state.winner });
    }
    if (msg.type === 'join') {
      playerId = String(msg.id || '');
      if (playerId) players.set(playerId, { id: playerId, name: String(msg.name || 'Player').slice(0, 30) });
      broadcast('players', { players: [...players.values()] });
    }
    if (msg.type === 'reset') { state.winner = null; broadcast('state', snapshot()); }
    if (msg.type === 'home') { state.current = 0; state.started = false; state.finished = false; state.winner = null; broadcast('home'); players.clear(); broadcast('state', snapshot()); }
    if (msg.type === 'next') {
      if (!state.started) { state.started = true; state.finished = false; }
      else if (state.current < state.questions.length - 1) state.current += 1;
      else state.finished = true;
      state.winner = null; broadcast('state', snapshot());
    }
    if (msg.type === 'previous') { state.current = Math.max(state.current - 1, 0); state.started = true; state.finished = false; state.winner = null; broadcast('state', snapshot()); }
    if (msg.type === 'setQuestions' && Array.isArray(msg.questions)) {
      state.questions = msg.questions.filter(q => q && String(q.text).trim()).map(q => ({ text: String(q.text).trim(), answer: String(q.answer || '').trim() }));
      state.current = 0; state.started = false; state.finished = false; state.winner = null; broadcast('state', snapshot());
    }
  });
  ws.on('close', () => { clients.delete(ws); if (playerId) players.delete(playerId); broadcast('presence', { connected: clients.size, players: [...players.values()] }); });
});
server.listen(port, '0.0.0.0', () => {
  let ips = [];
  try { const nets = os.networkInterfaces(); ips = Object.values(nets).flat().filter(x => x && x.family === 'IPv4' && !x.internal).map(x => x.address); } catch { /* بعض البيئات تمنع قراءة واجهات الشبكة */ }
  console.log(`Quiz Buzzer: http://localhost:${port}`); ips.forEach(ip => console.log(`On network: http://${ip}:${port}`));
});
