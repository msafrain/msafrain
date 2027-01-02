// desktop.js
// Window management + Blogger loading for mSafrain Desktop UI

/****************************
 * 1. DESKTOP WINDOW SYSTEM *
 ****************************/
(function () {
  function initDesktopUI($) {
    $(function () {
      if (!$("#mSafrain").length) return;

      var i = 0,
        keyToId = {}; // map from string window key -> numeric ID

      const mobile = matchMedia("(max-width: 768px)");
      const $bar = $(".openWindowButtons");
      const $menus = $(".top-dropdown");

      function markNavigation() {
        const key = $(".window.activeWindow").attr("data-window-id");
        const menu = $menus.filter(".open").attr("id") ||
          $menus.find("button").filter((_, b) => b.dataset.windowId === key).parent().attr("id");
        $bar.find("button").each(function () {
          $(this).toggleClass("menu-active", menu ? this.dataset.menuId === menu :
            !!key && this.dataset.windowId === (key?.endsWith("-archive") ? "marchives" : key));
        });
      }

      function dismissMenus() {
        $menus.removeClass("open");
        $bar.find(".topMenuButton").attr("aria-expanded", "false");
        markNavigation();
      }

      const rail = document.querySelector(".desktop-icons");
      const running = document.getElementById("running");
      function syncRail() {
        document.querySelectorAll("#mSafrain .window").forEach(win => {
          const key = win.dataset.windowId;
          const pinned = rail.querySelector('.desktop-icon[data-window-id="' + key + '"]');
          let icon = pinned || document.getElementById("running-" + key);
          if (win.classList.contains("closed") && !pinned) {
            icon?.remove();
            return;
          }
          if (!icon) {
            icon = document.createElement("button");
            icon.id = "running-" + key;
            icon.dataset.windowId = key;
            const base = key.replace(/-archive$/, "");
            const source = {mchapters:"m-diary", mletters:"m-envelope"}[base];
            const art = source ? rail.querySelector("." + source + " > div").cloneNode(true) : new Image();
            if (!source) {
              art.alt = "";
              art.src = "icons/" + base + ".svg";
            }
            const title = win.querySelector(".windowTitle").textContent.trim();
            icon.title = title;
            const label = document.createElement("span");
            label.textContent = title.replace(/ Archives?$/, "");
            icon.classList.toggle("archive-icon", base !== key);
            icon.append(art, label);
            running.append(icon);
            running.scrollTop = running.scrollHeight;
          }
          const minimized = win.classList.contains("minimizedWindow");
          icon.classList.toggle("dim", minimized);
          icon.setAttribute("aria-current", String(win.classList.contains("activeWindow")));
          icon.setAttribute("aria-label", (minimized ? "Restore " : "Open ") +
            (pinned ? pinned.querySelector(".icon-label").textContent : icon.title));
        });
      }

      function fitWindow(el) {
        if (mobile.matches || el.classList.contains("fullSizeWindow") || !el.offsetWidth) return;
        el.style.left = Math.max(0, Math.min(el.offsetLeft, rail.getBoundingClientRect().left - el.offsetWidth - 4)) + "px";
        el.style.top = Math.max(27, Math.min(el.offsetTop, innerHeight - el.offsetHeight - 90)) + "px";
      }

      function focusNext() {
        const next = $(".window:visible").get().sort((a,b) => b.style.zIndex - a.style.zIndex)[0];
        $(".activeWindow").removeClass("activeWindow");
        if (next) makeWindowActive(next.dataset.id);
        else { syncRail(); markNavigation(); }
      }

      function makeWindowActive(thisid) {
        dismissMenus();
        
        if (typeof thisid === "undefined" || thisid === null) return;

        $(".window:visible").get().sort((a,b) => a.style.zIndex - b.style.zIndex)
          .forEach((el, index) => el.style.zIndex = 900 + index);
        $("#window" + thisid).css("z-index", 1000);
        $("#mSafrain .window").removeClass("activeWindow");
        $("#window" + thisid).addClass("activeWindow");
        syncRail();
        markNavigation();
      }

      function minimizeWindow(id) {
        if (typeof id === "undefined" || id === null) return;

        $("#window" + id).addClass("minimizedWindow");

        focusNext();
      }

      function openMinimized(id) {
        $("#window" + id).removeClass("minimizedWindow");

        makeWindowActive(id);
        fitWindow(document.getElementById("window" + id));
      }

      // GA4: record which desktop window a visitor opens.
      function trackWindowOpen($win) {
        if (!$win || !$win.length || typeof window.gtag !== "function") return;
        window.gtag("event", "window_open", {
          window_name: $win.find(".windowTitle").first().text().trim() || $win.attr("data-window-id") || "Unknown",
          window_id: $win.attr("data-window-id") || ""
        });
      }

      function openWindow(id) {
        if (typeof id === "undefined" || id === null) return;

        trackWindowOpen($("#window" + id));
        $("#window" + id).removeClass("closed");

        if ($("#window" + id).hasClass("minimizedWindow")) {
          openMinimized(id);
        } else {
          makeWindowActive(id);
        }

        fitWindow(document.getElementById("window" + id));
        // Mobile: scroll to window
        if (window.innerWidth <= 768) {
          var $target = $("#window" + id);
          if ($target.length) {
            $("html, body").stop(true).animate(
              { scrollTop: $target.offset().top - 52 },
              300
            );
          }
        }
      }

      

      // Open a window by its string key (data-window-id). Falls back even if keyToId isn't ready.
      function openWindowByKey(key) {
        if (typeof key === "undefined" || key === null) return;

        // Normal path: keyToId mapping
        if (typeof keyToId !== "undefined" && typeof keyToId[key] !== "undefined") {
          openWindow(keyToId[key]);
          return;
        }

        // Fallback: locate the window element by data-window-id
        var $win = $('#mSafrain .window[data-window-id="' + key + '"]');
        if (!$win.length) return;

        var nid = $win.attr("data-id");
        if (typeof nid !== "undefined" && nid !== null && nid !== "") {
          openWindow(nid);
          return;
        }

        // Last resort (should rarely happen): show it directly
        trackWindowOpen($win);
        $win.removeClass("closed minimizedWindow");
        $win.css("z-index", 9999);
      }

      function closeWindow(id) {
        if (typeof id === "undefined" || id === null) return;

        $("#window" + id).addClass("closed");

        focusNext();
      }

      function setupInteractions() {
        const wins = $("#mSafrain .window");
        wins.filter(".ui-draggable").draggable("destroy");
        wins.filter(".ui-resizable").resizable("destroy");
        if (!mobile.matches) {
          wins.resizable({ minWidth: 300, minHeight: 140, stop() { fitWindow(this); } });
          wins.draggable({ handle: ".windowHeader", stop() { fitWindow(this); } });
        }
      }

$("#mSafrain .window").each(function () {
  var $win = $(this);
  var key = ($win.attr("data-window-id") || ("window-" + i)).toString().trim();

  // preset base positions for main windows
  var presetPositions = {
    bysafrain: { top: 160, left: 80 },
    recent:    { top: 210, left: 580 },
    mthoughts: { top: 140, left: 700 }
  };

  var baseTop, baseLeft;

  if (presetPositions[key]) {
    baseTop  = presetPositions[key].top;
    baseLeft = presetPositions[key].left;
  } else {
    baseTop  = parseInt($win.css("top"), 10)  || 140;
    baseLeft = parseInt($win.css("left"), 10) || 140;
  }

  $win.css({ top: baseTop, left: baseLeft });
  $win.css("z-index", 1000);
  $win.attr("data-id", i);

  if (key) { keyToId[key] = i; }

  $win.attr("id", "window" + i);
  i++;
});

      setupInteractions();
      mobile.addEventListener("change", setupInteractions);
      function fitAll() {
        $(".window:visible").each(function () { fitWindow(this); });
        dismissMenus();
      }
      $(window).on("resize", fitAll);
      fitAll();
      makeWindowActive(keyToId.bysafrain);
      $(window).on("scroll", function () {
        if (!mobile.matches || $menus.is(".open")) return;
        const current = $(".window:visible").get().find(el => el.getBoundingClientRect().bottom > 80);
        if (current && !current.classList.contains("activeWindow")) makeWindowActive(current.dataset.id);
      });

      // EVENTS
      $("#mSafrain").on("mousedown", ".window", function () {
        makeWindowActive($(this).attr("data-id"));
      });

      $("#mSafrain").on("click", ".winclose", function () {
        var id = $(this).closest(".window").attr("data-id");
        closeWindow(id);
      });

      $("#mSafrain").on("click", ".winminimize", function () {
        var id = $(this).closest(".window").attr("data-id");
        minimizeWindow(id);
      });

      $("#mSafrain").on("click", ".winmaximize", function () {
        var win = $(this).closest(".window");
        win.toggleClass("fullSizeWindow");
        fitWindow(win[0]);
      });

      // Launchbar buttons (top buttons)
      $(document).on("click", ".openWindow, .by-category", function () {
        var key = $(this).attr("data-window-id");
        openWindowByKey(key);
      });

                       // Clicking items inside the mArchives window opens that archive
     $(document).on("click", "#mArchivesList li", function () {
  var key = $(this).attr("data-archive-target");
  openWindowByKey(key);

  // Lazy-load the archive feed when the archive window is opened
  switch (key) {
    case "mpoetry-archive":
      if (typeof load_mPoetry_archive === "function") load_mPoetry_archive();
      break;
    case "mthoughts-archive":
      if (typeof load_mThoughts_archive === "function") load_mThoughts_archive();
      break;
    case "mcommentary-archive":
      if (typeof load_mCommentary_archive === "function") load_mCommentary_archive();
      break;
    case "mphilosophy-archive":
      if (typeof load_mPhilosophy_archive === "function") load_mPhilosophy_archive();
      break;
    case "mlaws-archive":
      if (typeof load_mLaws_archive === "function") load_mLaws_archive();
      break;
    case "mstratagems-archive":
      if (typeof load_mStratagems_archive === "function") load_mStratagems_archive();
      break;
    case "mknowledge-archive":
      if (typeof load_mKnowledge_archive === "function") load_mKnowledge_archive();
      break;
    case "mchapters-archive":
      if (typeof load_mChapters_archive === "function") load_mChapters_archive();
      break;
    case "mletters-archive":
      if (typeof load_mLetters_archive === "function") load_mLetters_archive();
      break;
    case "mvisual-archive":
      if (typeof load_mVisual_archive === "function") load_mVisual_archive();
      break;
    case "mstudy-archive":
      if (typeof load_mStudy_archive === "function") load_mStudy_archive();
      break;
    case "mvault-archive":
      if (typeof load_mVault_archive === "function") load_mVault_archive();
      break;
    case "mvision-archive":
      if (typeof load_mVision_archive === "function") load_mVision_archive();
      break;
    case "mstory-archive":
      if (typeof load_mStory_archive === "function") load_mStory_archive();
      break;
    case "mbrush-archive":
      if (typeof load_mBrush_archive === "function") load_mBrush_archive();
      break;
  }
});

      // GA4: mMood is a persistent widget rather than a desktop window.
      $(document).on("click", "#mSound", function () {
        if (typeof window.gtag === "function") {
          window.gtag("event", "window_open", { window_name: "mMood", window_id: "mSound" });
        }
      });

      $(".desktop-icon:not(.m-pathy), #mArchivesList li").attr({role:"button", tabindex:0}).on("keydown", function(e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          this.click();
        }
      });
      $(document).on("click", ".desktop-icon, #running button", function () {
        var key = $(this).attr("data-window-id");
        const id = keyToId[key];
        if (!mobile.matches && $("#window" + id).hasClass("activeWindow")) minimizeWindow(id);
        else openWindowByKey(key);
      });

            // mVisual: click image to show alt-text popup

            // mVisual alt-text modal
      $(document).on("click", ".mvisual-item img", function () {
        var alt = $(this).closest(".mvisual-item").attr("data-alt") || "";
        if (!alt) return;
        $("#mVisualAltModalText").text(alt);
        $("#mVisualAltModal").addClass("open");
      });

      $(document).on("click", "#mVisualAltModal, #mVisualAltModal .modal-close", function (e) {
        if (e.target.id === "mVisualAltModal" || $(e.target).hasClass("modal-close")) {
          $("#mVisualAltModal").removeClass("open");
        }
      });

      /* ============================
       * TOP MENU DROPDOWNS (mMind / mBody)
       * ============================ */
      $bar.find(".topMenuButton").each(function () {
        const menu = document.getElementById(this.dataset.menuId);
        this.setAttribute("aria-controls", menu.id);
        this.addEventListener("click", e => {
          e.stopPropagation();
          const opening = !menu.classList.contains("open");
          dismissMenus();
          if (!opening) return;
          menu.classList.add("open");
          menu.style.left = Math.max(0, Math.min(this.getBoundingClientRect().left,
            innerWidth - menu.offsetWidth)) + "px";
          this.setAttribute("aria-expanded", "true");
          markNavigation();
          if (!e.detail) menu.querySelector("button").focus();
        });
      });
      $(document).on("click", dismissMenus).on("keydown", e => {
        const menu = document.querySelector(".top-dropdown.open");
        if (!menu) return;
        if (e.key === "Escape") {
          dismissMenus();
          $bar.find('[aria-controls="' + menu.id + '"]').trigger("focus");
        } else if (["ArrowDown","ArrowUp"].includes(e.key)) {
          e.preventDefault();
          const items = Array.from(menu.querySelectorAll("button"));
          const index = items.indexOf(document.activeElement);
          items[(index + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus();
        }
      });
      $bar.on("scroll", dismissMenus);

      function italicise(node) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          if (!node.matches("script, style, textarea, input, .m-prefix, [contenteditable]"))
            Array.from(node.childNodes).forEach(italicise);
          return;
        }
        if (node.nodeType !== Node.TEXT_NODE || !/\bm(?=[A-Z])/.test(node.data) ||
            node.parentElement?.closest("textarea, script, style, [contenteditable], .m-prefix")) return;
        const pieces = node.data.split(/\bm(?=[A-Z])/);
        const fragment = document.createDocumentFragment();
        fragment.append(pieces.shift());
        for (const part of pieces) {
          const prefix = document.createElement("i");
          prefix.className = "m-prefix";
          prefix.textContent = "m";
          fragment.append(prefix, part);
        }
        node.replaceWith(fragment);
      }
      const root = document.getElementById("mSafrain");
      italicise(root);
      new MutationObserver(records => records.forEach(record => {
        record.addedNodes.forEach(italicise);
      })).observe(root, { childList: true, subtree: true });

     // Initial Blogger feed loads
// (loads the main “recent posts” panels immediately)
// (loads archives too, but only if the archive containers exist on the page)
if (typeof load_mMe === "function") load_mMe();
if (typeof load_Recent === "function") load_Recent();
if (typeof load_mThoughts === "function") load_mThoughts();
if (typeof load_mCommentary === "function") load_mCommentary();

// Recent panels (optional but recommended)
if (typeof load_mChapters === "function") load_mChapters();
if (typeof load_mKnowledge === "function") load_mKnowledge();
if (typeof load_mLaws === "function") load_mLaws();

// Archives (THIS fixes your issue)
if (document.getElementById("mChaptersArchive") && typeof load_mChapters_archive === "function") {
  load_mChapters_archive();
}
if (document.getElementById("mKnowledgeArchive") && typeof load_mKnowledge_archive === "function") {
  load_mKnowledge_archive();
}
if (document.getElementById("mCommentaryArchive") && typeof load_mCommentary_archive === "function") {
  load_mCommentary_archive();
}
if (document.getElementById("mLawsArchive") && typeof load_mLaws_archive === "function") {
  load_mLaws_archive();
}
      });
  } // end initDesktopUI

  function waitForjQuery() {
    if (window.jQuery && typeof window.jQuery === "function") {
      initDesktopUI(window.jQuery);
    } else {
      setTimeout(waitForjQuery, 100);
    }
  }

  waitForjQuery();
})(); // end IIFE

