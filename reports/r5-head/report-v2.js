(() => {
  const get = selector => document.querySelector(selector);

  function selection(selector, show) {
    const group = get(selector);
    const links = [...group.querySelectorAll('a')];
    function select(index) {
      const link = links[index];
      if (!link) return;
      links.forEach(item => item.removeAttribute('aria-current'));
      link.setAttribute('aria-current', 'true');
      show(link, index, links.length);
    }
    const current = () => links.findIndex(item => item.hasAttribute('aria-current'));
    group.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      select(links.indexOf(link));
    });
    group.addEventListener('keydown', event => {
      const delta = {ArrowLeft:-1, ArrowUp:-1, ArrowRight:1, ArrowDown:1}[event.key];
      if (!delta) return;
      event.preventDefault();
      const next = (links.indexOf(event.target.closest('a')) + delta + links.length) % links.length;
      select(next);
      links[next].focus({preventScroll:true});
    });
    return delta => select(current()+delta);
  }

  function image(id, link, label) {
    const img = get(id);
    img.closest('a').href = link.href;
    img.src = link.href;
    img.alt = label;
  }

  selection('.angles', link => {
    const title = link.getAttribute('aria-label');
    image('#exhibit-image', link, title + '에서 본 R5 V2 CAD 조립체');
    get('#exhibit-caption').textContent = title;
  });

  const video = get('.cinema video');
  selection('.choices', link => {
    const name = link.querySelector('span').textContent;
    get('#clip-title').textContent = name;
    get('#clip-info').textContent = link.dataset.info;
    video.setAttribute('aria-label', name + ' 시뮬레이션');
    if (video.src !== link.href) {
      video.pause();
      video.removeAttribute('poster');
      video.src = link.href;
    }
    video.play().catch(() => { /* Browser controls remain available for manual playback. */ });
  });

  selection('.plates', link => {
    const name = link.querySelector('b').textContent + ' · ' + link.querySelector('span').firstChild.textContent;
    image('#plate-image', link, name + ' 첫 층 경로');
    get('#plate-title').textContent = name;
    get('#plate-info').textContent = link.dataset.info;
  });

  const previous = get('[data-move="-1"]');
  const next = get('[data-move="1"]');
  const move = selection('.step-map', (link, index, count) => {
    const title = link.dataset.title;
    image('#step-image', link, title);
    get('#step-title').textContent = link.querySelector('b').textContent + ' · ' + title;
    get('#step-info').textContent = link.dataset.info;
    get('#step-count').textContent = (index + 1) + ' / ' + count;
    previous.disabled = index === 0;
    next.disabled = index === count - 1;
    get('.sequence').classList.toggle('hold', index >= 9);
  });
  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
})();
