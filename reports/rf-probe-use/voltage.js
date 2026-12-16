'use strict';
// Integrate each saved mean power spectrum before taking its square root.
// The 125 kHz grid includes 1 MHz and each integer upper bound.
async function bands(file){
  const response=await fetch(file);
  if(!response.ok)throw Error(file);
  const rows=(await response.text()).trim().split(/\r?\n/).slice(1)
    .map(s=>s.split(',').map(Number)).filter(row=>row[0]>=1e6);
  const result=new Map(), power=[0,0];
  if(rows[0][0]!==1e6)throw Error('Missing lower limit');
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i];
    for(let col=1;col<=2;col++)power[col-1]+=(b[0]-a[0])*(a[col]+b[col])/2;
    if(b[0]%1e6===0) result.set(b[0]/1e6,power.map(p=>1000*Math.sqrt(p)));
  }
  if(result.size!==149)throw Error('Incomplete band');
  return result;
}

Promise.all([bands('sensor_psd.csv'),bands('motor_psd.csv')]).then(data=>{
  const slider=document.getElementById('limit');
  const trials=document.querySelectorAll('.trial');
  function display(){
    const end=Number(slider.value);
    document.getElementById('end').textContent=end+' MHz';
    document.getElementById('band').textContent='1–'+end+' MHz';
    slider.setAttribute('aria-valuetext',end+' MHz');
    trials.forEach((trial,i)=>{
      const volts=data[i].get(end);
      trial.querySelectorAll('.bars div').forEach((bar,j)=>{
        bar.querySelector('i').style.setProperty('--v',volts[j]*100+'%');
        bar.querySelector('b').textContent=volts[j].toFixed(5);
      });
      const dB=20*Math.log10(volts[1]/volts[0]);
      trial.querySelector('.delta').textContent=(dB<0?'−':'+')+Math.abs(dB).toFixed(2)+' dB';
    });
  }
  slider.addEventListener('input',display);
  document.getElementById('reset').onclick=()=>{slider.value=150;display()};
  display();
  document.querySelector('.band-control').hidden=false;
}).catch(()=>{document.getElementById('band').textContent='1–150 MHz · 대역 변경 불가'});
