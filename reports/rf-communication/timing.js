'use strict';
// Display the two intervals independently. The clocks have no shared zero.
const events = {
  oct20: ['97.1586','1.559370',document.querySelector('#observation').textContent],
  oct30: ['107.15','1.556','수신 기록에는 패킷 5개가 빠진 장면이 하나 있었습니다. 위 두 패킷이 그 5개의 바로 앞뒤였는지는 확인되지 않았습니다.'],
  nov5: ['72.902','1.557','오전 9시 55분 수신 상태를 표시하는 프로그램이 멎은 듯 보였습니다. 이때 보존된 1,435개 장면은 모두 패킷이 온전했습니다.']
};
const buttons = document.querySelectorAll('[data-event]');
function selectEvent(id) {
  const [pc,device,observation] = events[id];
  for (const button of buttons) button.setAttribute('aria-pressed',String(button.dataset.event===id));
  for (const [key,ms] of Object.entries({pc,device})) {
    document.getElementById(key).textContent=ms+' ms';
    document.getElementById(key+'Bar').style.width=(Number(ms)/110*100)+'%';
  }
  document.querySelector('#observation').textContent=observation;
}
for (const button of buttons) button.addEventListener('click',()=>selectEvent(button.dataset.event));
document.getElementById('compareOct30').onclick=()=>selectEvent('oct30');
selectEvent(location.hash==='#reception'?'oct30':'oct20');