/***************************
 * 2. BLOGGER FEED HELPERS *
 ***************************/
var BLOG_BASE = "https://msafrain.blogspot.com/feeds/posts/default";
// Archive feeds retrieve every available page, not just the first 50 posts.
var archiveFeedRequests = {};
function bloggerArchiveAll(label, pageSize, callbackName) {
  var previous = archiveFeedRequests[callbackName];
  if (previous && previous.loading) return;
  var state = { loading: true, entries: [] };
  archiveFeedRequests[callbackName] = state;
  var page = 1;
  var size = pageSize || 50;

  function finish() {
    state.loading = false;
    var handler = window[callbackName];
    if (typeof handler === "function") {
      handler({ feed: { entry: state.entries } });
    }
  }

  function fetchPage() {
    var name = "__archivePage_" + callbackName + "_" + page;
    var src = BLOG_BASE + (label ? "/-/" + encodeURIComponent(label) : "") +
      "?alt=json-in-script&callback=" + name +
      "&max-results=" + size + "&start-index=" + (1 + (page - 1) * size);
    var script = document.createElement("script");
    var completed = false;
    function cleanup() {
      delete window[name];
      if (script.parentNode) script.parentNode.removeChild(script);
    }
    window[name] = function (json) {
      if (completed) return;
      completed = true;
      var entries = json && json.feed && json.feed.entry ? json.feed.entry : [];
      state.entries = state.entries.concat(entries);
      var total = json && json.feed && json.feed["openSearch$totalResults"] &&
        parseInt(json.feed["openSearch$totalResults"].$t, 10);
      cleanup();
      if (entries.length === size && (!Number.isFinite(total) || state.entries.length < total)) {
        page++;
        fetchPage();
      } else {
        finish();
      }
    };
    script.onerror = function () {
      if (completed) return;
      completed = true;
      cleanup();
      finish();
    };
    script.src = src;
    document.body.appendChild(script);
  }
  fetchPage();
}

