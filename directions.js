(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tall = matchMedia('(min-height: 700px)');
  const opening = document.querySelector('.opening');
  const hero = document.querySelector('.hero');
  const map = document.querySelector('.map-scene');
  const videos = [...document.querySelectorAll('video')];
  const clamp = value => Math.max(0, Math.min(1, value));
  const menu = document.querySelector('.menu-toggle');
  menu?.addEventListener('click', () => {
    const expanded = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(expanded));
    document.querySelector('.header').classList.toggle('menu-open', expanded);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu?.getAttribute('aria-expanded') === 'true') {
      menu.click();
      menu.focus();
    }
  });
  document.querySelectorAll('.header nav a').forEach(link => link.addEventListener('click', () => {
    if (menu?.getAttribute('aria-expanded') === 'true') menu.click();
  }));

  function playVideos() {
    for (const video of videos) {
      const source = video.querySelector('source');
      if (!source.getAttribute('src')) {
        source.src = source.dataset.src;
        video.load();
      }
      video.currentTime = 0;
      video.play().catch(() => {});
    }
  }
  document.querySelector('.replay')?.addEventListener('click', playVideos);
  if (!reduced.matches) playVideos();

  const seatPlan = document.querySelector('.seat-plan');
  if (seatPlan) {
    // 20 rows of 45 places, a symbolic hemicycle, not a reservation inventory.
    const seats = [];
    for (let row = 0; row < 20; row++) {
      const radius = 150 + row * 10;
      for (let seat = 0; seat < 45; seat++) {
        const angle = (195 + seat * 150 / 44) * Math.PI / 180;
        const x = 350 + Math.cos(angle) * radius;
        const y = 410 + Math.sin(angle) * radius;
        seats.push(`<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="4" height="6" rx="1" fill="currentColor"/>`);
      }
    }
    seatPlan.innerHTML = `<svg viewBox="0 0 710 470" xmlns="http://www.w3.org/2000/svg">${seats.join('')}</svg>`;
  }

  if (!opening) return;

  function update() {
    const enabled = tall.matches && !reduced.matches;
    document.documentElement.classList.toggle('cinematic', enabled);
    if (!enabled) {
      hero.inert = false;
      map.inert = false;
      map.removeAttribute('data-visible');
      return;
    }
    const distance = opening.offsetHeight - innerHeight;
    const progress = clamp((scrollY - opening.offsetTop) / distance);
    const mapProgress = clamp((progress - .18) / .48);
    opening.style.setProperty('--progress', progress);
    opening.style.setProperty('--map', mapProgress);
    opening.style.setProperty('--fly', clamp(progress / .58));
    map.toggleAttribute('data-visible', true);
    hero.inert = progress > .48;
    map.inert = progress < .48;
  }
  let scheduled = false;
  addEventListener('scroll', () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { update(); scheduled = false; });
  }, { passive: true });
  addEventListener('resize', update);
  reduced.addEventListener('change', () => {
    if (reduced.matches) videos.forEach(video => video.pause());
    update();
  });
  tall.addEventListener('change', update);

  document.querySelectorAll('a[href="#carte"]').forEach(link => {
    link.addEventListener('click', event => {
      if (!document.documentElement.classList.contains('cinematic')) return;
      event.preventDefault();
      const end = opening.offsetTop + opening.offsetHeight - innerHeight;
      scrollTo({ top: end, behavior: 'instant' });
      update();
      document.querySelector('#titre-carte').focus({ preventScroll: true });
      history.replaceState(null, '', '#carte');
    });
  });
  // Keyboard navigation to the next section also makes the full map available.
  hero.addEventListener('keydown', event => {
    const links = [...hero.querySelectorAll('a,button')];
    if (event.key === 'Tab' && !event.shiftKey && event.target === links.at(-1) && document.documentElement.classList.contains('cinematic')) {
      event.preventDefault();
      document.querySelector('.map-invitation').click();
    }
  });
  update();
  function followMapHash() {
    if (location.hash === '#carte' && document.documentElement.classList.contains('cinematic')) {
      document.querySelector('.map-invitation').click();
    }
  }
  addEventListener('hashchange', followMapHash);
  followMapHash();
})();
