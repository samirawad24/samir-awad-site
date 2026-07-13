/* anime.js v4 demo layer — effects the CSS reveal system can't do.
   1. Hero title: word-by-word staggered rise with rotation
   2. Service icons: SVG line-drawing + pop-in stagger on scroll
   3. Format filter: springy card re-entry stagger
   4. Buttons: elastic hover spring */

import { animate, stagger, svg } from "https://cdn.jsdelivr.net/npm/animejs/+esm";

var prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (prefersReduced) {
  document.documentElement.classList.remove("anime-enabled");
} else {

  /* ---------- 1. Hero title: split words, staggered rise ---------- */

  function splitWords(root) {
    var spans = [];
    Array.prototype.slice.call(root.childNodes).forEach(function (node) {
      if (node.nodeType === Node.TEXT_NODE) {
        var frag = document.createDocumentFragment();
        node.textContent.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          var w = document.createElement("span");
          w.className = "anime-word";
          w.textContent = part;
          frag.appendChild(w);
          spans.push(w);
        });
        root.replaceChild(frag, node);
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        spans = spans.concat(splitWords(node));
      }
    });
    return spans;
  }

  var words = [];
  document.querySelectorAll(".hero-title .line").forEach(function (line) {
    words = words.concat(splitWords(line));
  });

  animate(words, {
    translateY: ["1.2em", "0em"],
    rotate: ["8deg", "0deg"],
    opacity: [0, 1],
    delay: stagger(70, { start: 150 }),
    duration: 900,
    ease: "outExpo"
  });

  /* ---------- 2. Service icons: SVG draw + pop, staggered on scroll ---------- */

  var servicesSection = document.getElementById("services");
  var icons = document.querySelectorAll(".service-icon svg");

  if (servicesSection && icons.length) {
    var iconsPlayed = false;
    var iconObserver = new IntersectionObserver(function (entries) {
      if (iconsPlayed || !entries[0].isIntersecting) return;
      iconsPlayed = true;
      iconObserver.disconnect();

      animate(icons, {
        scale: [0.4, 1],
        rotate: ["-30deg", "0deg"],
        opacity: [0, 1],
        delay: stagger(90),
        duration: 700,
        ease: "outBack(2)"
      });

      try {
        var drawables = svg.createDrawable(".service-icon svg path, .service-icon svg circle");
        animate(drawables, {
          draw: ["0 0", "0 1"],
          delay: stagger(60),
          duration: 1100,
          ease: "inOutQuad"
        });
      } catch (e) { /* draw effect is a bonus; pop-in already ran */ }
    }, { threshold: 0.25 });
    iconObserver.observe(servicesSection);
  }

  /* ---------- 3. Format filter: springy re-entry stagger ---------- */

  document.querySelectorAll(".filter-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var visible = document.querySelectorAll(".format-card:not(.hidden)");
      animate(visible, {
        scale: [0.85, 1],
        opacity: [0, 1],
        translateY: [24, 0],
        delay: stagger(70),
        duration: 600,
        ease: "outBack(1.4)"
      });
    });
  });

  /* ---------- 4. Buttons: elastic hover spring ---------- */

  document.querySelectorAll(".btn").forEach(function (btn) {
    btn.addEventListener("mouseenter", function () {
      animate(btn, { scale: 1.06, duration: 600, ease: "outElastic(1, 0.5)" });
    });
    btn.addEventListener("mouseleave", function () {
      animate(btn, { scale: 1, duration: 500, ease: "outElastic(1, 0.6)" });
    });
  });
}