function bloggerJsonp(label, maxResults, callbackName) {
  if (/_archive$/.test(callbackName)) {
    bloggerArchiveAll(label, maxResults, callbackName);
    return;
  }
  var src = BLOG_BASE;
  if (label) {
    src += "/-/" + encodeURIComponent(label);
  }
  src += "?alt=json-in-script&callback=" + callbackName;
  if (maxResults) {
    src += "&max-results=" + maxResults;
  }

  var s = document.createElement("script");
  s.type = "text/javascript";
  s.src = src;
  document.body.appendChild(s);
}

function extractContent(entry) {
  if (!entry) return "";
  if (entry.content && entry.content.$t) return entry.content.$t;
  if (entry.summary && entry.summary.$t) return entry.summary.$t;
  return "";
}

function formatDate(entry) {
  if (!entry || !entry.published || !entry.published.$t) return "";
  var d = new Date(entry.published.$t);
  if (isNaN(d.getTime())) return "";
  var day = String(d.getDate()).padStart(2, "0");
  var month = d.toLocaleString("en-US", { month: "short" });
  var year = d.getFullYear();
  return day + " " + month + " " + year;
}

function stripHtml(html) {
  if (!html) return "";
  return html.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

function escapeHtml(str) {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Use title if available, otherwise first 80 chars of content
function getTitleOrSnippet(entry) {
  var title =
    entry && entry.title && entry.title.$t
      ? entry.title.$t.trim()
      : "";

  if (title) return title;

  var content = stripHtml(extractContent(entry));
  if (!content) return "(untitled)";
  if (content.length <= 80) return content;
  return content.substring(0, 80) + "...";
}

/********************************
 * 3. FEED LOADERS (MAIN + ARCH) *
 ********************************/

/* ===== Recent (all labels/categories) ===== */
function load_Recent() {
  bloggerJsonp(null, 6, "handle_Recent");
}

function handle_Recent(json) {
  var el = document.getElementById("RecentContent");
  if (!el) return;

  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No recent posts yet.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    if (idx > 0) html += "<hr>";
    if (dateStr) {
      html += '<div class="post-date">' + dateStr + "</div>";
    }
    html += content;
  });

  el.innerHTML = html;
}

