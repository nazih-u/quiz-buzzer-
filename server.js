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
    "text": "Which company uses the slogan \"Just Do It\"?",
    "answer": "Nike",
    "ltText": "Kuri įmonė naudoja šūkį „Just Do It“?",
    "ltAnswer": "Nike"
  },
  {
    "text": "Which company was founded by Jeff Bezos?",
    "answer": "Amazon",
    "ltText": "Kurią įmonę įkūrė Jeffas Bezosas?",
    "ltAnswer": "Amazon"
  },
  {
    "text": "What does CEO stand for?",
    "answer": "Chief Executive Officer",
    "ltText": "Ką reiškia santrumpa CEO?",
    "ltAnswer": "Chief Executive Officer – generalinis direktorius"
  },
  {
    "text": "What does B2B stand for?",
    "answer": "Business to Business",
    "ltText": "Ką reiškia B2B?",
    "ltAnswer": "Business to Business – verslas verslui"
  },
  {
    "text": "What do we call the money a business earns after subtracting all its expenses?",
    "answer": "Net Profit",
    "ltText": "Kaip vadinamas pelnas atėmus visas išlaidas?",
    "ltAnswer": "Grynasis pelnas"
  },
  {
    "text": "What is the term for a market dominated by a single seller?",
    "answer": "Monopoly",
    "ltText": "Kaip vadinama rinka, kurioje yra vienas pardavėjas?",
    "ltAnswer": "Monopolija"
  },
  {
    "text": "What are the four Ps of marketing?",
    "answer": "Product, Price, Place, Promotion",
    "ltText": "Kokie yra keturi rinkodaros komplekso elementai (4P)?",
    "ltAnswer": "Produktas, kaina, vieta (paskirstymas), rėmimas"
  },
  {
    "text": "What does SWOT stand for?",
    "answer": "Strengths, Weaknesses, Opportunities, Threats",
    "ltText": "Ką reiškia SWOT (SSGG)?",
    "ltAnswer": "Stiprybės, silpnybės, galimybės, grėsmės"
  },
  {
    "text": "What is the point at which total revenue equals total costs?",
    "answer": "Break-even Point",
    "ltText": "Kaip vadinamas taškas, kai pajamos lygios sąnaudoms?",
    "ltAnswer": "Lūžio taškas"
  },
  {
    "text": "What do we call a privately held startup valued at $1 billion or more?",
    "answer": "Unicorn",
    "ltText": "Kaip vadinamas privatus startuolis, vertas bent milijardo JAV dolerių?",
    "ltAnswer": "Vienaragis"
  },
  {
    "text": "A company sells a product for €100, and its total cost is €60. What is the profit margin?",
    "answer": "40%",
    "ltText": "Prekės kaina 100 €, o visos sąnaudos 60 €. Kokia pelno marža?",
    "ltAnswer": "40 %"
  },
  {
    "text": "An investor pays €50,000 for 10% ownership of a company. What is the implied post-money valuation?",
    "answer": "€500,000",
    "ltText": "Investuotojas moka 50 000 € už 10 % įmonės. Kokia įmonės vertė po investicijos?",
    "ltAnswer": "500 000 €"
  },
  {
    "text": "A company increases its sales by 20% and then experiences a 20% decrease in sales. Are its sales back to the original amount?",
    "answer": "No, sales are 4% lower than the original amount.",
    "ltText": "Pardavimai padidėja 20 %, o tada sumažėja 20 %. Ar jie grįžta į pradinį lygį?",
    "ltAnswer": "Ne, jie 4 % mažesni."
  }
], language:'en', timers:[3,5,10,15], intros:true, intro:false, unlockAt:0, current: 0, started: false, finished: false, winner: null, connected: 0, players: []
};
const clients = new Set();
const players = new Map();
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };

