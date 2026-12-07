const exhibitImage = document.querySelector('#exhibit-image');
const exhibitCaption = document.querySelector('#exhibit-caption');
const angles = document.querySelector('.angles');

angles.addEventListener('click', (event) => {
  const link = event.target.closest('a');
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return;
  }

  event.preventDefault();
  const name = link.querySelector('span').textContent;
  angles.querySelector('[aria-current="true"]').removeAttribute('aria-current');
  link.setAttribute('aria-current', 'true');
  exhibitImage.src = link.href;
  exhibitImage.alt = `${name}에서 본 R5 V2 해골 로봇`;
  exhibitCaption.textContent = name;
});