/* ===== mPoetry (label: mPoetry) ===== */
function load_mPoetry() {
  bloggerJsonp("mPoetry", 6, "handle_mPoetry");
}
function handle_mPoetry(json) {
  var el = document.getElementById("mPoetryContent");
  if (!el) return;
  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No mPoetry posts yet.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    if (idx > 0) html += "<hr>";
    if (dateStr) {
      html += '<div class="post-date">' + dateStr + "</div>";
    }
    html += content;
  });

  el.innerHTML = html;
}

function load_mPoetry_archive() {
  bloggerJsonp("mPoetry", 50, "handle_mPoetry_archive");
}
function handle_mPoetry_archive(json) {
  var el = document.getElementById("mPoetryArchive");
  if (!el) return;

  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No mPoetry archives.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    if (idx > 0) html += "<hr>";
    if (dateStr) {
      html += '<div class="post-date">' + dateStr + "</div>";
    }
    html += content;
  });

  el.innerHTML = html;
}

/* ===== mThoughts (label: mThoughts) ===== */
function load_mThoughts() {
  bloggerJsonp("mThoughts", 6, "handle_mThoughts");
}
function handle_mThoughts(json) {
  var el = document.getElementById("mThoughts");
  if (!el) return;
  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No recent mThoughts.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";
    html += content;
  });

  el.innerHTML = html;
}

