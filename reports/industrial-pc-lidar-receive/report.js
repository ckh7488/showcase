'use strict';

const symptomDemo = document.getElementById('symptom-demo');
const symptomReplay = document.getElementById('symptom-replay');

symptomReplay.addEventListener('click', () => {
  symptomDemo.classList.remove('is-replaying');
  void symptomDemo.offsetWidth;
  symptomDemo.classList.add('is-replaying');
});
symptomReplay.hidden = false;

// The burst rows from evidence/timing.csv in nanoseconds. Keep local file previews usable offline.
const burst = [
  [1559370, 97158600], [3126210, 97240900], [4699968, 97264100], [6243577, 97289500],
  [7814485, 97308100], [9378359, 97324500], [10939481, 97340200], [12493686, 97367300],
  [14062756, 97385500], [15626379, 97419200], [17187573, 97436800], [18753956, 97453300],
  [20323205, 97467500], [21882652, 97493800], [23434895, 97506600], [25007090, 97519200],
  [26571180, 97539700], [28144712, 97559400], [29708517, 97588200], [31277659, 97602200],
  [32839154, 97623600], [34407940, 97650700], [35979082, 97668700], [37546240, 97699800],
  [39102389, 97713300], [40671824, 97726600], [42236045, 97741800], [43809581, 97761000],
  [45372472, 97773500], [46937808, 97789400], [48499460, 97803000], [50076010, 97826600],
  [51625554, 97839300], [53195015, 97868200], [54761967, 97897000], [56327513, 97911200],
  [57875599, 97923500]
];
const times = burst.map(row=>row.map((ns,column)=>(ns-burst[0][column])/1e6));
const traces = [...document.querySelectorAll('.trace')];
const range = document.getElementById('packet');
const zoom = document.getElementById('pc-zoom');
const readout = document.getElementById('packet-readout');
const scales = [60,60];

function drawTrace(row) {
  const track = traces[row].querySelector('.track');
  const end = scales[row];
  const offset = value => (value/end * 100) + '%';
  const extent = document.createElement('div');
  extent.className = 'extent';
  extent.style.width = offset(times.at(-1)[row]);
  track.replaceChildren(extent);
  for (let i=0; i<=4; i++) {
    const tick = document.createElement('span');
    tick.className='axis-tick';
    tick.style.left = (i*25)+'%';
    tick.textContent = Number((end*i/4).toFixed(1)) + (i===4 ? ' ms' : '');
    track.append(tick);
  }
  times.forEach(values=>{
    const mark = document.createElement('i');
    mark.style.left = offset(values[row]);
    track.append(mark);
  });
}

function selectPacket() {
  const i=Number(range.value)-1;
  document.getElementById('ordinal').textContent=range.value+' / '+times.length;
  traces.forEach(trace=>{
    trace.querySelectorAll('i').forEach((mark,j)=>mark.classList.toggle('picked',i===j));
  });
  readout.textContent='측정 +'+times[i][0].toFixed(6)+' ms  ·  읽기 +'+times[i][1].toFixed(4)+' ms';
  range.setAttribute('aria-valuetext',range.value+'번째 패킷, '+readout.textContent);
}

traces.forEach((trace,row)=>{
  drawTrace(row);
  const track=trace.querySelector('.track');
  function pick(e) {
    const rect=track.getBoundingClientRect();
    const target=(e.clientX-rect.left)/rect.width*scales[row];
    const nearest=times.reduce((best,v,j)=>
      Math.abs(v[row]-target)<Math.abs(times[best][row]-target)?j:best,0);
    range.value=nearest+1;
    selectPacket();
  }
  track.addEventListener('pointerdown',pick);
  track.addEventListener('pointermove',e=>{if(e.buttons===1) pick(e)});
});
zoom.addEventListener('click',()=>{
  const expand = zoom.getAttribute('aria-pressed')!=='true';
  zoom.setAttribute('aria-pressed',String(expand));
  zoom.textContent = expand?'같은 눈금으로 복귀':'PC 구간 확대';
  scales[1]=expand ? 0.8 : 60;
  document.getElementById('zoom-note').textContent=expand?'PC 줄만 0~0.8 ms로 확대':'두 줄 모두 0~60 ms';
  drawTrace(1);
  selectPacket();
});
range.max=times.length;
range.addEventListener('input',selectPacket);
selectPacket();
document.querySelector('.packet-selector').hidden=false;
document.querySelector('.trace-tools').hidden=false;
