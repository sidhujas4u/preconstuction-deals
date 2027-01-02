// Preconstruction Deals — project listings rendered from projects.json,
// city/type filter (projects.html) and project detail rendering (project.html).
// No dependencies. projects.json may be a bare array or {"projects": [...]} —
// Decap CMS writes the {"projects": [...]} shape.
(function () {
  "use strict";
  var params = new URLSearchParams(window.location.search);

  // Project-count rule (Jas, 2026-12-26): visible counts auto-update from
  // projects.json whenever projects are added/removed. Static meta/schema
  // wording must be updated to the same number in the same deploy.
  if (document.querySelector("[data-project-count]")) {
    fetch("projects.json").then(function(r){return r.json();}).then(function(d){
      var n=(Array.isArray(d)?d:(d.projects||[])).length;
      if(n) document.querySelectorAll("[data-project-count]").forEach(function(el){el.textContent=n;});
    }).catch(function(){});
  }

  function money(n) { return "$" + n.toLocaleString("en-CA"); }

  function priceLabel(p) {
    if (p.priceFrom != null && p.priceTo != null) return "From " + money(p.priceFrom) + " \u2013 " + money(p.priceTo);
    if (p.priceFrom != null) return "From " + money(p.priceFrom);
    return p.priceText || "";
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // Paths are stored as "images/..." by the site and "/images/..." by the CMS;
  // the site is served from the domain root, so both work — normalise to one.
  function normPath(src) {
    src = String(src || "");
    return src.charAt(0) === "/" ? src.slice(1) : src;
  }

  function fmtRange(s) {
    // "1235-2390" -> "1,235–2,390"; "2-3" -> "2–3"; "2.5" stays "2.5".
    return String(s).split("-").map(function (part) {
      var n = Number(part);
      return isNaN(n) ? part : n.toLocaleString("en-CA");
    }).join("–");
  }

  function specsText(p) {
    var parts = [];
    if (p.beds) parts.push(fmtRange(p.beds) + " Beds");
    if (p.baths) parts.push(fmtRange(p.baths) + " Baths");
    if (p.sqft) parts.push(fmtRange(p.sqft) + " sq ft");
    return parts.join(" · ");
  }

  // Minimal-info thumbnails (Jas, 2026-12-22): before lead-gate submit a
  // card/slide shows only cover, type, city and starting price. Project and
  // builder names, specs and details reveal only after submit. Sales-office
  // location is never shown anywhere.
  function unlocked() {
    try { return !!window.localStorage.getItem(typeof GATE_KEY !== "undefined" ? GATE_KEY : ""); }
    catch (e) { return false; }
  }
  function cardHtml(p) {
    var price = priceLabel(p);
    if (!unlocked()) {
      return (
        '<article class="card" data-city="' + esc(p.city) + '" data-type="' + esc(p.type) + '">' +
          '<a class="card-img" href="project.html?id=' + esc(p.slug) + '" tabindex="-1" aria-hidden="true"><img src="' + esc(normPath(p.cover)) + '" alt="' + esc(p.type) + " project in " + esc(p.city) + '" loading="lazy"></a>' +
          '<div class="card-body">' +
            '<p class="card-meta"><span class="badge">' + esc(p.type) + '</span><span class="card-city">' + esc(p.city) + "</span></p>" +
            '<h3><a href="project.html?id=' + esc(p.slug) + '">' + esc(p.type) + " in " + esc(p.city) + "</a></h3>" +
            (price ? '<p class="card-price">' + esc(price) + "</p>" : "") +
            '<p><a class="card-link" href="project.html?id=' + esc(p.slug) + '">Unlock full details \u2192</a></p>' +
          "</div>" +
        "</article>"
      );
    }
    var specs = specsText(p);
    return (
      '<article class="card" data-city="' + esc(p.city) + '" data-type="' + esc(p.type) + '">' +
        '<a class="card-img" href="project.html?id=' + esc(p.slug) + '" tabindex="-1" aria-hidden="true"><img src="' + esc(normPath(p.cover)) + '" alt="' + esc(p.name) + " in " + esc(p.city) + '" loading="lazy"></a>' +
        '<div class="card-body">' +
          '<p class="card-meta"><span class="badge">' + esc(p.type) + '</span><span class="card-city">' + esc(p.city) + "</span></p>" +
          '<h3><a href="project.html?id=' + esc(p.slug) + '">' + esc(p.name) + "</a></h3>" +
          '<p class="card-builder">' + esc(p.builder) + "</p>" +
          (price ? '<p class="card-price">' + esc(price) + "</p>" : "") +
          (specs ? '<p class="card-specs">' + esc(specs) + "</p>" : "") +
          '<p><a class="card-link" href="project.html?id=' + esc(p.slug) + '">View project \u2192</a></p>' +
        "</div>" +
      "</article>"
    );
  }

  function loadProjects() {
    return fetch("projects.json").then(function (r) { return r.json(); }).then(function (data) {
      if (Array.isArray(data)) return data;
      return (data && data.projects) || [];
    });
  }

  function loadFailHtml() {
    return '<p class="no-results">Projects could not be loaded. Please check your connection and try again, or call us at <a href="tel:+14164755056">416-475-5056</a>.</p>';
  }

  // ---- lead gate: "Get Exclusive Access" modal (matches the Manus site) ----
  // Visitors who have not submitted a lead form are gated before viewing a
  // project. Once they submit (gate form or any contact form), the flag is
  // stored in localStorage and the gate stops appearing.
  var GATE_KEY = "pd_lead";
  var gateModal = document.getElementById("lead-gate");
  var gateFormBox = document.getElementById("gate-form");
  var gateFormCreated = false;
  var pendingSlug = null;
  var gateCity = document.body ? document.body.getAttribute("data-gate-city") : null;


  // ---- custom lead form: no HubSpot branding (same pattern as BPH site) ----
  // TODO (Jas): replace with Preconstruction Deals' OWN HubSpot portal/form IDs.
  // Until then these are the Builders Property Hub values, so leads land in the
  // BPH HubSpot form. Create a form in HubSpot, then swap both constants.
  var HS_PORTAL = "7505274"; // TODO: PD portal id
  var HS_FORM = "dd298f47-3bd3-4a71-bfcf-954ad35df192"; // TODO: PD form id

  // ---- anti-spam (Jas, 2026-12-22): validation + honeypot + timing trap ----
  // Cloudflare Turnstile: paste the SITE key from Jas's Cloudflare dashboard
  // between the quotes below to enable it (one widget per domain). While the
  // key is empty, forms rely on validation + honeypot + timing trap only.
  // TURNSTILE_VERIFY_URL: optional Worker endpoint that checks the token with
  // the SECRET key server-side (see worker/turnstile-worker.js). Set it when
  // that Worker is deployed; never put the secret key in this file.
  var TURNSTILE_SITE_KEY = "0x4AAAAAAG-oO-Gc7L0dHUqa";
  var TURNSTILE_VERIFY_URL = "";

  // ANTISPAM-VALIDATION-START (pure functions, unit-tested)
  var DISPOSABLE_EMAIL_DOMAINS = ["mailinator.com","tempmail.com","temp-mail.org","guerrillamail.com","guerrillamail.net","10minutemail.com","yopmail.com","throwaway.email","fakeinbox.com","sharklasers.com","getnada.com","maildrop.cc","dispostable.com","trashmail.com","mintemail.com","spamgourmet.com","mytemp.email","tempr.email","discard.email","mailnesia.com","inboxbear.com","tempinbox.com","emailondeck.com","moakt.com","burnermail.io","anonaddy.me","33mail.com","mohmal.com","luxusmail.org","crazymailing.com","fakemail.net","tempail.com","generator.email","byom.de","mail-temp.com","tmpmail.org","tmpmail.net","1secmail.com","1secmail.net","esiix.com","wwjmp.com","xojxe.com","yopmail.net","yopmail.fr","cool.fr.nf","jetable.fr.nf","nospam.ze.tc","nomail.xl.cx","mega.zik.dj","speed.1s.fr","courriel.fr.nf","moncourrier.fr.nf","monemail.fr.nf","monmail.fr.nf"];
  function validName(name) {
    name = String(name || "").trim();
    if (name.length < 2 || name.length > 60) return false;
    if (!/^[A-Za-zÀ-ÖØ-öø-ÿ'’ .-]+$/.test(name)) return false;
    var letters = name.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, "");
    if (letters.length < 2) return false;
    var low = letters.toLowerCase();
    if (/(asdf|qwerty|zxcv|qazwsx|test|fake|spam|xxxx|abcd|name|unknown|none|nobody|someone|user|admin|example)/.test(low)) return false;
    if (/(.)\1\1/.test(low)) return false; // aaa, bbb...
    if (low.length > 3 && !/[aeiouyà-ÿ]/.test(low)) return false; // consonant mash
    return true;
  }
  function validPhone(phone) {
    var d = String(phone || "").replace(/\D/g, "");
    if (d.length === 11 && d.charAt(0) === "1") d = d.slice(1);
    if (d.length !== 10) return false;
    if (!/^[2-9]/.test(d)) return false;          // NANP area code
    if (!/^[2-9]/.test(d.slice(3))) return false; // NANP exchange
    if (d.slice(3, 6) === "555" && d.slice(6, 8) === "01") return false; // 555-01xx fiction range
    if (/^(\d)\1{9}$/.test(d)) return false;       // 1111111111 etc.
    if ("0123456789".indexOf(d) !== -1 || "9876543210".indexOf(d) !== -1) return false;
    if (/^(\d{2})\1{4}$/.test(d) || /^(\d{5})\1$/.test(d)) return false; // repeated pattern
    if (d === "4165551234" || d === "9055551234" || d === "6475551234") return false;
    return true;
  }
  function validEmail(email) {
    email = String(email || "").trim().toLowerCase();
    if (email.length < 6 || email.length > 254) return false;
    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) return false;
    var parts = email.split("@"), local = parts[0], domain = parts[1];
    if (/^(test|fake|spam|asdf|qwerty|example|nobody|no-?reply|donotreply|xxx+|abc|123)/.test(local)) return false;
    if (domain.indexOf("..") !== -1 || domain.charAt(0) === "." || domain.charAt(0) === "-") return false;
    for (var i = 0; i < DISPOSABLE_EMAIL_DOMAINS.length; i++) {
      var bad = DISPOSABLE_EMAIL_DOMAINS[i];
      if (domain === bad || domain.slice(-(bad.length + 1)) === "." + bad) return false;
    }
    return true;
  }
  function validateLead(name, email, phone, city) {
    if (!validName(name)) return "Please enter your real first name.";
    if (!validEmail(email)) return "Please enter a valid email address (no temporary emails).";
    if (!validPhone(phone)) return "Please enter a valid 10-digit mobile number.";
    if (String(city || "").trim().replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, "").length < 2)
      return "Please type your city (or multiple cities).";
    return "";
  }
  // ANTISPAM-VALIDATION-END

  var turnstileScriptLoading = false;
  function renderTurnstile(box) {
    if (!TURNSTILE_SITE_KEY) return;
    var slot = box.querySelector(".turnstile-slot");
    if (!slot || slot.dataset.rendered) return;
    function draw() {
      if (!window.turnstile || slot.dataset.rendered) return;
      slot.dataset.rendered = "1";
      window.turnstile.render(slot, {
        sitekey: TURNSTILE_SITE_KEY,
        appearance: "interaction-only",
        theme: "dark"
      });
    }
    if (window.turnstile) { draw(); return; }
    if (!turnstileScriptLoading) {
      turnstileScriptLoading = true;
      var s = document.createElement("script");
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      s.async = true; s.defer = true;
      s.onload = function () {
        document.querySelectorAll(".turnstile-slot").forEach(function (el) {
          if (!el.dataset.rendered && window.turnstile) {
            el.dataset.rendered = "1";
            window.turnstile.render(el, { sitekey: TURNSTILE_SITE_KEY, appearance: "interaction-only", theme: "dark" });
          }
        });
      };
      document.head.appendChild(s);
    }
  }
  function leadFormHtml() {
    return '<form class="pd-form" novalidate>' +
      '<label>First name *<input name="firstname" type="text" required autocomplete="given-name"></label>' +
      '<label>Email *<input name="email" type="email" required autocomplete="email"></label>' +
      '<label>Mobile phone number *<input name="mobilephone" type="tel" required autocomplete="tel"></label>' +
      '<label>Interest *<select name="interest" required>' +
      '<option value="">Please Select</option>' +
      '<option>Townhome Pricing and Floorplans</option>' +
      '<option>Detached Pricing and Floorplans</option>' +
      '<option>Current Availabilty</option>' +
      '<option>VIP release Appointment</option>' +
      '</select></label>' +
      '<label>Type your city or multiple cities *<input name="city" type="text" required autocomplete="address-level2" placeholder="e.g. Brampton, Milton"></label>' +
      '<label aria-hidden="true" style="position:absolute;left:-9999px;top:-9999px;height:0;overflow:hidden">' +
      'Leave this field empty<input name="company_website" type="text" tabindex="-1" autocomplete="off"></label>' +
      '<div class="turnstile-slot"></div>' +
      '<button type="submit">Submit</button>' +
      '<p class="pd-form-msg" role="status"></p></form>';
  }

  // Tag every lead with the project + city they clicked (appended to Interest).
  var projectsCache = null;
  function projectLabel() {
    var slug = pendingSlug || params.get("id");
    if (!slug) return Promise.resolve("");
    if (!projectsCache) projectsCache = loadProjects().catch(function () { return []; });
    return projectsCache.then(function (projects) {
      var p = projects.filter(function (x) { return x.slug === slug; })[0];
      return p ? (p.name + " (" + p.city + ")") : slug;
    }).catch(function () { return slug; });
  }
  function wireLeadForm(box, onSuccess) {
    if (!box || box.dataset.wired) return;
    box.dataset.wired = "1";
    box.innerHTML = leadFormHtml();
    var form = box.querySelector("form");
    var formRenderedAt = Date.now();
    renderTurnstile(box);
    if (gateCity) { var ci = box.querySelector('input[name="city"]'); if (ci && !ci.value) ci.value = gateCity; }
    var msg = box.querySelector(".pd-form-msg");
    var citySelect = form.querySelector('select[name="city"]');
    var cityOther = form.querySelector(".city-other");
    if (citySelect && cityOther) citySelect.addEventListener("change", function () {
      var other = citySelect.value === "Other / GTA";
      cityOther.hidden = !other;
      if (other) cityOther.querySelector("input").focus();
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var fd = new FormData(form);
      var values = {};
      ["firstname","email","mobilephone","interest"].forEach(function (n) {
        values[n] = String(fd.get(n) || "").trim();
      });
      var fields = Object.keys(values).map(function (n) {
        return { objectTypeId: "0-1", name: n, value: values[n] };
      });
      if (fields.some(function (f) { return !f.value; })) {
        msg.textContent = "Please fill in all fields."; msg.className = "pd-form-msg err"; return;
      }
      var city = String(fd.get("city") || "").trim();
      if (!city) { msg.textContent = "Please fill in all fields."; msg.className = msg.className.replace(" ok","") + " err"; return; }
      // Anti-spam: honeypot + timing trap (silent generic error, no submit).
      if (String(fd.get("company_website") || "").trim() || Date.now() - formRenderedAt < 3000) {
        msg.textContent = "Please check your details and try again.";
        msg.className = "pd-form-msg err"; return;
      }
      var leadError = validateLead(fd.get("firstname"), fd.get("email"), fd.get("mobilephone"), city);
      if (leadError) { msg.textContent = leadError; msg.className = "pd-form-msg err"; return; }
      var turnstileToken = String(fd.get("cf-turnstile-response") || "");
      if (TURNSTILE_SITE_KEY && !turnstileToken) {
        msg.textContent = "Please complete the security check and try again.";
        msg.className = "pd-form-msg err"; return;
      }
      var btn = form.querySelector("button");
      btn.disabled = true; btn.textContent = "Submitting...";
      // Lead storage CRM copy (fire-and-forget; HubSpot below stays primary).
      // Works once the Worker in worker/ is deployed with LEADS_KV bound.
      try {
        fetch("/api/leads", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(Object.assign({}, values,
            { page: window.location.href, site: "preconstruction-deals" })) }).catch(function(){});
      } catch (err) {}
      var verifyStep = (TURNSTILE_SITE_KEY && TURNSTILE_VERIFY_URL)
        ? fetch(TURNSTILE_VERIFY_URL, { method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token: turnstileToken }) })
            .then(function (r) { if (!r.ok) throw new Error("turnstile"); })
        : Promise.resolve();
      verifyStep.then(function () { return projectLabel(); }).then(function (label) {
      fields.forEach(function (f) {
        if (f.name === "interest") f.value = f.value + (label ? " | Project: " + label : " | City: " + city);
      });
      var hutk = (document.cookie.match(/hubspotutk=([^;]+)/) || [])[1];
      var payload = { fields: fields, context: { pageUri: window.location.href, pageName: label ? (label + " \u2014 " + document.title) : document.title } };
      if (hutk) payload.context.hutk = hutk;
      return fetch("https://api.hsforms.com/submissions/v3/integration/submit/" + HS_PORTAL + "/" + HS_FORM, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
      }).then(function (r) {
        if (!r.ok) throw new Error("submit failed");
        setLead();
        box.innerHTML = '<p class="pd-form-msg ok">Thanks for submitting the form.</p>';
        if (onSuccess) onSuccess();
      }).catch(function () {
        btn.disabled = false; btn.textContent = "Submit";
        msg.textContent = "Something went wrong. Please call us at 416-475-5056.";
        msg.className = "pd-form-msg err";
      });
      });
    });
  }
  document.querySelectorAll(".pd-lead-form").forEach(function (box) { wireLeadForm(box); });
  // Exposed for lp.html landing pages (same form, same gate flag).
  window.PD_wireLeadForm = wireLeadForm;

  function hasLead() {
    try { return !!window.localStorage.getItem(GATE_KEY); } catch (e) { return false; }
  }

  function setLead() {
    try { window.localStorage.setItem(GATE_KEY, "1"); } catch (e) {}
  }

  function openGate(slug) {
    if (!gateModal) return;
    pendingSlug = slug || null;
    gateModal.hidden = false;
    document.body.classList.add("gate-open");
    if (!gateFormCreated && gateFormBox) {
      gateFormCreated = true;
      wireLeadForm(gateFormBox, function () {
        var slugToOpen = pendingSlug;
        pendingSlug = null;
        closeGate();
        if (slugToOpen && !document.getElementById("project-detail")) {
          window.location.href = "project.html?id=" + encodeURIComponent(slugToOpen);
        } else if (document.getElementById("project-detail") && window.__rerenderDetail) {
          window.__rerenderDetail();
        } else if (!slugToOpen && (document.getElementById("featured-projects") || document.getElementById("all-projects"))) {
          window.location.reload();
        }
      });
    }
  }

  function closeGate() {
    if (!gateModal) return;
    gateModal.hidden = true;
    document.body.classList.remove("gate-open");
    document.documentElement.classList.remove("gate-locked");
    pendingSlug = null;
  }

  // Lead gate is NOT dismissible (Jas, 2026-12-19): no X button, backdrop
  // click does nothing, Escape does nothing. The only way past the gate is
  // a successful form submit (closeGate is called from onSuccess only).
  if (gateModal) {
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !gateModal.hidden) e.preventDefault();
    });
  }

  // City SEO pages (Jas, 2026-12-20): same non-dismissible gate on load for
  // visitors who have not submitted yet; unlocks in place on submit.
  // Title/meta/schema keep prices for SEO; card text stays in HTML (visual
  // blur only) so Google can still read it.
  if (gateCity && gateModal && !hasLead()) openGate(null);

  // Intercept project-card clicks on listing pages: gate first, navigate after.
  function gateCardClicks(grid) {
    if (!grid) return;
    grid.addEventListener("click", function (e) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var link = e.target && e.target.closest ? e.target.closest('a[href*="project.html?id="]') : null;
      if (!link) return;
      if (hasLead()) return; // already submitted: go straight through
      var slug = null;
      try { slug = new URL(link.href, window.location.href).searchParams.get("id"); } catch (err) {}
      e.preventDefault();
      openGate(slug);
    });
  }

  // ---- listings: homepage slideshow carousel + grid (#featured-projects)
  // ---- and browse page (#all-projects) ----
  var HANDPICKED_LINE = "Handpicked new-release homes across Ontario \u2014 VIP pricing before public launch";
  var featuredGrid = document.getElementById("featured-projects");
  var allGrid = document.getElementById("all-projects");
  var carouselDemo = document.getElementById("carousel-demo");
  if (featuredGrid || allGrid) {
    loadProjects().then(function (projects) {
      if (featuredGrid && carouselDemo) {
        initHomeCarousel(projects, featuredGrid, carouselDemo);
      } else if (featuredGrid) {
        var featured = projects.filter(function (p) { return p.featured !== false; });
        featuredGrid.innerHTML = featured.map(cardHtml).join("\n");
        gateCardClicks(featuredGrid);
      }
      if (allGrid) {
        allGrid.innerHTML = projects.map(cardHtml).join("\n");
        gateCardClicks(allGrid);
        rebuildCityOptions(projects);
        var countLabel = document.getElementById("project-count");
        if (countLabel) countLabel.textContent = HANDPICKED_LINE;
        initFilter(allGrid);
      }
    }).catch(function () {
      if (carouselDemo) carouselDemo.hidden = true;
      if (featuredGrid) { featuredGrid.hidden = false; featuredGrid.innerHTML = loadFailHtml(); }
      if (allGrid) allGrid.innerHTML = loadFailHtml();
    });
    return;
  }

  // Homepage: full-screen slideshow carousel (default) with Grid view to
  // compare; city/type filters apply to both. "View project" links keep the
  // lead-gate behaviour via gateCardClicks, same as the grid cards.
  function initHomeCarousel(projects, grid, carDemo) {
    grid.innerHTML = projects.map(cardHtml).join("\n");
    gateCardClicks(grid);
    gateCardClicks(carDemo);
    var countLabel = document.getElementById("project-count");
    if (countLabel) countLabel.textContent = HANDPICKED_LINE;
    rebuildCityOptions(projects);

    var filtered = projects.slice(), carIndex = 0, carTimer = null;
    var carPaused = false, carView = true;
    var reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var carStage = document.getElementById("carousel-stage"),
        carImg = document.getElementById("car-img"),
        carInfo = document.getElementById("car-info"),
        carCounter = document.getElementById("car-counter"),
        carStatus = document.getElementById("car-status"),
        carProgress = document.getElementById("car-progress"),
        carPlayPause = document.getElementById("car-playpause");

    function renderSlide() {
      if (!filtered.length) return;
      if (carIndex >= filtered.length) carIndex = 0;
      var p = filtered[carIndex];
      carImg.src = normPath(p.cover);
      var open = unlocked();
      carImg.alt = open ? (p.name + " in " + p.city) : (p.type + " project in " + p.city);
      carImg.classList.remove("slide-in"); void carImg.offsetWidth; carImg.classList.add("slide-in");
      document.getElementById("car-badge").textContent = p.type || "";
      document.getElementById("car-city").textContent = p.city || "";
      document.getElementById("car-title").textContent = open ? (p.name || "") : ((p.type || "Project") + " in " + (p.city || ""));
      document.getElementById("car-builder").textContent = open ? (p.builder || "") : "";
      document.getElementById("car-price").textContent = priceLabel(p);
      document.getElementById("car-specs").textContent = open ? specsText(p) : "";
      document.getElementById("car-desc").textContent = open ? (p.description || "") : "Register to unlock the project name, builder, floor plans and full pricing.";
      document.getElementById("car-highlights").innerHTML =
        (open ? (p.highlights || []).slice(0, 3) : []).map(function (h) { return "<li>" + esc(h) + "</li>"; }).join("");
      var carViewBtn = document.getElementById("car-view");
      carViewBtn.href = "project.html?id=" + encodeURIComponent(p.slug);
      carViewBtn.textContent = open ? "View project" : "Unlock full details";
      document.getElementById("car-whatsapp").href =
        "https://wa.me/14164755056?text=" + encodeURIComponent(
          open ? ("Hi, I'm interested in " + p.name + " in " + p.city + ". Please send pricing and floor plans.") : ("Hi, I'm interested in the " + p.type + " project in " + p.city + ". Please send pricing and floor plans."));
      carCounter.textContent = (carIndex + 1) + " / " + filtered.length;
      carStatus.textContent = open ? (p.name + " \u2014 " + p.city) : (p.type + " \u2014 " + p.city);
      carProgress.style.width = ((carIndex + 1) / filtered.length * 100) + "%";
      carStage.setAttribute("aria-label", "Project " + (carIndex + 1) + " of " + filtered.length +
        ": " + (open ? p.name : p.type) + ", " + p.city + ". Use left and right arrow keys to change project.");
      carInfo.classList.remove("slide-in"); void carInfo.offsetWidth; carInfo.classList.add("slide-in");
      var next = filtered[(carIndex + 1) % filtered.length];
      if (next && next.cover) { var pre = new Image(); pre.src = normPath(next.cover); }
    }
    function stopTimer() { if (carTimer) { clearInterval(carTimer); carTimer = null; } }
    function startTimer() {
      stopTimer();
      if (carPaused || !carView || reducedMotion || filtered.length < 2) return;
      carTimer = setInterval(function () {
        if (document.hidden) return;
        if (gateModal && !gateModal.hidden) return;
        carIndex = (carIndex + 1) % filtered.length;
        renderSlide();
      }, 5500);
    }
    function goToSlide(i) {
      if (!filtered.length) return;
      carIndex = ((i % filtered.length) + filtered.length) % filtered.length;
      renderSlide(); startTimer();
    }
    document.getElementById("car-prev").addEventListener("click", function () { goToSlide(carIndex - 1); });
    document.getElementById("car-next").addEventListener("click", function () { goToSlide(carIndex + 1); });
    carPlayPause.addEventListener("click", function () {
      carPaused = !carPaused;
      carPlayPause.textContent = carPaused ? "Play slideshow" : "Pause slideshow";
      carPlayPause.setAttribute("aria-pressed", carPaused ? "true" : "false");
      if (carPaused) stopTimer(); else startTimer();
    });
    if (reducedMotion) {
      carPaused = true;
      carPlayPause.textContent = "Play slideshow";
      carPlayPause.setAttribute("aria-pressed", "true");
    }
    carStage.addEventListener("mouseenter", stopTimer);
    carStage.addEventListener("mouseleave", startTimer);
    carStage.addEventListener("focusin", stopTimer);
    carStage.addEventListener("focusout", startTimer);
    carStage.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { e.preventDefault(); goToSlide(carIndex - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); goToSlide(carIndex + 1); }
    });
    var touchX = null;
    carStage.addEventListener("touchstart", function (e) {
      touchX = e.changedTouches[0].clientX; stopTimer();
    }, { passive: true });
    carStage.addEventListener("touchend", function (e) {
      if (touchX === null) return;
      var dx = e.changedTouches[0].clientX - touchX; touchX = null;
      if (dx < -45) goToSlide(carIndex + 1);
      else if (dx > 45) goToSlide(carIndex - 1);
      else startTimer();
    }, { passive: true });

    function syncViewVisibility() {
      carDemo.hidden = !carView || !filtered.length;
      grid.hidden = carView || !filtered.length;
      var vc = document.getElementById("view-carousel"), vg = document.getElementById("view-grid");
      vc.classList.toggle("active", carView); vc.setAttribute("aria-pressed", carView ? "true" : "false");
      vg.classList.toggle("active", !carView); vg.setAttribute("aria-pressed", !carView ? "true" : "false");
    }
    document.getElementById("view-carousel").addEventListener("click", function () {
      carView = true; syncViewVisibility(); renderSlide(); startTimer();
    });
    document.getElementById("view-grid").addEventListener("click", function () {
      carView = false; syncViewVisibility(); stopTimer();
    });

    // Filters apply to both the carousel and the grid.
    var citySel = document.getElementById("city-filter"),
        typeSel = document.getElementById("type-filter"),
        countEl = document.getElementById("filter-count"),
        noResults = document.getElementById("no-results");
    function applyFilter() {
      var city = citySel.value, type = typeSel.value, shown = 0;
      Array.prototype.forEach.call(grid.querySelectorAll(".card"), function (card) {
        var ok = (!city || card.dataset.city === city) && (!type || card.dataset.type === type);
        card.style.display = ok ? "" : "none";
        if (ok) shown++;
      });
      filtered = projects.filter(function (p) {
        return (!city || p.city === city) && (!type || p.type === type);
      });
      carIndex = 0;
      countEl.textContent = shown === projects.length
        ? "Showing all handpicked releases"
        : shown + (shown === 1 ? " matching project" : " matching projects");
      noResults.hidden = shown !== 0;
      syncViewVisibility(); renderSlide(); startTimer();
    }
    citySel.addEventListener("change", applyFilter);
    typeSel.addEventListener("change", applyFilter);
    applyFilter();
    Array.prototype.forEach.call(document.querySelectorAll("[data-type-filter]"), function (btn) {
      btn.addEventListener("click", function () {
        typeSel.value = btn.getAttribute("data-type-filter");
        applyFilter();
        document.getElementById("projects").scrollIntoView({ behavior: "smooth" });
      });
    });
  }

  function rebuildCityOptions(projects) {
    // Quick Links + filter counts (Jas, 2027-01-01): city/type dropdowns and
    // footer Quick Links show the SAME counts, all computed live from
    // projects.json so adding/removing a project updates both together.
    var cityCounts = {}, typeCounts = {};
    projects.forEach(function (p) {
      if (p.city) cityCounts[p.city] = (cityCounts[p.city] || 0) + 1;
      if (p.type) typeCounts[p.type] = (typeCounts[p.type] || 0) + 1;
    });
    var citySel = document.getElementById("city-filter");
    if (citySel) {
      var cities = Object.keys(cityCounts).sort();
      var current = citySel.value;
      citySel.innerHTML = '<option value="">All cities (' + projects.length + ')</option>' +
        cities.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + " (" + cityCounts[c] + ")</option>"; }).join("");
      if (current && cityCounts[current]) citySel.value = current;
    }
    var typeSel = document.getElementById("type-filter");
    if (typeSel) {
      var types = Object.keys(typeCounts).sort();
      var curType = typeSel.value;
      typeSel.innerHTML = '<option value="">All types (' + projects.length + ')</option>' +
        types.map(function (t) { return '<option value="' + esc(t) + '">' + esc(t) + " (" + typeCounts[t] + ")</option>"; }).join("");
      if (curType && typeCounts[curType]) typeSel.value = curType;
    }
  }

  function initFilter(grid) {
    var citySel = document.getElementById("city-filter");
    var typeSel = document.getElementById("type-filter");
    var countEl = document.getElementById("filter-count");
    var noResults = document.getElementById("no-results");
    var cards = Array.prototype.slice.call(grid.querySelectorAll(".card"));

    function applyFilter() {
      var city = citySel.value, type = typeSel.value, shown = 0;
      cards.forEach(function (card) {
        var ok = (!city || card.dataset.city === city) && (!type || card.dataset.type === type);
        card.style.display = ok ? "" : "none";
        if (ok) shown++;
      });
      countEl.textContent = shown + (shown === 1 ? " project" : " projects") + " shown";
      noResults.hidden = shown !== 0;
    }
    // Honour ?city=Toronto / ?type=townhouse links (footer Quick Links).
    var cParam = params.get("city");
    if (cParam) {
      var cmatch = Array.prototype.find.call(citySel.options, function (o) { return o.value.toLowerCase() === cParam.toLowerCase(); });
      if (cmatch) citySel.value = cmatch.value;
    }
    var t = params.get("type");
    if (t) {
      var match = Array.prototype.find.call(typeSel.options, function (o) { return o.value.toLowerCase() === t.toLowerCase(); });
      if (match) typeSel.value = match.value;
    }
    citySel.addEventListener("change", applyFilter);
    typeSel.addEventListener("change", applyFilter);
    applyFilter();
  }

  // ---- project.html detail ----
  var detail = document.getElementById("project-detail");
  if (!detail) return;
  var notFound = document.getElementById("project-not-found");
  var id = params.get("id");
  if (!id) { detail.innerHTML = ""; notFound.hidden = false; return; }

  loadProjects().then(function (projects) {
    var p = null;
    for (var i = 0; i < projects.length; i++) { if (projects[i].slug === id) { p = projects[i]; break; } }
    if (!p) { detail.innerHTML = ""; notFound.hidden = false; return; }
    if (unlocked()) document.title = p.name + " \u2014 Preconstruction Deals";

    var facts = [];
    if (p.beds) facts.push(["Bedrooms", esc(p.beds)]);
    if (p.baths) facts.push(["Bathrooms", esc(p.baths)]);
    if (p.sqft) {
      var sq = p.sqft.split("-");
      facts.push(["Size", sq.length === 2 ? Number(sq[0]).toLocaleString("en-CA") + " \u2013 " + Number(sq[1]).toLocaleString("en-CA") + " sq ft" : esc(p.sqft) + " sq ft"]);
    }
    if (p.completion) facts.push(["Completion", esc(p.completion)]);
    if (p.builder) facts.push(["Builder", esc(p.builder)]);
    if (p.status) facts.push(["Status", p.status === "selling" ? "Now Selling" : esc(p.status)]);
    var factsHtml = facts.length
      ? '<dl class="detail-facts">' + facts.map(function (f) { return "<div><dt>" + f[0] + "</dt><dd>" + f[1] + "</dd></div>"; }).join("") + "</dl>"
      : "";
    var price = priceLabel(p);
    var highlights = (p.highlights || []).length
      ? "<h2>Highlights</h2><ul>" + p.highlights.map(function (h) { return "<li>" + esc(h) + "</li>"; }).join("") + "</ul>"
      : "";
    var amenities = (p.amenities || []).length
      ? "<h2>Amenities</h2><ul>" + p.amenities.map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul>"
      : "";
    var gallery = (p.gallery || []).filter(function (g) { return !!g; });
    var galleryHtml = gallery.length
      ? '<h2>More photos</h2><div class="detail-gallery">' + gallery.map(function (g) {
          var src = normPath(g);
          return '<a href="' + esc(src) + '" target="_blank" rel="noopener"><img src="' + esc(src) + '" alt="' + esc(p.name) + ' photo" loading="lazy"></a>';
        }).join("") + "</div>"
      : "";
    var floorplans = (p.floorplans || []).filter(function (f) { return f && f.file; });
    var plansHtml = floorplans.length
      ? "<h2>Floor Plans</h2><ul>" + floorplans.map(function (f) {
          var src = normPath(f.file);
          var isPdf = /\.pdf$/i.test(src);
          var label = f.name || (isPdf ? "Floor plan" : "Floor plan");
          return '<li><a href="' + esc(src) + '" target="_blank" rel="noopener">' + esc(label) + (isPdf ? " (PDF)" : "") + "</a></li>";
        }).join("") + "</ul>"
      : "";
    var address = p.address ? '<p class="detail-meta">' + esc(p.address) + "</p>" : "";

    function renderDetail() {
    if (!unlocked()) {
      document.title = p.type + " in " + p.city;
      detail.innerHTML =
        '<article class="detail">' +
          '<img class="detail-img" src="' + esc(normPath(p.cover)) + '" alt="' + esc(p.type) + " project in " + esc(p.city) + '">' +
          '<div class="detail-body">' +
            '<p class="card-meta"><span class="badge">' + esc(p.type) + '</span><span class="card-city">' + esc(p.city) + "</span></p>" +
            "<h1>" + esc(p.type) + " in " + esc(p.city) + "</h1>" +
            (price ? '<p class="detail-price">' + esc(price) + "</p>" : "") +
            "<p>Register to unlock the project name, builder, floor plans, deposit structure and full pricing.</p>" +
          "</div>" +
        "</article>";
      return;
    }
    detail.innerHTML =
      '<article class="detail">' +
        '<img class="detail-img" src="' + esc(normPath(p.cover)) + '" alt="' + esc(p.name) + " in " + esc(p.city) + '">' +
        '<div class="detail-body">' +
          '<p class="card-meta"><span class="badge">' + esc(p.type) + '</span><span class="card-city">' + esc(p.city) + "</span></p>" +
          "<h1>" + esc(p.name) + "</h1>" +
          address +
          (price ? '<p class="detail-price">' + esc(price) + "</p>" : "") +
          factsHtml +
          "<p>" + esc(p.description) + "</p>" +
          highlights + amenities + galleryHtml + plansHtml +
          '<div class="detail-cta">' +
            '<a class="btn btn-gold" href="tel:+14164755056">Call 416-475-5056</a>' +
            '<a class="btn btn-outline" href="mailto:precondeals4u@gmail.com?subject=' + encodeURIComponent("Enquiry: " + p.name) + '">Email about this project</a>' +
          "</div>" +
        "</div>" +
      "</article>";
    }
    window.__rerenderDetail = renderDetail;
    renderDetail();
    // Gate the detail page itself (direct links / new tabs) unless the
    // visitor has already submitted a lead form.
    if (!hasLead()) openGate(id);
  }).catch(function () {
    detail.innerHTML = "<p class=\"no-results\">Project details could not be loaded. Please check your connection and try again, or call us at <a href=\"tel:+14164755056\">416-475-5056</a>.</p>";
  });
})();