function load_mThoughts_archive() {
  bloggerJsonp("mThoughts", 50, "handle_mThoughts_archive");
}
function handle_mThoughts_archive(json) {
  var el = document.getElementById("mThoughtsArchive");
  if (!el) return;

  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No mThoughts archives.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";
    html += content;
  });

  el.innerHTML = html;
}

/* ===== mCommentary (label: mCommentary) ===== */
function load_mCommentary() {
  bloggerJsonp("mCommentary", 6, "handle_mCommentary");
}
function handle_mCommentary(json) {
  var el = document.getElementById("mCommentaryContent");
  if (!el) return;
  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No mCommentary posts.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";
    html += content;
  });

  el.innerHTML = html;
}

function load_mCommentary_archive() {
  bloggerJsonp("mCommentary", 50, "handle_mCommentary_archive");
}
function handle_mCommentary_archive(json) {
  var el = document.getElementById("mCommentaryArchive");
  if (!el) return;

  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No mCommentary archives.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";
    html += content;
  });

  el.innerHTML = html;
}

/* ===== mChapters (label: mChapters) ===== */
function load_mChapters() {
  bloggerJsonp("mChapters", 6, "handle_mChapters");
}
function handle_mChapters(json) {
  var el = document.getElementById("mChaptersContent");
  if (!el) return;
  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No mChapters posts yet.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";
    html += content;
  });

  el.innerHTML = html;
}

/* ===== mChapters (label: mChapters) ===== */
function load_mChapters_archive() {
  // keep this smaller & consistent first (you can increase later)
  bloggerJsonp("mChapters", 50, "handle_mChapters_archive");
}

function handle_mChapters_archive(json) {
  var el = document.getElementById("mChaptersArchive");
  if (!el) return;

  var entries = json && json.feed && json.feed.entry ? json.feed.entry : [];
  if (!entries.length) {
    el.textContent = "No mChapters Archives yet (check Blogger label spelling: mChapters).";
    return;
  }

  var html = "";
  entries.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";
    html += content;
  });

  el.innerHTML = html;
}

