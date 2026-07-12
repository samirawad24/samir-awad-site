// heroloop.js — "Dream Loop" hero animation.
// A browser mockup plays the story Samir sells: someone searches Google,
// the client's business is the #1 result, it gets clicked, and the business
// thrives (calls, bookings, ads, social, orders). Rotates through three
// client types. Pure DOM/CSS — no libraries.
(function () {
  const root = document.getElementById('dreamLoop');
  if (!root) return;

  const $ = (id) => document.getElementById(id);
  const els = {
    query: $('dlQuery'), queryMini: $('dlQueryMini'),
    url: $('dlUrl'), title: $('dlTitle'), rating: $('dlRating'),
    first: $('dlFirst'), siteName: $('dlSiteName'), gbpName: $('dlGbpName'),
    notifA: $('dlNotifA'), notifB: $('dlNotifB'), cursor: $('dlCursor'),
  };

  const SCENARIOS = [
    {
      query: 'plumber near me orlando',
      url: 'brightflowplumbing.com', title: 'BrightFlow Plumbing — 24/7 Emergency Plumber in Orlando',
      rating: '4.9 (212)', name: 'BrightFlow Plumbing', theme: '#2f7fe0',
      notifA: '\u{1F4DE} New call — (407) 555-0114', notifB: '\u{1F4C5} Booking confirmed — 2:30 PM',
    },
    {
      query: 'best peruvian restaurant near me',
      url: 'casaverdekitchen.com', title: 'Casa Verde — Authentic Peruvian Kitchen · Reserve a Table',
      rating: '4.8 (340)', name: 'Casa Verde', theme: '#2f9e63',
      notifA: '\u{1F37D}\u{FE0F} New reservation — party of 4', notifB: '\u{1F4DE} New call — catering inquiry',
    },
    {
      query: 'car wash membership orlando',
      url: 'splashzonewash.com', title: 'SplashZone Car Wash — Unlimited Monthly Memberships',
      rating: '4.9 (505)', name: 'SplashZone Car Wash', theme: '#7a5cff',
      notifA: '\u{1F4B3} New member — Unlimited Plan', notifB: '\u{1F4C8} 42 sign-ups this week',
    },
  ];

  function apply(s) {
    els.queryMini.textContent = s.query;
    els.url.textContent = s.url;
    els.title.textContent = s.title;
    els.rating.textContent = s.rating;
    els.siteName.textContent = s.name;
    els.gbpName.textContent = s.name;
    els.notifA.textContent = s.notifA;
    els.notifB.textContent = s.notifB;
    root.style.setProperty('--dl-theme', s.theme);
  }

  // Reduced motion: show the money frame (client at #1) statically, no loop.
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    apply(SCENARIOS[0]);
    root.dataset.scene = 'results';
    return;
  }

  // Pause the loop while the hero is off-screen or the tab is hidden.
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.1 }).observe(root);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function gate() { while (!visible || document.hidden) await sleep(350); }

  async function type(text) {
    els.query.textContent = '';
    for (const ch of text) {
      els.query.textContent += ch;
      await sleep(45 + Math.random() * 40);
    }
  }

  function moveCursor(x, y, instant) {
    if (instant) els.cursor.style.transition = 'none';
    els.cursor.style.transform = `translate(${x}px, ${y}px)`;
    if (instant) { void els.cursor.offsetWidth; els.cursor.style.transition = ''; }
  }

  async function run() {
    for (let i = 0; ; i++) {
      const s = SCENARIOS[i % SCENARIOS.length];
      await gate();
      apply(s);

      // 1. type the search
      root.dataset.scene = 'search';
      await sleep(600);
      await type(s.query);
      await sleep(550);

      // 2. results — client is #1; cursor comes in and clicks it
      await gate();
      root.dataset.scene = 'results';
      await sleep(750);
      const body = root.querySelector('.dl-body').getBoundingClientRect();
      const first = els.first.getBoundingClientRect();
      moveCursor(body.width - 40, body.height - 26, true);
      els.cursor.classList.add('on');
      await sleep(80);
      moveCursor(first.left - body.left + first.width * 0.55, first.top - body.top + first.height * 0.62);
      await sleep(950);
      els.first.classList.add('clicked');
      await sleep(170);
      els.first.classList.remove('clicked');
      await sleep(230);
      els.cursor.classList.remove('on');

      // 3. the client's site loads; leads start arriving
      await gate();
      root.dataset.scene = 'site';
      await sleep(550);
      els.notifA.classList.add('on');
      await sleep(750);
      els.notifB.classList.add('on');
      await sleep(1500);
      els.notifA.classList.remove('on');
      els.notifB.classList.remove('on');

      // 4. the rest of the ecosystem: GBP, ads, social, orders
      await gate();
      root.dataset.scene = 'montage';
      await sleep(2700);

      // fade out, next business
      root.dataset.scene = '';
      await sleep(550);
    }
  }

  run();
})();
