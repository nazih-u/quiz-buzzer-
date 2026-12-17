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
  {
    "text": "What does CEO stand for?",
    "answer": "Chief Executive Officer"
  },
  {
    "text": "Which company uses the slogan \"Just Do It\"?",
    "answer": "Nike"
  },
  {
    "text": "What does B2B stand for?",
    "answer": "Business to Business"
  },
  {
    "text": "What do we call the money a business earns after subtracting all its expenses?",
    "answer": "Net Profit"
  },
  {
    "text": "What are the four Ps of marketing?",
    "answer": "Product, Price, Place, Promotion"
  },
  {
    "text": "Which company was founded by Jeff Bezos?",
    "answer": "Amazon"
  },
  {
    "text": "What does SWOT stand for?",
    "answer": "Strengths, Weaknesses, Opportunities, Threats"
  },
  {
    "text": "A company sells a product for €100, and its total cost is €60. What is the profit margin?",
    "answer": "40%"
  },
  {
    "text": "What is the term for a market dominated by a single seller?",
    "answer": "Monopoly"
  },
  {
    "text": "What do we call a privately held startup valued at $1 billion or more?",
    "answer": "Unicorn"
  },
  {
    "text": "What is the point at which total revenue equals total costs?",
    "answer": "Break-even Point"
  },
  {
    "text": "An investor pays €50,000 for 10% ownership of a company. What is the implied post-money valuation?",
    "answer": "€500,000"
  },
  {
    "text": "A company increases its sales by 20% and then experiences a 20% decrease in sales. Are its sales back to the original amount?",
    "answer": "No, sales are 4% lower than the original amount."
  }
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
      if (!playerId || !players.has(playerId)) return;
      if (!state.winner) { state.winner = { ...players.get(playerId) }; broadcast('buzz', { winner: state.winner }); }
      else send(ws, 'busy', { winner: state.winner });
    }
    if (msg.type === 'join') {
      const id = String(msg.id || '');
      const name = String(msg.name || '').trim().slice(0, 30);
      const key = value => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
      if (!id || !name) return send(ws, 'joinError', { message: 'Please enter a team name.' });
      if ((players.has(id) && playerId !== id) || [...players.values()].some(p => p.id !== playerId && key(p.name) === key(name))) {
        return send(ws, 'joinError', { message: 'This name already exists. Please choose another name.' });
      }
      if (playerId && playerId !== id) return;
      playerId = id;
      players.set(id, { id, name });
      send(ws, 'joinAccepted', { name });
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
