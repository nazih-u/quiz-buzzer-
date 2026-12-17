(() => {
 const words = {'Leave the game?':'Išeiti iš žaidimo?','Returning home will reset the game and disconnect all teams.':'Grįžus į pradžią žaidimas bus atkurtas ir visos komandos atjungtos.','Continue game':'Tęsti žaidimą','Leave game':'Išeiti iš žaidimo','Connection lost. Reload to reconnect.':'Ryšys nutrūko. Įkelkite puslapį iš naujo.','Connecting…':'Jungiamasi…','Please enter a team name.':'Įveskite komandos pavadinimą.','Joining…':'Prisijungiama…'};
 const t = s => document.documentElement.lang === 'lt' ? words[s] || s : s;
 const home = document.getElementById('homeBtn');
 if(home && typeof state !== 'undefined') {
  const original = home.onclick;
  const dialog = document.createElement('dialog'); dialog.className='ux-dialog'; dialog.setAttribute('aria-labelledby','ux-title'); dialog.setAttribute('aria-describedby','ux-description');
  dialog.innerHTML='<form method="dialog"><h2 id="ux-title"></h2><p id="ux-description"></p><div class="ux-actions"><button value="cancel" class="primary" autofocus></button><button value="leave" class="ux-danger"></button></div></form>';
  document.body.append(dialog);
  home.onclick = () => { if(!state.started && !state.intro && !state.finished && !(state.players||[]).length) return original(); dialog.returnValue='cancel'; dialog.querySelector('h2').textContent=t('Leave the game?'); dialog.querySelector('p').textContent=t('Returning home will reset the game and disconnect all teams.'); dialog.querySelector('[value=cancel]').textContent=t('Continue game'); dialog.querySelector('[value=leave]').textContent=t('Leave game'); dialog.showModal(); };
  dialog.addEventListener('close',()=>{if(dialog.returnValue==='leave') original(); else home.focus();});
 }
 const ws = typeof buzzSocket !== 'undefined' ? buzzSocket : typeof socket !== 'undefined' ? socket : null;
 if(ws){const notice=document.createElement('div');notice.className='ux-connection';notice.setAttribute('role','status');document.body.append(notice);const update=()=>{notice.hidden=ws.readyState===1;notice.textContent=t(ws.readyState===0?'Connecting…':'Connection lost. Reload to reconnect.');};document.addEventListener('battlelanguage',update);ws.addEventListener('open',update);ws.addEventListener('close',update);ws.addEventListener('error',update);update();}
 const input=document.getElementById('nameInput'), join=document.getElementById('joinBtn');
 if(input&&join){const original=join.onclick;join.onclick=()=>{if(!input.value.trim()){document.getElementById('joinError').textContent=t('Please enter a team name.');input.focus();return;}original();};input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!join.disabled){e.preventDefault();join.click();}});input.addEventListener('input',()=>{document.getElementById('joinError').textContent='';});input.setAttribute('aria-label','Team name');}
})();