/* ===== mKnowledge (label: mKnowledge) ===== */
function load_mKnowledge() {
  bloggerJsonp("mKnowledge", 6, "handle_mKnowledge");
}
function handle_mKnowledge(json) {
  var el = document.getElementById("mKnowledgeContent");
  if (!el) return;
  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No mKnowledge posts yet.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";
    html += content;
  });

  el.innerHTML = html;
}

/* ===== mKnowledge (label: mKnowledge) ===== */
function load_mKnowledge_archive() {
  bloggerJsonp("mKnowledge", 50, "handle_mKnowledge_archive");
}

function handle_mKnowledge_archive(json) {
  var el = document.getElementById("mKnowledgeArchive");
  if (!el) return;

  var entries = json && json.feed && json.feed.entry ? json.feed.entry : [];
  if (!entries.length) {
    el.textContent = "No mKnowledge Archives yet (check Blogger label spelling: mKnowledge).";
    return;
  }

  var html = "";
  entries.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";
    html += content;
  });

  el.innerHTML = html;
}

/* ===== mLetters (label: mLetters) ===== */
function load_mLetters() {
  bloggerJsonp("mLetters", 6, "handle_mLetters");
}
function handle_mLetters(json) {
  var el = document.getElementById("mLettersContent");
  var badge = document.getElementById("envelope-badge");

  if (badge) {
    var count = json && json.feed && json.feed.entry ? json.feed.entry.length : 0;
    if (count > 6) count = 6;
    badge.textContent = count;
  }

  if (!el) return;
  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No letters.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    if (idx > 0) html += '<div style="height:10px;"></div>';
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";
    html += content;
  });

  el.innerHTML = html;
}

function load_mLetters_archive() {
  bloggerJsonp("mLetters", 50, "handle_mLetters_archive");
}
function handle_mLetters_archive(json) {
  var el = document.getElementById("mLettersArchive");
  if (!el) return;

  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No letter archives.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    if (idx > 0) html += '<div style="height:10px;"></div>';
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";
    html += content;
  });

  el.innerHTML = html;
}

/* ===== mVision (label: mVision) ===== */
function load_mVision() {
  bloggerJsonp("mVision", 6, "handle_mVision");
}
function handle_mVision(json) {
  var el = document.getElementById("mVisionContent");
  if (!el) return;

  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No mVision posts.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    var temp = document.createElement("div");
    temp.innerHTML = content;
    var imgs = temp.querySelectorAll("img");

    var altText = temp.textContent.trim();
    if (!altText && entry.title && entry.title.$t) altText = entry.title.$t.trim();
    if (!altText && imgs.length > 0) altText = (imgs[0].getAttribute("alt") || "").trim();

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";

    if (imgs.length) {
      imgs.forEach(function (img) {
        var src = img.getAttribute("src") || img.getAttribute("data-src") || img.getAttribute("data-original") || "";
        html += '<div class="mvisual-item" data-alt="' + escapeHtml(altText) + '"><img src="' + src + '" alt=""></div>';
      });
    } else {
      html += content;
    }
  });

  el.innerHTML = html;
}

function load_mVision_archive() {
  bloggerJsonp("mVision", 50, "handle_mVision_archive");
}
function handle_mVision_archive(json) {
  var el = document.getElementById("mVisionArchive");
  if (!el) return;

  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No mVision archives.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    var temp = document.createElement("div");
    temp.innerHTML = content;
    var imgs = temp.querySelectorAll("img");

    var altText = temp.textContent.trim();
    if (!altText && entry.title && entry.title.$t) altText = entry.title.$t.trim();
    if (!altText && imgs.length > 0) altText = (imgs[0].getAttribute("alt") || "").trim();

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";

    if (imgs.length) {
      imgs.forEach(function (img) {
        var src = img.getAttribute("src") || img.getAttribute("data-src") || img.getAttribute("data-original") || "";
        html += '<div class="mvisual-item" data-alt="' + escapeHtml(altText) + '"><img src="' + src + '" alt=""></div>';
      });
    } else {
      html += content;
    }
  });

  el.innerHTML = html;
}