/* jas-funnel-v20261230: anonymous lead-form funnel counts (Jas, 2026-12-30).
   view = lead form became visible; started = first real field input;
   submitted = HubSpot submissions API returned OK. No personal info,
   no IP/UA/fingerprint is sent or stored. Deduped per browser session. */
(function () {
  if (window.__jasFunnel) return; window.__jasFunnel = 1;
  var ENDPOINT = "https://www.jassells.ca/api/funnel";
  var mem = {};
  function once(key) {
    try {
      if (window.sessionStorage.getItem(key)) return false;
      window.sessionStorage.setItem(key, "1"); return true;
    } catch (e) { if (mem[key]) return false; mem[key] = 1; return true; }
  }
  function projectSlug() {
    try {
      var q = new URLSearchParams(location.search).get("id");
      if (q) return q;
      var m = String(location.hash || "").match(/(?:property|lp)\/([a-z0-9-]+)/i);
      if (m) return m[1];
      return window.sessionStorage.getItem("jas_funnel_slug") || "-";
    } catch (e) { return "-"; }
  }
  function pagePath() {
    var p = location.pathname || "/";
    if (p.slice(-10) === "index.html") p = p.slice(0, -10) || "/";
    return p;
  }
  var lastCtx = null;
  function send(event, ctx) {
    ctx = ctx || lastCtx || { form: "lead-form" };
    var key = "jas_funnel|" + event + "|" + pagePath() + "|" + ctx.form + "|" + projectSlug();
    if (!once(key)) return;
    var body = JSON.stringify({ event: event, form: ctx.form, page: pagePath(), project: projectSlug() });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, new Blob([body], { type: "text/plain" }))) return;
    } catch (e) {}
    try { fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "text/plain" }, body: body, keepalive: true }).catch(function () {}); } catch (e) {}
  }
  var EXCLUDE_IDS = { propForm: 1, lpForm: 1, propQrForm: 1, qrForm: 1, manualLeadForm: 1, landingForm: 1, f: 1 };
  function isLeadForm(form) {
    if (!form || form.tagName !== "FORM") return false;
    if (form.id && EXCLUDE_IDS[form.id]) return false;
    if (/(^|\s)(admin-form|admin-card|manual-lead)(\s|$)/.test(form.className || "")) return false;
    if (form.closest && form.closest("#backoffice, .backoffice, [id*='admin' i]")) return false;
    if (/^(gate-?form|gateForm|leadForm|contactForm|evalForm|postcardForm|mlsLeadForm|calcAskForm)$/.test(form.id || "")) return true;
    if (/(lead-form|bph-form|pd-form|jsp-form)/.test(form.className || "")) return true;
    return !!form.querySelector('input[type="email"], input[name="mobilephone"], input[name="phone"]');
  }
  function formLabel(form) {
    if (form.closest && form.closest("#lead-gate, #gateOverlay, .gate-modal")) return "gate";
    if (/gate/i.test(form.id || "")) return "gate";
    if (form.id) return form.id;
    var box = form.closest ? form.closest("[id], .bph-lead-form, .pd-lead-form, .jsp-lead-form, .lp-lead-form") : null;
    if (box && box.id) return box.id;
    if (/(lp-lead-form)/.test(form.className || "")) return "landing";
    return "lead-form";
  }
  function ctxOf(form) { return { form: formLabel(form) }; }
  var io = ("IntersectionObserver" in window) ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting && isLeadForm(en.target)) { lastCtx = ctxOf(en.target); send("view", lastCtx); }
    });
  }, { threshold: 0.1 }) : null;
  function scan(root) {
    var forms = (root && root.querySelectorAll) ? root.querySelectorAll("form") : [];
    Array.prototype.forEach.call(forms, function (form) {
      if (!isLeadForm(form) || form.dataset.jasFunnel) return;
      form.dataset.jasFunnel = "1";
      if (io) io.observe(form);
      else { lastCtx = ctxOf(form); send("view", lastCtx); }
    });
  }
  function onInput(e) {
    var t = e.target;
    if (!t || !t.form || !isLeadForm(t.form)) return;
    var name = (t.name || t.id || "").toLowerCase();
    if (name === "company_website" || name === "hp" || name.indexOf("turnstile") !== -1) return;
    if (t.type === "hidden" || t.type === "submit" || t.type === "button") return;
    if (!String(t.value || "").trim()) return;
    lastCtx = ctxOf(t.form);
    send("started", lastCtx);
  }
  document.addEventListener("input", onInput, true);
  document.addEventListener("change", onInput, true);
  document.addEventListener("submit", function (e) {
    if (isLeadForm(e.target)) lastCtx = ctxOf(e.target);
  }, true);
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href*="project.html?id="]') : null;
    if (!a) return;
    try {
      var slug = new URL(a.href, location.href).searchParams.get("id");
      if (slug) window.sessionStorage.setItem("jas_funnel_slug", slug);
    } catch (err) {}
  }, true);
  // submitted: only when HubSpot accepts (fetch to submissions API returns OK)
  var origFetch = window.fetch;
  if (origFetch) {
    window.fetch = function () {
      var url = "";
      try { url = String((arguments[0] && arguments[0].url) || arguments[0] || ""); } catch (e) {}
      var p = origFetch.apply(this, arguments);
      if (url.indexOf("api.hsforms.com/submissions/") !== -1 && p && p.then) {
        p.then(function (r) { if (r && r.ok) send("submitted", lastCtx); }).catch(function () {});
      }
      return p;
    };
  }
  function init() {
    scan(document);
    if ("MutationObserver" in window) {
      new MutationObserver(function () { scan(document); })
        .observe(document.documentElement, { childList: true, subtree: true });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

/* jas-quick-links-v20270101: footer Quick Links with live project counts
   (Jas, 2027-01-01). Counts + major-city list are computed from
   projects.json at load — the same data behind the city/type filter
   dropdowns — so adding/removing a project on any of the 4 sites updates
   Quick Links and dropdown counts together, no manual recount. Cities with
   a dedicated city page link there; other major cities link to the
   filtered browse page. Brand label/heading are per-site. */
(function () {
  "use strict";
  var CITY_PAGES = { "Brampton": "preconstruction-deals-brampton.html", "Mississauga": "preconstruction-deals-mississauga.html", "Courtice": "preconstruction-deals-courtice.html", "Guelph": "preconstruction-deals-guelph.html", "Kitchener": "preconstruction-deals-kitchener.html", "Oakville": "preconstruction-deals-oakville.html", "Caledon": "preconstruction-deals-caledon.html", "Newcastle": "preconstruction-deals-newcastle.html", "Vaughan": "preconstruction-deals-vaughan.html", "Waterloo": "preconstruction-deals-waterloo.html", "Whitby": "preconstruction-deals-whitby.html", "Hamilton": "preconstruction-deals-hamilton.html" };
  var LABEL = "Deals in ", HEADING = "Quick Links — City Deals";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  fetch("projects.json").then(function (r) { return r.json(); }).then(function (data) {
    var projects = Array.isArray(data) ? data : (data.projects || []);
    if (!projects.length) return;
    var cityCounts = {}, typeCounts = {};
    projects.forEach(function (p) {
      if (p.city) cityCounts[p.city] = (cityCounts[p.city] || 0) + 1;
      if (p.type) typeCounts[p.type] = (typeCounts[p.type] || 0) + 1;
    });
    // Major cities: every city with 2+ projects, plus Barrie; busiest first.
    var cities = Object.keys(cityCounts).filter(function (c) {
      return cityCounts[c] >= 2 || c === "Barrie";
    }).sort(function (a, b) { return cityCounts[b] - cityCounts[a] || a.localeCompare(b); });
    var types = Object.keys(typeCounts).sort(function (a, b) { return typeCounts[b] - typeCounts[a]; });
    var links = ['<a href="projects.html">All projects (' + projects.length + ')</a>'];
    cities.forEach(function (c) {
      var href = CITY_PAGES[c] || ("projects.html?city=" + encodeURIComponent(c));
      links.push('<a href="' + href + '">' + esc(LABEL + c) + " (" + cityCounts[c] + ")</a>");
    });
    types.forEach(function (t) {
      links.push('<a href="projects.html?type=' + encodeURIComponent(t) + '">' + esc(t) + " projects (" + typeCounts[t] + ")</a>");
    });
    var html = '<span class="quick-links-list">' + links.join("") + "</span>";
    var heading = HEADING + " (" + projects.length + ")";
    // Replace the existing Projects-by-City / City-deals footer block if present.
    var done = false;
    document.querySelectorAll("footer p, footer h4").forEach(function (el) {
      if (done) return;
      var txt = el.textContent.trim();
      if (txt === "Projects by City" || txt === "City deals" || el.classList.contains("footer-cities")) {
        if (el.tagName === "H4") {
          el.textContent = heading;
          var sib = el.nextElementSibling;
          while (sib && sib.tagName === "A") { var nxt = sib.nextElementSibling; sib.remove(); sib = nxt; }
          el.insertAdjacentHTML("afterend", html);
        } else if (el.classList.contains("footer-cities")) {
          el.innerHTML = "<strong>" + esc(heading) + "</strong>" + html;
        } else {
          el.innerHTML = "<strong>" + esc(heading) + "</strong>";
          var next = el.nextElementSibling;
          if (next && next.querySelector('a[href*="preconstruction-"]')) next.innerHTML = html;
          else el.insertAdjacentHTML("afterend", "<p>" + html + "</p>");
        }
        done = true;
      }
    });
    if (!done) {
      var grid = document.querySelector("footer .footer-inner, footer .foot-grid, footer .wrap, footer");
      if (grid) {
        var div = document.createElement("div");
        div.className = "quick-links";
        div.innerHTML = "<p><strong>" + esc(heading) + "</strong></p><p>" + html + "</p>";
        grid.appendChild(div);
      }
    }
  }).catch(function () {});
})();
