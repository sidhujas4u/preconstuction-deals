/* Preconstruction Deals — per-project SEO meta for project.html?id=<slug>.
   Reads projects.json and updates title/meta/canonical/OG. Does not touch
   rendering or form logic in app.js. */
(function () {
  "use strict";
  var BASE = "https://www.preconstructiondeals.ca";
  function money(n) { return "$" + Number(n).toLocaleString("en-CA"); }
  function priceLabel(p) {
    if (p.priceFrom != null && p.priceTo != null) return "From " + money(p.priceFrom) + " \u2013 " + money(p.priceTo);
    if (p.priceFrom != null) return "From " + money(p.priceFrom);
    return p.priceText || "Contact for current pricing";
  }
  function setMeta(selector, attr, value) {
    var el = document.querySelector(selector);
    if (!el) {
      el = document.createElement("meta");
      var m = selector.match(/\[(\w+)="([^"]+)"\]/);
      if (m) el.setAttribute(m[1], m[2]);
      document.head.appendChild(el);
    }
    el.setAttribute(attr, value);
  }
  var slug = new URLSearchParams(window.location.search).get("id");
  if (!slug) return;
  fetch("projects.json")
    .then(function (r) { return r.json(); })
    .then(function (data) {
      var list = (data && data.projects) || [];
      var p = null;
      for (var i = 0; i < list.length; i++) { if (list[i].slug === slug) { p = list[i]; break; } }
      if (!p) return;
      var price = priceLabel(p);
      var title = p.name + " in " + p.city + " \u2014 " + price + " | Preconstruction Deals";
      var desc = p.name + " preconstruction " + String(p.type || "home").toLowerCase() + " deal in " + p.city + ", " + price + ". Get VIP pricing, deposit details, floor plans and incentives. Call 416-475-5056.";
      var canonical = BASE + "/project.html?id=" + encodeURIComponent(p.slug);
      var image = p.cover ? BASE + "/" + p.cover.replace(/^\//, "") : BASE + "/images/hero.webp";
      document.title = title;
      setMeta('meta[name="description"]', "content", desc);
      setMeta('meta[property="og:title"]', "content", title);
      setMeta('meta[property="og:description"]', "content", desc);
      setMeta('meta[property="og:url"]', "content", canonical);
      setMeta('meta[property="og:image"]', "content", image);
      setMeta('meta[name="twitter:title"]', "content", title);
      setMeta('meta[name="twitter:description"]', "content", desc);
      setMeta('meta[name="twitter:image"]', "content", image);
      var link = document.querySelector('link[rel="canonical"]');
      if (!link) { link = document.createElement("link"); link.setAttribute("rel", "canonical"); document.head.appendChild(link); }
      link.setAttribute("href", canonical);
    })
    .catch(function () { /* keep default meta */ });
})();
