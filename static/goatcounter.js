// GoatCounter page views (https://www.goatcounter.com/help/js). Every page loads this
// from its head (layouts/partials/extend_head.html).
//
// Counts only on the production host. UAT serves the same files, so count.js loads and
// checks there too, but no_onload keeps it from sending anything. count.js also skips
// localhost and private addresses by itself, so `hugo server` never counts.
//
// count.js is a pinned version, checked against its published hash. To upgrade, take
// the new file name and hash from https://www.goatcounter.com/help/countjs-versions.
(function () {
  window.goatcounter = { no_onload: location.hostname !== "tamas-szabo.com" };

  var s = document.createElement("script");
  s.async = true;
  s.src = "https://gc.zgo.at/count.v5.js";
  s.crossOrigin = "anonymous";
  s.integrity = "sha384-atnOLvQb9t+jTSipvd75X2yginT4PjVbqDdlJAmxMm+wYElFmeR6EmLP5bYeoRVQ";
  s.dataset.goatcounter = "https://tamas-szabo.goatcounter.com/count";
  document.head.appendChild(s);
})();