function send(ws, type, data = {}) { if (ws.readyState === 1) ws.send(JSON.stringify({ type, ...data })); }
function broadcast(type, data = {}) { for (const ws of clients) send(ws, type, data); }
state.questions.forEach((q,i)=>q.level=i<4?0:i<8?1:i<12?2:3);
function level(i) { return state.questions[i]?.level ?? 0; }
function prepare(intro=false) { state.winner=null; state.board=false; state.acted=false; state.intro=intro && state.intros; state.unlockAt=state.intro?0:Date.now()+state.timers[level(state.current)]*1000; }
function snapshot() { return { ...state, serverNow:Date.now(), connected: clients.size, players: [...players.values()] }; }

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
      if (!playerId || !players.has(playerId) || !state.started || state.finished || state.board || players.get(playerId).floors<=0 || state.intro || Date.now()<state.unlockAt) return send(ws, "state", snapshot());
      if (!state.winner) { state.winner = { ...players.get(playerId) }; broadcast('buzz', { winner: state.winner }); }
      else send(ws, 'busy', { winner: state.winner });
    }
    if (msg.type === 'join') {
      const id = String(msg.id || '');
      const name = String(msg.name || '').trim().slice(0, 30);
      const key = value => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
      if(state.started && !players.has(id)) return send(ws,'joinError',{message:'Game already started.'});
      if (!id || !name) return send(ws, 'joinError', { message: 'Please enter a team name.' });
      if ((players.has(id) && players.get(id).online && playerId !== id) || [...players.values()].some(p => p.id !== playerId && key(p.name) === key(name))) {
        return send(ws, 'joinError', { message: 'This name already exists. Please choose another name.' });
      }
      if (playerId && playerId !== id) return;
      playerId = id;
      players.set(id, { ...(players.get(id)||{floors:3,built:0,lost:0}), id, name, online:true });
      send(ws, 'joinAccepted', { name });
      broadcast('players', { players: [...players.values()] });
    }
    if (msg.type === 'reset' && !playerId && !state.board && !state.finished) { prepare(state.intro); broadcast('state', snapshot()); }
    if (msg.type === 'home' && !playerId) { state.board=false; state.acted=false; state.intro=false; state.unlockAt=0; state.current = 0; state.started = false; state.finished = false; state.winner = null; broadcast('home'); players.clear(); broadcast('state', snapshot()); }
    if (msg.type === 'language' && !state.started && !playerId) { state.language=msg.language==='lt'?'lt':'en'; broadcast('language',{language:state.language}); }
    if (msg.type === 'settings' && !state.started && !playerId) {
      state.language=msg.language==='lt'?'lt':'en'; state.intros=!!msg.intros;
      if(Array.isArray(msg.timers)&&msg.timers.length===4) state.timers=msg.timers.map(x=>Math.max(0,Math.min(60,Math.round(Number(x)||0))));
      broadcast('state',snapshot());
    }
    if(msg.type==='board' && !playerId && state.started && !state.finished && !state.intro && !state.board){state.board=true;state.acted=!state.winner||!!msg.skip;broadcast('state',snapshot());}
    if(msg.type==='strategy' && !playerId && state.board && !state.acted && !state.finished && state.winner){
      const actor=players.get(state.winner.id), target=players.get(msg.target);
      if(!actor || actor.floors<=0) return;
      if(msg.action==='build'){actor.floors++;actor.built++;}
      else if(msg.action==='destroy' && target && target.id!==actor.id && target.floors>0){target.floors--;target.lost++;}
      else if(msg.action!=='skip') return;
      state.acted=true;
      if(players.size>1 && [...players.values()].filter(p=>p.floors>0).length===1) state.finished=true;
      broadcast('state',snapshot());
    }
    if (msg.type === 'next' && !playerId && !state.finished) {
      if (!state.started) { state.started=true; state.finished=false; prepare(true); }
      else if(state.intro) prepare(false);
      else if(!state.board || !state.acted) return;
      else if(state.current<state.questions.length-1) { const old=level(state.current++); prepare(old!==level(state.current)); }
      else {state.finished=true; state.winner=null; state.board=false; state.acted=false; state.intro=false;}
      broadcast('state',snapshot());
    }
    if (msg.type === 'previous' && !playerId && !state.started) { state.current=Math.max(0,state.current-1); state.started=true; state.finished=false; prepare(false); broadcast('state',snapshot()); }
    if (msg.type === 'setQuestions' && !playerId && !state.started && Array.isArray(msg.questions) && msg.questions.some(q=>q?.text?.trim())) {
      state.questions = msg.questions.filter(q => q && String(q.text).trim()).map(q => ({ text: String(q.text).trim(), answer: String(q.answer || '').trim(), ltText:String(q.ltText||'').trim(), ltAnswer:String(q.ltAnswer||'').trim(), level:Math.max(0,Math.min(3,Number(q.level)||0)) })).sort((a,b)=>a.level-b.level);
      state.board=false; state.acted=false; state.intro=false; state.unlockAt=0; state.current = 0; state.started = false; state.finished = false; state.winner = null; broadcast('state', snapshot());
    }
  });
  ws.on('close', () => { clients.delete(ws); if (playerId && players.has(playerId)) { if(state.started) players.get(playerId).online=false; else players.delete(playerId); } broadcast('presence', { connected: clients.size, players: [...players.values()] }); });
});
server.listen(port, '0.0.0.0', () => {
  let ips = [];
  try { const nets = os.networkInterfaces(); ips = Object.values(nets).flat().filter(x => x && x.family === 'IPv4' && !x.internal).map(x => x.address); } catch { /* بعض البيئات تمنع قراءة واجهات الشبكة */ }
  console.log(`Quiz Buzzer: http://localhost:${port}`); ips.forEach(ip => console.log(`On network: http://${ip}:${port}`));
});