/* ===== mBrush (label: mBrush) ===== */
function load_mBrush() {
  bloggerJsonp("mBrush", 6, "handle_mBrush");
}
function handle_mBrush(json) {
  var el = document.getElementById("mBrushContent");
  if (!el) return;

  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No mBrush posts.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    var temp = document.createElement("div");
    temp.innerHTML = content;
    var imgs = temp.querySelectorAll("img");

    var altText = temp.textContent.trim();
    if (!altText && entry.title && entry.title.$t) altText = entry.title.$t.trim();
    if (!altText && imgs.length > 0) altText = (imgs[0].getAttribute("alt") || "").trim();

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";

    if (imgs.length) {
      imgs.forEach(function (img) {
        var src = img.getAttribute("src") || img.getAttribute("data-src") || img.getAttribute("data-original") || "";
        html += '<div class="mvisual-item" data-alt="' + escapeHtml(altText) + '"><img src="' + src + '" alt=""></div>';
      });
    } else {
      html += content;
    }
  });

  el.innerHTML = html;
}

function load_mBrush_archive() {
  bloggerJsonp("mBrush", 50, "handle_mBrush_archive");
}
function handle_mBrush_archive(json) {
  var el = document.getElementById("mBrushArchive");
  if (!el) return;

  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No mBrush archives.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    var temp = document.createElement("div");
    temp.innerHTML = content;
    var imgs = temp.querySelectorAll("img");

    var altText = temp.textContent.trim();
    if (!altText && entry.title && entry.title.$t) altText = entry.title.$t.trim();
    if (!altText && imgs.length > 0) altText = (imgs[0].getAttribute("alt") || "").trim();

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";

    if (imgs.length) {
      imgs.forEach(function (img) {
        var src = img.getAttribute("src") || img.getAttribute("data-src") || img.getAttribute("data-original") || "";
        html += '<div class="mvisual-item" data-alt="' + escapeHtml(altText) + '"><img src="' + src + '" alt=""></div>';
      });
    } else {
      html += content;
    }
  });

  el.innerHTML = html;
}

/* ===== mStory (label: mStory) ===== */
function load_mStory() {
  bloggerJsonp("mStory", 6, "handle_mStory");
}
function handle_mStory(json) {
  var el = document.getElementById("mStoryContent");
  if (!el) return;
  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No mStory posts.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    var temp = document.createElement("div");
    temp.innerHTML = content;
    var imgs = temp.querySelectorAll("img");

    var altText = temp.textContent.trim();
    if (!altText && entry.title && entry.title.$t) altText = entry.title.$t.trim();
    if (!altText && imgs.length > 0) altText = (imgs[0].getAttribute("alt") || "").trim();

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";

    if (imgs.length) {
      imgs.forEach(function (img) {
        var src = img.getAttribute("src") || img.getAttribute("data-src") || img.getAttribute("data-original") || "";
        html += '<div class="mvisual-item" data-alt="' + escapeHtml(altText) + '"><img src="' + src + '" alt=""></div>';
      });
    } else {
      html += content;
    }
  });

  el.innerHTML = html;
}

function load_mStory_archive() {
  bloggerJsonp("mStory", 50, "handle_mStory_archive");
}
function handle_mStory_archive(json) {
  var el = document.getElementById("mStoryArchive");
  if (!el) return;

  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No mStory archives.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    var temp = document.createElement("div");
    temp.innerHTML = content;
    var imgs = temp.querySelectorAll("img");

    var altText = temp.textContent.trim();
    if (!altText && entry.title && entry.title.$t) altText = entry.title.$t.trim();
    if (!altText && imgs.length > 0) altText = (imgs[0].getAttribute("alt") || "").trim();

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";

    if (imgs.length) {
      imgs.forEach(function (img) {
        var src = img.getAttribute("src") || img.getAttribute("data-src") || img.getAttribute("data-original") || "";
        html += '<div class="mvisual-item" data-alt="' + escapeHtml(altText) + '"><img src="' + src + '" alt=""></div>';
      });
    } else {
      html += content;
    }
  });

  el.innerHTML = html;
}

/* ===== mVisual (label: mVisual) ===== */
function load_mVisual() {
  bloggerJsonp("mVisual", 6, "handle_mVisual");
}
function handle_mVisual(json) {
  var el = document.getElementById("mVisualContent");
  if (!el) return;
  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No mVisual posts.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    var temp = document.createElement("div");
    temp.innerHTML = content;
    var imgs = temp.querySelectorAll("img");

    var altText = temp.textContent.trim();
    if (!altText && entry.title && entry.title.$t) altText = entry.title.$t.trim();
    if (!altText && imgs.length > 0) altText = (imgs[0].getAttribute("alt") || "").trim();

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";

    if (imgs.length) {
      imgs.forEach(function (img) {
        var src = img.getAttribute("src") || img.getAttribute("data-src") || img.getAttribute("data-original") || "";
        html += '<div class="mvisual-item" data-alt="' + escapeHtml(altText) + '"><img src="' + src + '" alt=""></div>';
      });
    } else {
      html += content;
    }
  });

  el.innerHTML = html;
}

