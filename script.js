/* Samir Awad — site interactions
   Scroll reveal, counters, parallax orbs, format filter,
   direction selector, nav behavior, contact form. */

(function () {
  "use strict";

  var prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Nav: scrolled state, mobile menu, scrollspy ---------- */

  var nav = document.getElementById("nav");
  var navToggle = document.getElementById("navToggle");
  var navLinks = document.getElementById("navLinks");

  function onScrollNav() {
    nav.classList.toggle("scrolled", window.scrollY > 24);
  }
  window.addEventListener("scroll", onScrollNav, { passive: true });
  onScrollNav();

  navToggle.addEventListener("click", function () {
    var open = navLinks.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });

  navLinks.addEventListener("click", function (e) {
    if (e.target.tagName === "A") {
      navLinks.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
    }
  });

  var sections = ["about", "services", "formats", "process", "faq", "contact"];
  var linkMap = {};
  sections.forEach(function (id) {
    var link = navLinks.querySelector('a[href="#' + id + '"]');
    if (link) linkMap[id] = link;
  });

  var spy = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      var link = linkMap[entry.target.id];
      if (!link) return;
      if (entry.isIntersecting) {
        Object.keys(linkMap).forEach(function (k) { linkMap[k].classList.remove("active"); });
        link.classList.add("active");
      }
    });
  }, { rootMargin: "-40% 0px -55% 0px" });

  sections.forEach(function (id) {
    var el = document.getElementById(id);
    if (el) spy.observe(el);
  });

  /* ---------- Scroll reveal (staggered per section) ---------- */

  var revealEls = document.querySelectorAll(".reveal");

  if (prefersReduced) {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  } else {
    var groups = new Map();
    revealEls.forEach(function (el) {
      var parent = el.closest("section") || document.body;
      if (!groups.has(parent)) groups.set(parent, 0);
      if (!el.style.getPropertyValue("--stagger") && !el.classList.contains("delay-2") &&
          !el.classList.contains("delay-3") && !el.classList.contains("delay-4")) {
        var idx = groups.get(parent);
        el.style.setProperty("--stagger", Math.min(idx * 0.08, 0.45) + "s");
        groups.set(parent, idx + 1);
      }
    });

    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });

    revealEls.forEach(function (el) { revealObserver.observe(el); });
  }

  /* ---------- Animated counters ---------- */

  var counters = document.querySelectorAll(".stat-num[data-count]");

  function animateCount(el) {
    var target = parseInt(el.getAttribute("data-count"), 10);
    if (prefersReduced) { el.textContent = target; return; }
    var duration = 1200;
    var start = null;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / duration, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(eased * target);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  var countObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        animateCount(entry.target);
        countObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });

  counters.forEach(function (el) { countObserver.observe(el); });

  /* ---------- Hero parallax orbs (pointer + scroll, transform only) ---------- */

  var orbs = document.querySelectorAll(".orb[data-depth]");
  var hero = document.querySelector(".hero");

  if (!prefersReduced && orbs.length && window.matchMedia("(pointer: fine)").matches) {
    var mx = 0, my = 0, ticking = false;

    hero.addEventListener("pointermove", function (e) {
      var r = hero.getBoundingClientRect();
      mx = e.clientX - r.width / 2;
      my = e.clientY - r.height / 2;
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(function () {
          orbs.forEach(function (orb) {
            var d = parseFloat(orb.getAttribute("data-depth"));
            orb.style.translate = (mx * d) + "px " + (my * d) + "px";
          });
          ticking = false;
        });
      }
    });
  }

  /* ---------- Format gallery filter ---------- */

  var filterBtns = document.querySelectorAll(".filter-btn");
  var formatCards = document.querySelectorAll(".format-card");

  filterBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      filterBtns.forEach(function (b) { b.classList.remove("active"); });
      btn.classList.add("active");
      var filter = btn.getAttribute("data-filter");

      formatCards.forEach(function (card) {
        var cats = card.getAttribute("data-cat").split(" ");
        var show = filter === "all" || cats.indexOf(filter) !== -1;
        card.classList.toggle("hidden", !show);
        if (show) {
          card.classList.remove("in");
          void card.offsetWidth; /* restart reveal transition */
          card.classList.add("in");
        }
      });
    });
  });

  /* ---------- Direction selector ---------- */

  var recommendations = {
    service:  {
      found:   { title: "Local Service Site + Local SEO", body: "A fast site with your services, service areas, and reviews, structured so Google understands what you do and where you do it.", items: ["Google Business Profile alignment", "Location + service keywords built into the structure", "Click-to-call everywhere it matters"] },
      convert: { title: "Local Service Site + Conversion Focus", body: "Each section pushes toward one action: contacting you. Trust signals up top, friction stripped out of the request flow.", items: ["Above-the-fold call and quote buttons", "Reviews and guarantees placed where doubts happen", "A simple quote form people finish"] },
      brand:   { title: "Local Service Brand Refresh", body: "A clean, modern presence that makes your business look as professional as the work you already do.", items: ["Modern design matched to your brand colors", "Real photos over stock imagery", "Consistent look from Google listing to website"] }
    },
    food: {
      found:   { title: "Restaurant Site + Local Search Setup", body: "When someone nearby searches for what you serve, you show up with menu, hours, and photos ready.", items: ["Menu structured for Google, not PDFs", "Hours, location, and dishes marked up for search", "Photos that make the decision for them"] },
      convert: { title: "Restaurant Site + Orders & Reservations", body: "Turn hungry visitors into seated tables and orders with a path that takes seconds, not minutes.", items: ["One-tap ordering or reservation flow", "Menu highlights above the fold", "Directions and hours always one tap away"] },
      brand:   { title: "Restaurant Brand Experience", body: "A site that feels like your dining room: warm, personal, yours.", items: ["Design built around your food photography", "Story and atmosphere woven into the page", "Consistent brand from menu to social links"] }
    },
    auto: {
      found:   { title: "Automotive Site + Local SEO", body: "Car washes, detailing, rentals: customers search locally. This format puts you in those results.", items: ["Service + area pages that rank", "Pricing tiers Google can read", "Review strategy tied to your listing"] },
      convert: { title: "Automotive Site + Booking Focus", body: "From visit to booked appointment in as few taps as possible, with pricing that sells the upgrade.", items: ["Clear pricing tiers with a featured option", "Booking or contact flow above the fold", "Before/after visuals that prove the result"] },
      brand:   { title: "Automotive Brand Upgrade", body: "A sharp, modern site that matches the quality of your work, because customers judge both.", items: ["Bold visual design with real work photos", "Clean pricing and service presentation", "Mobile-first, since that's where customers are"] }
    },
    personal: {
      found:   { title: "Personal Brand Site + Search Presence", body: "When someone Googles your name, you control what they find: one polished page that says it all.", items: ["Name-based SEO and schema markup", "Bio, work, and contact in one scroll", "Social profiles connected and consistent"] },
      convert: { title: "Personal Brand Site + Lead Capture", body: "Turn profile visits into booked calls and inquiries with a page built around one clear ask.", items: ["A single, obvious call to action", "Proof and credibility placed before the ask", "Contact flow that takes under a minute"] },
      brand:   { title: "Personal Brand Statement Piece", body: "A site memorable enough that people mention it. That's the point.", items: ["Distinct design that fits your personality", "Professional photography direction", "A page that works as your digital business card"] }
    }
  };

  var bizPills = document.querySelectorAll("#bizPills .pill");
  var goalPills = document.querySelectorAll("#goalPills .pill");
  var resultBox = document.getElementById("selectorResult");
  var resultTitle = document.getElementById("resultTitle");
  var resultBody = document.getElementById("resultBody");
  var resultList = document.getElementById("resultList");

  var currentBiz = "service";
  var currentGoal = "found";

  function renderResult() {
    var rec = recommendations[currentBiz][currentGoal];
    resultTitle.textContent = rec.title;
    resultBody.textContent = rec.body;
    resultList.innerHTML = "";
    rec.items.forEach(function (item) {
      var li = document.createElement("li");
      li.textContent = item;
      resultList.appendChild(li);
    });
    resultBox.classList.remove("swap");
    void resultBox.offsetWidth;
    resultBox.classList.add("swap");
  }

  function wirePills(pills, attr, setter) {
    pills.forEach(function (pill) {
      pill.addEventListener("click", function () {
        pills.forEach(function (p) { p.classList.remove("active"); });
        pill.classList.add("active");
        setter(pill.getAttribute(attr));
        renderResult();
      });
    });
  }

  wirePills(bizPills, "data-biz", function (v) { currentBiz = v; });
  wirePills(goalPills, "data-goal", function (v) { currentGoal = v; });

  /* "Start with this direction" → prefill the contact form */

  var bizToFormType = {
    service: "Local service business",
    food: "Restaurant / food",
    auto: "Automotive",
    personal: "Personal brand"
  };
  var goalToText = {
    found: "get found on Google",
    convert: "more calls and bookings",
    brand: "a more professional look"
  };

  var resultCta = document.getElementById("resultCta");
  if (resultCta) {
    resultCta.addEventListener("click", function () {
      var rec = recommendations[currentBiz][currentGoal];
      var typeSelect = document.getElementById("fType");
      var goalField = document.getElementById("fGoal");
      if (typeSelect) typeSelect.value = bizToFormType[currentBiz];
      if (goalField) {
        goalField.value = 'I\'m interested in the "' + rec.title + '" direction. Main goal: ' + goalToText[currentGoal] + ".";
      }
    });
  }

  /* ---------- FAQ accordion: opening one closes the others ---------- */

  var faqItems = document.querySelectorAll(".faq-item");
  faqItems.forEach(function (item) {
    item.addEventListener("toggle", function () {
      if (!item.open) return;
      faqItems.forEach(function (other) {
        if (other !== item) other.open = false;
      });
    });
  });

  /* ---------- Contact form (mailto handoff; swap for Formspree/Netlify later) ---------- */

  var form = document.getElementById("contactForm");
  var status = document.getElementById("formStatus");

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    status.classList.remove("error");

    var fields = form.querySelectorAll("input, select, textarea");
    var valid = true;
    fields.forEach(function (f) {
      var wrap = f.closest(".field");
      var ok = f.checkValidity();
      wrap.classList.toggle("invalid", !ok);
      if (!ok && valid) { f.focus(); valid = false; }
    });

    if (!valid) {
      status.textContent = "Please fill in every field with a valid value.";
      status.classList.add("error");
      return;
    }

    var name = document.getElementById("fName").value.trim();
    var email = document.getElementById("fEmail").value.trim();
    var type = document.getElementById("fType").value;
    var goal = document.getElementById("fGoal").value.trim();

    var subject = "Website inquiry from " + name + " (" + type + ")";
    var body = "Name: " + name + "\nEmail: " + email + "\nBusiness type: " + type + "\n\nGoal:\n" + goal;

    window.location.href = "mailto:samirawad24@gmail.com" +
      "?subject=" + encodeURIComponent(subject) +
      "&body=" + encodeURIComponent(body);

    status.textContent = "Opening your email app — hit send and I'll get back to you.";
  });

  form.addEventListener("input", function (e) {
    var wrap = e.target.closest(".field");
    if (wrap && wrap.classList.contains("invalid") && e.target.checkValidity()) {
      wrap.classList.remove("invalid");
    }
  });

  /* ---------- Footer year ---------- */

  document.getElementById("year").textContent = new Date().getFullYear();
})();
