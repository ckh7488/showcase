'use strict';
(() => {
  const get = id => document.getElementById(id);
  const fields = ['v1','gain','v2'].map(get);
  const signed = (n,d) => (n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(d);
  const show = n => n>=1e4 || n<.001 ? n.toExponential(3):n.toFixed(3);
  function update(example) {
    get('case').textContent = example?'계산 예시 · 가정값':'입력값 비교 · 정확도 판정 전';
    const [v1,gain,v2] = fields.map(el=>el.valueAsNumber);
    const a = v1/gain, b = v2/50;
    const valid = [v1,gain,v2,a,b,a/b].every(n=>Number.isFinite(n)&&n>0);
    get('pin').hidden=!valid;
    get('i1').textContent = valid?show(a)+' mA':'—';
    get('i2').textContent = valid?show(b)+' mA':'—';
    if (!valid) {
      get('difference').textContent='0보다 큰 유한한 값을 입력하세요.';
      get('ratio').textContent='';
      get('assessment').textContent='신호가 잡음에 묻힌 경우에는 비교를 보류한다.';
      return;
    }
    const dB=20*Math.log10(a/b);
    const pct=100*(a/b-1);
    get('pin').style.left=Math.min(100,Math.max(0,50+12.5*dB))+'%';
    get('difference').textContent='기준 대비 '+signed(dB,2)+' dB';
    get('ratio').textContent=Math.abs(pct)<1e5?signed(pct,1)+' %':'비율 범위 초과';
    get('assessment').textContent=(Math.abs(dB)>4?'표시 범위 초과. ':'')+'음영은 ±2 dB 설계 목표다. 기준 전류 오차를 확인해야 정확도를 판단할 수 있다.';
  }
  fields.forEach(el=>el.addEventListener('input',()=>update(false)));
  get('reset').onclick=()=>{
    fields.forEach(el=>el.value=el.defaultValue);
    update(true);
  };
  update(true);
})();