function load_mVisual_archive() {
  bloggerJsonp("mVisual", 50, "handle_mVisual_archive");
}
function handle_mVisual_archive(json) {
  var el = document.getElementById("mVisualArchive");
  if (!el) return;

  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No archives.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    var temp = document.createElement("div");
    temp.innerHTML = content;
    var imgs = temp.querySelectorAll("img");

    var altText = temp.textContent.trim();
    if (!altText && entry.title && entry.title.$t) altText = entry.title.$t.trim();
    if (!altText && imgs.length > 0) altText = (imgs[0].getAttribute("alt") || "").trim();

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";

    if (imgs.length) {
      imgs.forEach(function (img) {
        var src = img.getAttribute("src") || img.getAttribute("data-src") || img.getAttribute("data-original") || "";
        html += '<div class="mvisual-item" data-alt="' + escapeHtml(altText) + '"><img src="' + src + '" alt=""></div>';
      });
    } else {
      html += content;
    }
  });

  el.innerHTML = html;
}

/* ===== mLaws (label: mLaws) ===== */
function load_mLaws() {
  bloggerJsonp("mLaws", 6, "handle_mLaws");
}
function handle_mLaws(json) {
  var el = document.getElementById("mLawsContent");
  if (!el) return;
  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No mLaws posts.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";
    html += content;
  });

  el.innerHTML = html;
}

function load_mLaws_archive() {
  bloggerJsonp("mLaws", 50, "handle_mLaws_archive");
}
function handle_mLaws_archive(json) {
  var el = document.getElementById("mLawsArchive");
  if (!el) return;

  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No mLaws archives.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";
    html += content;
  });

  el.innerHTML = html;
}

/* ===== mPhilosophy (label: mPhilosophy) ===== */
function load_mPhilosophy() {
  bloggerJsonp("mPhilosophy", 6, "handle_mPhilosophy");
}
function handle_mPhilosophy(json) {
  var el = document.getElementById("mPhilosophyContent");
  if (!el) return;
  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No mPhilosophy posts.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";
    html += content;
  });

  el.innerHTML = html;
}

function load_mPhilosophy_archive() {
  bloggerJsonp("mPhilosophy", 50, "handle_mPhilosophy_archive");
}
function handle_mPhilosophy_archive(json) {
  var el = document.getElementById("mPhilosophyArchive");
  if (!el) return;

  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No archives.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";
    html += content;
  });

  el.innerHTML = html;
}

/* ===== mStudy (label: mStudy) ===== */
function load_mStudy() {
  bloggerJsonp("mStudy", 6, "handle_mStudy");
}
function handle_mStudy(json) {
  var el = document.getElementById("mStudyContent");
  if (!el) return;
  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No mStudy posts.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";
    html += content;
  });

  el.innerHTML = html;
}

function load_mStudy_archive() {
  bloggerJsonp("mStudy", 50, "handle_mStudy_archive");
}
function handle_mStudy_archive(json) {
  var el = document.getElementById("mStudyArchive");
  if (!el) return;

  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No archives.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";
    html += content;
  });

  el.innerHTML = html;
}

/* ===== mVault (label: mVault) ===== */
function load_mVault() {
  bloggerJsonp("mVault", 6, "handle_mVault");
}
function handle_mVault(json) {
  var el = document.getElementById("mVaultContent");
  if (!el) return;
  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No mVault posts.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);
    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";
    html += content;
  });
  el.innerHTML = html;
}

function load_mVault_archive() {
  bloggerJsonp("mVault", 50, "handle_mVault_archive");
}
function handle_mVault_archive(json) {
  var el = document.getElementById("mVaultArchive");
  if (!el) return;
  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No archives.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);
    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";
    html += content;
  });
  el.innerHTML = html;
}

/* ===== mStratagems (label: mStratagems) ===== */
function load_mStratagems() {
  bloggerJsonp("mStratagems", 6, "handle_mStratagems");
}
function handle_mStratagems(json) {
  var el = document.getElementById("mStratagemsContent");
  if (!el) return;
  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No mStratagems posts.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";
    html += content;
  });

  el.innerHTML = html;
}

function load_mStratagems_archive() {
  bloggerJsonp("mStratagems", 50, "handle_mStratagems_archive");
}
function handle_mStratagems_archive(json) {
  var el = document.getElementById("mStratagemsArchiveContent");
  if (!el) return;

  if (!json || !json.feed || !json.feed.entry || !json.feed.entry.length) {
    el.textContent = "No archives.";
    return;
  }

  var html = "";
  json.feed.entry.forEach(function (entry, idx) {
    var content = extractContent(entry);
    var dateStr = formatDate(entry);

    if (idx > 0) html += "<hr>";
    if (dateStr) html += '<div class="post-date">' + dateStr + "</div>";
    html += content;
  });

  el.innerHTML = html;
}

