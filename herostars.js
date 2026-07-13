/* Hero starfield — twinkling stars with constellation lines near the cursor.
   Lightweight canvas; respects prefers-reduced-motion; pauses when hero is offscreen. */

(function () {
  "use strict";

  var canvas = document.getElementById("heroStars");
  if (!canvas) return;

  var ctx = canvas.getContext("2d");
  var hero = canvas.closest(".hero");
  var prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var COLORS = [
    "255,255,255", "255,255,255", "255,255,255", "255,255,255", // mostly white
    "155,178,255", // soft blue (brand)
    "126,226,201"  // soft mint (brand)
  ];
  var LINK_RADIUS = 130;   // cursor radius that wakes constellation lines
  var LINK_DIST = 110;     // max distance between two linked stars

  var stars = [];
  var w = 0, h = 0, dpr = 1;
  var mouse = { x: -9999, y: -9999 };
  var running = false, rafId = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
    if (!running) draw(performance.now());
  }

  function seed() {
    var count = Math.min(180, Math.floor((w * h) / 9000));
    stars = [];
    for (var i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.5 + Math.random() * 1.2,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        base: 0.25 + Math.random() * 0.55,       // base opacity
        phase: Math.random() * Math.PI * 2,       // twinkle offset
        speed: 0.4 + Math.random() * 0.9,         // twinkle speed
        vx: (Math.random() - 0.5) * 0.04,         // slow drift
        vy: (Math.random() - 0.5) * 0.03
      });
    }
  }

  function draw(t) {
    ctx.clearRect(0, 0, w, h);
    var i, s;

    for (i = 0; i < stars.length; i++) {
      s = stars[i];

      if (!prefersReduced) {
        s.x += s.vx; s.y += s.vy;
        if (s.x < -2) s.x = w + 2; else if (s.x > w + 2) s.x = -2;
        if (s.y < -2) s.y = h + 2; else if (s.y > h + 2) s.y = -2;
      }

      var tw = prefersReduced ? 1 : 0.65 + 0.35 * Math.sin(t / 1000 * s.speed + s.phase);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(" + s.color + "," + (s.base * tw).toFixed(3) + ")";
      ctx.fill();
    }

    // constellation lines between stars near the cursor
    if (!prefersReduced && mouse.x > -999) {
      var near = [];
      for (i = 0; i < stars.length; i++) {
        s = stars[i];
        var dx = s.x - mouse.x, dy = s.y - mouse.y;
        if (dx * dx + dy * dy < LINK_RADIUS * LINK_RADIUS) near.push(s);
      }
      for (i = 0; i < near.length; i++) {
        for (var j = i + 1; j < near.length; j++) {
          var ddx = near[i].x - near[j].x, ddy = near[i].y - near[j].y;
          var d2 = ddx * ddx + ddy * ddy;
          if (d2 < LINK_DIST * LINK_DIST) {
            var a = (1 - Math.sqrt(d2) / LINK_DIST) * 0.35;
            ctx.beginPath();
            ctx.moveTo(near[i].x, near[i].y);
            ctx.lineTo(near[j].x, near[j].y);
            ctx.strokeStyle = "rgba(155,178,255," + a.toFixed(3) + ")";
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
    }
  }

  function loop(t) {
    draw(t);
    rafId = requestAnimationFrame(loop);
  }

  function start() {
    if (running || prefersReduced) return;
    running = true;
    rafId = requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(rafId);
  }

  hero.addEventListener("pointermove", function (e) {
    var r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
  });
  hero.addEventListener("pointerleave", function () {
    mouse.x = -9999; mouse.y = -9999;
  });

  // only animate while the hero is on screen and the tab is visible
  var visible = true;
  new IntersectionObserver(function (entries) {
    visible = entries[0].isIntersecting;
    if (visible && !document.hidden) start(); else stop();
  }, { threshold: 0 }).observe(hero);

  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && visible) start(); else stop();
  });

  window.addEventListener("resize", resize);
  resize();
  start();
})();
