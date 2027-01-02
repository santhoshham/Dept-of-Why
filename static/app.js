// Dept of Why: theme toggle, progress tracking and topic-page filters.
// Progress is kept in this browser only (localStorage), so no account is needed.
(function () {
  var THEME_KEY = "devv:theme";
  var store = window.Devv; // defined in store.js
  // A live view of saved progress: { "rust/some-question": "done" or "revise" }.
  var progress = store.allProgress();

  // ----- Theme -----
  var themeToggle = document.getElementById("theme-toggle");
  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      var next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch (error) {}
      document.dispatchEvent(new Event("devv:theme"));
    });
  }

  // ----- Spotlight that follows the pointer over cards -----
  document.querySelectorAll(".topic-card, .step, .pager-link").forEach(function (card) {
    card.classList.add("spot");
    card.addEventListener("pointermove", function (event) {
      var box = card.getBoundingClientRect();
      card.style.setProperty("--mx", event.clientX - box.left + "px");
      card.style.setProperty("--my", event.clientY - box.top + "px");
    });
  });

  // ----- Page background: a field of dots that reacts to the mouse -----
  // The dots are drawn once and then left alone. When the mouse moves, only the
  // small area around it is drawn again, so a page nobody touches costs nothing.
  var canvas = document.getElementById("hero-dots");
  if (canvas) {
    var ctx = canvas.getContext("2d");
    var hero = canvas.parentElement;
    var GAP = 30; // distance between dots
    var REACH = 180; // how far the mouse's glow spreads
    var FADE = 0.7; // below this part of the height the dots fade out
    var AWAY = { x: -9999, y: -9999 };
    var pointer = AWAY;
    var drawnAt = AWAY; // where the glow is on the canvas now
    var waiting = false; // a redraw is already planned for the next frame
    var width = 0;
    var height = 0;
    var dotColor = "";
    var glowColor = "";

    function readColors() {
      var styles = getComputedStyle(document.documentElement);
      dotColor = styles.getPropertyValue("--text").trim();
      glowColor = styles.getPropertyValue("--brand").trim();
    }

    function dot(x, y, radius, color, alpha) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Redraws whole squares of the grid, so no dot is ever cut in half.
    function paint(left, top, right, bottom) {
      left = Math.max(0, Math.floor(left / GAP) * GAP);
      top = Math.max(0, Math.floor(top / GAP) * GAP);
      right = Math.min(width, Math.ceil(right / GAP) * GAP);
      bottom = Math.min(height, Math.ceil(bottom / GAP) * GAP);
      if (right <= left || bottom <= top) return;
      ctx.clearRect(left, top, right - left, bottom - top);
      for (var y = top + GAP / 2; y < bottom; y += GAP) {
        var fade = Math.min(1, (1 - y / height) / (1 - FADE));
        for (var x = left + GAP / 2; x < right; x += GAP) {
          var dx = x - pointer.x;
          var dy = y - pointer.y;
          var distance = Math.sqrt(dx * dx + dy * dy) || 1;
          var near = Math.max(0, 1 - distance / REACH);
          // Dots close to the mouse are pushed away from it.
          var px = x + (dx / distance) * near * 12;
          var py = y + (dy / distance) * near * 12;
          dot(px, py, 1.1, dotColor, 0.16 * fade);
          if (near > 0.03) dot(px, py, 1.1 + near * 2.4, glowColor, near * fade);
        }
      }
    }

    function paintAround(spot) {
      if (spot === AWAY) return;
      var edge = REACH + GAP;
      paint(spot.x - edge, spot.y - edge, spot.x + edge, spot.y + edge);
    }

    function moveGlow(spot) {
      pointer = spot;
      if (waiting) return;
      waiting = true;
      requestAnimationFrame(function () {
        waiting = false;
        paintAround(drawnAt); // take the old glow away
        paintAround(pointer);
        drawnAt = pointer;
      });
    }

    function paintAll() {
      paint(0, 0, width, height);
      drawnAt = pointer;
    }

    function resize() {
      var ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = hero.clientWidth;
      height = hero.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      paintAll();
    }

    hero.addEventListener("pointermove", function (event) {
      if (event.pointerType === "touch") return; // a finger is scrolling, not pointing
      var box = hero.getBoundingClientRect();
      moveGlow({ x: event.clientX - box.left, y: event.clientY - box.top });
    });
    hero.addEventListener("pointerleave", function () {
      moveGlow(AWAY);
    });
    document.addEventListener("devv:theme", function () {
      readColors();
      paintAll();
    });

    readColors();
    resize();
    if ("ResizeObserver" in window) {
      new ResizeObserver(function () {
        if (hero.clientWidth !== width || hero.clientHeight !== height) resize();
      }).observe(hero);
    } else {
      window.addEventListener("resize", resize);
    }
  }

  // ----- Progress shown on lists and topic cards -----
  function paintRows() {
    var seen = store.allSeen();
    var rows = document.querySelectorAll(".q-row");
    rows.forEach(function (row) {
      var id = row.dataset.id;
      var status = progress[id];
      var visited = seen.indexOf(id) !== -1;
      row.classList.toggle("is-done", status === "done");
      row.classList.toggle("is-revise", status === "revise");
      row.classList.toggle("is-seen", visited && !status);

      var state = row.querySelector(".q-state");
      if (!state) return;
      var words = status === "done" ? "Done" : status === "revise" ? "Revise" : visited ? "Already visited" : "";
      state.textContent = words;
      state.hidden = !words;
    });
  }

  function paintTopics() {
    document.querySelectorAll("[data-topic]").forEach(function (box) {
      var total = Number(box.dataset.count);
      var prefix = box.dataset.topic + "/";
      var done = Object.keys(progress).filter(function (id) {
        return id.indexOf(prefix) === 0 && progress[id] === "done";
      }).length;
      done = Math.min(done, total);

      var bar = box.querySelector(".progress-bar");
      if (bar) bar.style.width = total ? (done / total) * 100 + "%" : "0";
    });
    paintTopicNext();
  }

  // Topic page: a link to the first question that was never opened.
  function paintTopicNext() {
    var link = document.getElementById("topic-next");
    if (!link) return;
    var seen = store.allSeen();
    var rows = Array.prototype.slice.call(document.querySelectorAll(".q-row"));
    var unseen = rows.filter(function (row) {
      return seen.indexOf(row.dataset.id) === -1 && progress[row.dataset.id] !== "done";
    });
    link.hidden = unseen.length === rows.length; // nothing opened yet: no need to point the way
    if (unseen.length) {
      link.href = unseen[0].getAttribute("href");
      link.textContent = "Continue: " + unseen[0].querySelector(".q-title").textContent + " →";
    } else {
      link.href = "#questions";
      link.textContent = "You have opened every question here.";
    }
  }

  // ----- Question page: "Got it" / "Need to revise" -----
  var article = document.querySelector("[data-question-id]");
  if (article) {
    var questionId = article.dataset.questionId;
    store.markSeen(questionId);
    var markButtons = article.querySelectorAll("[data-mark]");

    function paintMarks() {
      markButtons.forEach(function (button) {
        var active = progress[questionId] === button.dataset.mark;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    markButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        // Clicking the active button again clears the mark.
        var same = progress[questionId] === button.dataset.mark;
        store.setStatus(questionId, same ? null : button.dataset.mark);
        paintMarks();
        paintNavProgress();
        if (progress[questionId]) {
          showNextRandom();
          if (button.dataset.mark === "done") {
            burst(button);
            praise(questionId);
          }
        }
      });
    });
    paintMarks();
  }

  // ----- Topic page: search and filter chips -----
  var search = document.getElementById("q-search");
  var chips = document.querySelectorAll(".chip");
  var emptyNote = document.getElementById("q-empty");
  var activeFilter = "all";

  function matchesFilter(row) {
    var status = progress[row.dataset.id];
    switch (activeFilter) {
      case "important":
        return row.dataset.important === "true";
      case "unseen":
        return store.allSeen().indexOf(row.dataset.id) === -1;
      case "todo":
        return status !== "done";
      case "revise":
        return status === "revise";
      case "easy":
      case "medium":
      case "hard":
        return row.dataset.difficulty === activeFilter;
      default:
        return true;
    }
  }

  function applyFilters() {
    var words = search ? search.value.toLowerCase().replace(/['’]/g, "").replace(/#/g, " ").split(/\s+/).filter(Boolean) : [];
    var visible = 0;
    document.querySelectorAll(".q-row").forEach(function (row) {
      var text = (row.textContent + " " + row.dataset.id + " " + (row.dataset.tags || "")).toLowerCase().replace(/['’]/g, "");
      var show =
        matchesFilter(row) &&
        words.every(function (word) {
          return text.indexOf(word) !== -1;
        });
      row.hidden = !show;
      if (show) visible += 1;
    });
    if (emptyNote) emptyNote.hidden = visible > 0;
  }

  if (search) {
    search.addEventListener("input", applyFilters);
    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        activeFilter = chip.dataset.filter;
        chips.forEach(function (other) {
          other.classList.toggle("is-active", other === chip);
          other.setAttribute("aria-pressed", other === chip ? "true" : "false");
        });
        applyFilters();
      });
    });
  }

  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ----- The list of every question, fetched once when first needed -----
  var indexPromise = null;
  function loadIndex() {
    if (!indexPromise) {
      indexPromise = store.loadQuestions().then(function (list) {
        if (!list.length) indexPromise = null; // the download failed: try again next time
        return list;
      });
    }
    return indexPromise;
  }

  // Picks a random question, preferring ones not marked done yet.
  function pickRandom(list, topicSlug, excludeId) {
    var pool = list.filter(function (q) {
      return q.id !== excludeId && (!topicSlug || q.id.indexOf(topicSlug + "/") === 0);
    });
    var fresh = pool.filter(function (q) {
      return progress[q.id] !== "done";
    });
    var from = fresh.length ? fresh : pool;
    return from[Math.floor(Math.random() * from.length)];
  }

  function goRandom(topicSlug, excludeId) {
    loadIndex().then(function (list) {
      var q = pickRandom(list, topicSlug, excludeId);
      if (q) window.location.href = "/" + q.id + "/";
    });
  }

  // ----- "3 / 14 done" in the top bar -----
  var navProgress = document.getElementById("nav-progress");
  function paintNavProgress() {
    if (!navProgress) return;
    loadIndex().then(function (list) {
      if (!list.length) return;
      var done = list.filter(function (q) {
        return progress[q.id] === "done";
      }).length;
      var streak = store.streak().current;
      navProgress.textContent = (streak > 1 ? streak + "-day streak · " : "") + done + " / " + list.length + " done";
      navProgress.hidden = false;
    });
  }

  // ----- Home page: show a few starter questions, and the rest on request -----
  var startList = document.getElementById("start-list");
  var startMore = document.getElementById("start-more");
  var START_SHOWN = 6;
  if (startList && startMore) {
    var startRows = Array.prototype.slice.call(startList.querySelectorAll(".q-row"));
    var startOpen = false;
    function paintStart() {
      startRows.forEach(function (row, position) {
        row.hidden = !startOpen && position >= START_SHOWN;
      });
      startMore.textContent = startOpen ? "Show fewer" : "Show all " + startRows.length;
      startMore.setAttribute("aria-expanded", startOpen ? "true" : "false");
    }
    if (startRows.length > START_SHOWN) {
      startMore.hidden = false;
      startMore.addEventListener("click", function () {
        startOpen = !startOpen;
        paintStart();
        if (!startOpen) startList.scrollIntoView({ block: "nearest" });
      });
      paintStart();
    }
  }

  // ----- Home page: back to the last question that is not finished -----
  function paintContinue() {
    var box = document.getElementById("continue");
    if (!box) return;
    loadIndex().then(function (list) {
      var titles = {};
      list.forEach(function (q) {
        titles[q.id] = q.title;
      });
      var last = store.allSeen().reverse().filter(function (id) {
        return titles[id] && progress[id] !== "done";
      })[0];
      box.hidden = !last;
      if (!last) return;
      document.getElementById("continue-link").href = "/" + last + "/";
      document.getElementById("continue-title").textContent = titles[last];
    });
  }
  paintContinue();
  document.addEventListener("devv:progress", paintContinue);

  // ----- Question page: links to the parts of a long answer -----
  var outline = document.getElementById("outline");
  if (outline) {
    var parts = document.querySelectorAll("#answer-text > h2");
    parts.forEach(function (part, position) {
      part.id = "part-" + (position + 1);
      var link = document.createElement("a");
      link.href = "#" + part.id;
      link.textContent = part.textContent;
      outline.appendChild(link);
    });
    outline.hidden = parts.length < 3;
  }

  // ----- Question page: how far you are in the open answer -----
  var answerBox = document.querySelector("details.answer");
  if (answerBox) {
    var readBar = document.createElement("span");
    readBar.className = "read-bar";
    readBar.setAttribute("aria-hidden", "true");
    document.querySelector(".nav").appendChild(readBar);
    var paintRead = function () {
      var box = document.getElementById("answer-text").getBoundingClientRect();
      var share = answerBox.open && box.height ? (window.innerHeight - box.top) / box.height : 0;
      readBar.style.transform = "scaleX(" + Math.max(0, Math.min(1, share)) + ")";
    };
    window.addEventListener("scroll", paintRead, { passive: true });
    window.addEventListener("resize", paintRead);
    answerBox.addEventListener("toggle", paintRead);
  }

  // ----- Small screens: the menu button opens the list of links -----
  var menuButton = document.getElementById("menu-toggle");
  var navBar = document.querySelector(".nav");
  function setMenu(open) {
    navBar.classList.toggle("is-open", open);
    menuButton.setAttribute("aria-expanded", open ? "true" : "false");
  }
  if (menuButton && navBar) {
    menuButton.addEventListener("click", function () {
      setMenu(!navBar.classList.contains("is-open"));
    });
    // Close after choosing a link (same-page links such as Topics do not reload).
    document.getElementById("nav-links").addEventListener("click", function () {
      setMenu(false);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") setMenu(false);
    });
  }

  // Progress can change without a page load (another tab marks a question).
  document.addEventListener("devv:progress", function () {
    paintRows();
    paintTopics();
    paintNavProgress();
  });

  // Types a text out letter by letter.
  var typingTimer = null;
  function typeOut(element, text) {
    clearInterval(typingTimer);
    if (reducedMotion) {
      element.textContent = text;
      return;
    }
    var shown = 0;
    element.textContent = "";
    typingTimer = setInterval(function () {
      shown += 1;
      element.textContent = text.slice(0, shown);
      if (shown >= text.length) clearInterval(typingTimer);
    }, 24);
  }

  // ----- Home page: the "try one now" card -----
  var tryCard = document.getElementById("try-card");
  if (tryCard) {
    var tryTitle = document.getElementById("try-title");
    var tryMeta = document.getElementById("try-meta");
    var tryGo = document.getElementById("try-go");
    var current = null;

    function showQuestion(q) {
      current = q;
      tryMeta.textContent = q.topic + " · " + q.difficulty;
      tryGo.href = "/" + q.id + "/";
      typeOut(tryTitle, q.title);
    }

    loadIndex().then(function (list) {
      if (!list.length) return;
      tryCard.hidden = false;
      // The same question for everyone on a given day; Shuffle moves on from it.
      var today = new Date();
      var seed = today.getFullYear() * 372 + today.getMonth() * 31 + today.getDate();
      showQuestion(list[(seed * 7919) % list.length]);
      document.getElementById("try-shuffle").addEventListener("click", function () {
        document.getElementById("try-label").textContent = "try one now";
        showQuestion(pickRandom(list, null, current && current.id));
      });
    });
  }

  // ----- Topic page: "Quiz me" -----
  var quizButton = document.getElementById("quiz-topic");
  if (quizButton) {
    quizButton.addEventListener("click", function () {
      goRandom(quizButton.dataset.quiz);
    });
  }

  // ----- Question page: "Next question" after marking, and a burst on "Got it" -----
  function showNextRandom() {
    var next = document.getElementById("next-random");
    if (!next || !article) return;
    loadIndex().then(function (list) {
      var q = pickRandom(list, null, article.dataset.questionId);
      if (!q) return;
      next.href = "/" + q.id + "/";
      next.hidden = false;
    });
  }
  if (article && progress[article.dataset.questionId]) showNextRandom();

  function burst(origin) {
    if (reducedMotion || !origin.animate) return;
    var box = origin.getBoundingClientRect();
    var count = 14;
    for (var i = 0; i < count; i++) {
      var dot = document.createElement("span");
      dot.className = "burst";
      dot.style.left = box.left + box.width / 2 + "px";
      dot.style.top = box.top + box.height / 2 + "px";
      document.body.appendChild(dot);
      var angle = (Math.PI * 2 * i) / count;
      var reach = 44 + Math.random() * 36;
      var end =
        "translate(calc(-50% + " + Math.cos(angle) * reach + "px), calc(-50% + " + Math.sin(angle) * reach + "px)) scale(0)";
      var animation = dot.animate(
        [{ transform: "translate(-50%, -50%) scale(1)", opacity: 1 }, { transform: end, opacity: 0 }],
        { duration: 650, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }
      );
      animation.onfinish = dot.remove.bind(dot);
    }
  }

  store.burst = burst; // also used by contribute.js

  // ----- The cat, in the corner of any page. One message at a time. -----
  var catBox = null;
  var catTimer = 0;
  function hideCat() {
    clearTimeout(catTimer);
    if (catBox) catBox.remove();
    catBox = null;
  }
  function catSays(text, href, linkText) {
    hideCat();
    catBox = document.createElement("div");
    catBox.className = "cat-toast";
    catBox.setAttribute("role", "status");
    var face = document.createElement("img");
    face.src = "/boss-cat.svg";
    face.alt = "";
    var words = document.createElement("div");
    var line = document.createElement("p");
    line.textContent = text;
    words.appendChild(line);
    if (href) {
      var link = document.createElement("a");
      link.href = href;
      link.textContent = linkText;
      words.appendChild(link);
    }
    var close = document.createElement("button");
    close.type = "button";
    close.setAttribute("aria-label", "Close");
    close.textContent = "×";
    close.addEventListener("click", hideCat);
    catBox.appendChild(face);
    catBox.appendChild(words);
    catBox.appendChild(close);
    document.body.appendChild(catBox);
    catTimer = setTimeout(hideCat, href ? 15000 : 8000);
  }

  // The Kattappa secret, on the About page only: type the name, there or in its search box.
  function kattappa() {
    catSays(
      "Why did Kattappa kill Baahubali? That took a second movie. Why did Linux kill your program? That one I can explain now.",
      "/os/why-free-memory-is-low-and-programs-get-killed/",
      "Tell me why →"
    );
  }
  var lastKeys = "";
  document.addEventListener("keydown", function (event) {
    if (!document.getElementById("secret")) return;
    if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;
    if (/^(INPUT|TEXTAREA)$/.test(event.target.tagName)) return;
    lastKeys = (lastKeys + event.key.toLowerCase()).slice(-8);
    if (lastKeys === "kattappa") kattappa();
  });

  // After "Got it": the cat reacts to a finished topic and to a few round
  // numbers. Staying quiet the rest of the time is what keeps it funny.
  var MILESTONES = {
    1: "One question done. I have told the other cats.",
    10: "Ten done. You may touch my keyboard.",
    25: "Twenty-five. I am almost impressed. Almost.",
    50: "Fifty. I moved over. You can sit on the good chair.",
    100: "One hundred. Take my tie. You are the boss now.",
  };
  function praise(id) {
    loadIndex().then(function (list) {
      if (!list.length || progress[id] !== "done") return;
      var isDone = function (q) {
        return progress[q.id] === "done";
      };
      var topic = list.filter(function (q) {
        return q.id.split("/")[0] === id.split("/")[0];
      });
      var total = list.filter(isDone).length;
      if (total === list.length) catSays("Every single question. It works. And now you know why.");
      else if (topic.every(isDone)) catSays("You finished " + topic[0].topic + ". Acceptable. You may have one fish.");
      else if (MILESTONES[total]) catSays(MILESTONES[total]);
    });
  }

  // ----- About page: the cat has opinions -----
  var boss = document.getElementById("founder-mark");
  if (boss) {
    var opinions = [
      "It works. But why?",
      "I read the logs. Then I pushed them off the desk.",
      "It works on your machine? Then we ship your machine.",
      "I sat on the keyboard. That is now a feature.",
      "Have you tried asking why? I ask at 4 in the morning.",
      "No reason, no question. No fish, no approval.",
      "I have nine lives. Production has one.",
      "It is not a bug. It is a cat on the server.",
      "I do not fix race conditions. I win them.",
      "Schrödinger asked. I said no. And yes.",
      "My code has no comments. Only paw prints.",
    ];
    var opinion = 0;
    boss.addEventListener("click", function () {
      opinion = (opinion + 1) % opinions.length;
      document.getElementById("founder-says").textContent = '"' + opinions[opinion] + '"';
    });
  }

  // ----- About page: the secret. Type "why", or tap the photo three times. -----
  var secret = document.getElementById("secret");
  if (secret) {
    var typed = "";
    var taps = 0;
    var founderMark = document.getElementById("founder-mark");
    var openSecret = function () {
      loadIndex().then(function (list) {
        var q = pickRandom(list, null, null);
        if (q) {
          var link = document.getElementById("secret-link");
          link.href = "/" + q.id + "/";
          link.textContent = q.title + " →";
        }
        secret.hidden = false;
        secret.scrollIntoView({ block: "center", behavior: reducedMotion ? "auto" : "smooth" });
        burst(founderMark);
      });
    };
    document.addEventListener("keydown", function (event) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;
      if (/^(INPUT|TEXTAREA)$/.test(event.target.tagName)) return;
      typed = (typed + event.key.toLowerCase()).slice(-3);
      if (typed === "why") openSecret();
    });
    founderMark.addEventListener("click", function () {
      taps += 1;
      if (taps % 3 === 0) openSecret();
    });
  }

  // ----- Search across every question (press "/" or Ctrl/Cmd + K) -----
  var palette = document.getElementById("palette");
  var paletteInput = document.getElementById("palette-input");
  var paletteResults = document.getElementById("palette-results");
  var paletteItems = [];
  var activeItem = 0;
  var paletteCount = document.getElementById("palette-count");
  var focusBefore = null; // where the reader was before the search box opened

  // Only letters and digits, with a space before each word.
  function asWords(text) {
    return " " + text.toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  }

  // Best matches first. 0: every word typed starts a word of the title.
  // 1: the same with the topic, tags and address. 2: found inside other words.
  function rankOf(q, words) {
    function startsIn(text) {
      var prepared = asWords(text);
      return words.every(function (word) {
        return prepared.indexOf(asWords(word)) !== -1;
      });
    }
    if (startsIn(q.title)) return 0;
    return startsIn([q.title, q.topic, (q.tags || []).join(" "), q.id].join(" ")) ? 1 : 2;
  }

  function renderPalette(list) {
    var words = paletteInput.value.toLowerCase().replace(/['’]/g, "").replace(/#/g, " ").split(/\s+/).filter(Boolean);
    var matches = list
      .filter(function (q) {
        // The address holds the plain name of the subject ("race-condition"), which the title may not.
        var tags = Array.isArray(q.tags) ? q.tags.join(" ") : "";
        var text = (q.title + " " + q.topic + " " + tags + " " + q.id).toLowerCase().replace(/['’]/g, "");
        return words.every(function (word) {
          return text.indexOf(word) !== -1;
        });
      })
      .map(function (q) {
        return { q: q, rank: rankOf(q, words) };
      })
      .sort(function (a, b) {
        return a.rank - b.rank; // equal ones keep the order of the site
      })
      .map(function (found) {
        return found.q;
      });
    var total = matches.length;
    matches = matches.slice(0, 8);

    paletteCount.textContent = !total ? "No results" : total > matches.length ? "First " + matches.length + " of " + total + " results" : total + (total === 1 ? " result" : " results");
    paletteInput.setAttribute("aria-expanded", total ? "true" : "false");
    paletteResults.textContent = "";
    paletteItems = [];
    activeItem = 0;
    if (!matches.length) {
      paletteInput.removeAttribute("aria-activedescendant");
      var none = document.createElement("p");
      none.className = "palette-none";
      none.textContent = "I looked everywhere. Mostly under the sofa. No question matches that.";
      paletteResults.appendChild(none);
      return;
    }
    matches.forEach(function (q, position) {
      var link = document.createElement("a");
      link.className = "palette-item" + (position === 0 ? " is-active" : "");
      link.href = "/" + q.id + "/";
      link.id = "palette-item-" + position;
      link.tabIndex = -1; // the arrow keys move through the results
      link.setAttribute("role", "option");
      var title = document.createElement("span");
      title.textContent = q.title;
      var topic = document.createElement("span");
      topic.className = "palette-topic";
      topic.textContent = q.topic;
      link.appendChild(title);
      link.appendChild(topic);
      paletteResults.appendChild(link);
      paletteItems.push(link);
    });
    announceActive();
  }

  // Focus stays in the box, so screen readers are told which result is selected.
  function announceActive() {
    paletteItems.forEach(function (item, position) {
      item.setAttribute("aria-selected", position === activeItem ? "true" : "false");
    });
    paletteInput.setAttribute("aria-activedescendant", paletteItems[activeItem].id);
  }

  function moveActive(step) {
    if (!paletteItems.length) return;
    paletteItems[activeItem].classList.remove("is-active");
    activeItem = (activeItem + step + paletteItems.length) % paletteItems.length;
    paletteItems[activeItem].classList.add("is-active");
    paletteItems[activeItem].scrollIntoView({ block: "nearest" });
    announceActive();
  }

  function openPalette() {
    if (!palette) return;
    if (palette.hidden) focusBefore = document.activeElement;
    palette.hidden = false;
    paletteInput.value = "";
    paletteInput.focus();
    loadIndex().then(renderPalette);
  }

  function closePalette() {
    if (!palette || palette.hidden) return;
    palette.hidden = true;
    if (focusBefore) focusBefore.focus({ preventScroll: true });
  }

  if (palette) {
    document.getElementById("search-open").addEventListener("click", openPalette);
    paletteInput.addEventListener("input", function () {
      if (secret && paletteInput.value.trim().toLowerCase() === "kattappa") {
        closePalette();
        kattappa();
        return;
      }
      loadIndex().then(renderPalette);
    });
    paletteInput.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        moveActive(1);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        moveActive(-1);
      } else if (event.key === "Enter" && paletteItems[activeItem]) {
        window.location.href = paletteItems[activeItem].href;
      }
    });
    // Clicking the dark area around the box closes it.
    palette.addEventListener("click", function (event) {
      if (event.target === palette) closePalette();
    });
  }

  // ----- Keyboard shortcuts -----
  document.addEventListener("keydown", function (event) {
    var tag = event.target.tagName;
    var typing = tag === "INPUT" || tag === "TEXTAREA";

    if ((event.key === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !typing)) {
      event.preventDefault();
      openPalette();
      return;
    }
    if (event.key === "Escape") {
      closePalette();
      return;
    }
    if (event.key === "Tab" && palette && !palette.hidden) {
      event.preventDefault(); // the page behind the search box is out of reach until it closes
      paletteInput.focus();
      return;
    }
    if (typing || event.metaKey || event.ctrlKey || event.altKey || !article) return;
    // A held key must not fire again and again, and nothing fires behind the search box.
    if (event.repeat || (palette && !palette.hidden)) return;

    var answer = article.querySelector(".answer");
    var key = event.key.toLowerCase();
    if (key === " " && !/^(BUTTON|A|SUMMARY)$/.test(tag)) {
      event.preventDefault();
      answer.open = !answer.open;
      if (answer.open) answer.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "nearest" });
    } else if (key === "g" || key === "r") {
      answer.open = true;
      article.querySelector(key === "g" ? ".mark-done" : ".mark-revise").click();
    } else if (key === "n") {
      goRandom(null, article.dataset.questionId);
    } else if (key === "arrowleft" || key === "arrowright") {
      var link = article.querySelector('[data-nav="' + (key === "arrowleft" ? "prev" : "next") + '"]');
      if (link) window.location.href = link.href;
    }
  });

  // ----- Sections slide in as you scroll, and the home page numbers count up -----
  if (!reducedMotion && "IntersectionObserver" in window) {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0, rootMargin: "0px 0px -8% 0px" }
    );
    // Sections that start hidden are left alone.
    document.querySelectorAll("main > section:not(.hero):not(.topic-head):not([hidden])").forEach(function (section) {
      section.classList.add("reveal");
      observer.observe(section);
    });

    document.querySelectorAll(".stats dt").forEach(function (number) {
      var target = Number(number.textContent);
      if (!target) return;
      var started = null;
      var over = false; // a late frame must not replace the real number
      function tick(time) {
        if (over) return;
        if (started === null) started = time;
        var done = Math.min(1, (time - started) / 900);
        number.textContent = Math.round(target * (1 - Math.pow(1 - done, 3)));
        if (done < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
      // Animation frames stop in a background tab; always land on the real number.
      setTimeout(function () {
        over = true;
        number.textContent = number.dataset.total || target;
      }, 1500);
    });
  }

  // ----- Question page: save for later, and private notes -----
  if (article) {
    var pageId = article.dataset.questionId;
    var saveButton = document.getElementById("save-btn");
    var notesBox = document.getElementById("notes");
    var notesText = document.getElementById("notes-text");
    var notesState = document.getElementById("notes-state");
    var notesTimer = null;

    function paintSaved() {
      var on = store.isSaved(pageId);
      saveButton.classList.toggle("is-active", on);
      saveButton.setAttribute("aria-pressed", on ? "true" : "false");
      saveButton.textContent = on ? "Saved" : "Save for later";
    }
    saveButton.addEventListener("click", function () {
      store.toggleSaved(pageId);
      paintSaved();
    });
    paintSaved();

    notesText.value = store.note(pageId);
    if (notesText.value) {
      notesBox.open = true;
      notesState.textContent = "saved";
    }
    var notesDirty = false; // typed here and not yet saved
    function saveNote() {
      clearTimeout(notesTimer);
      if (!notesDirty) return;
      var ok = store.setNote(pageId, notesText.value);
      notesDirty = !ok;
      notesState.textContent = !ok ? "could not save" : notesText.value.trim() ? "saved" : "";
    }
    notesText.addEventListener("input", function () {
      notesDirty = true;
      notesState.textContent = "typing";
      clearTimeout(notesTimer);
      notesTimer = setTimeout(saveNote, 400);
    });
    // Do not lose the last few keystrokes if the page is closed mid-typing.
    // Nothing is written unless the text was changed on this page, so an old
    // copy of the page can never overwrite a newer note.
    window.addEventListener("pagehide", saveNote);
    // Another tab changed things, or this page came back from the Back button.
    document.addEventListener("devv:progress", function () {
      paintSaved();
      paintMarks();
      if (!notesDirty && notesText.value !== store.note(pageId)) {
        notesText.value = store.note(pageId);
        notesState.textContent = notesText.value ? "saved" : "";
      }
    });
  }

  // ----- Question page: speak the answer instead of typing it -----
  // The browser turns speech into text. Browsers that cannot do it never see
  // the button. Returns a function that switches the microphone off at once.
  function setUpMic(box) {
    var button = document.getElementById("try-mic");
    var label = document.getElementById("try-mic-label");
    var status = document.getElementById("try-mic-status");
    var QUIET_LIMIT = 45000; // time to think, but the microphone is never left on
    var ERRORS = {
      "not-allowed": "The microphone is blocked. Allow it in your browser's site settings, then try again.",
      "service-not-allowed": "Speech to text is switched off in this browser. You can still type.",
      "audio-capture": "No microphone was found. Plug one in, or type your answer.",
      "network": "Speech to text could not be reached. Check your connection, or type your answer.",
      "language-not-supported": "This browser cannot turn English speech into text. You can still type.",
    };
    var recogniser = null;
    var listening = false;
    var before = ""; // what the box held before the current stretch of speech
    var quietTimer = null;
    var restartTimer = null;

    function engine() {
      return window.SpeechRecognition || window.webkitSpeechRecognition;
    }
    if (!button || !engine()) return function () {};
    button.hidden = false;
    document.getElementById("try-mic-note").hidden = false;

    function paint(message) {
      button.classList.toggle("is-listening", listening);
      button.setAttribute("aria-pressed", listening ? "true" : "false");
      label.textContent = listening ? "Stop" : "Speak";
      status.textContent = message || "";
    }
    function letGo() {
      if (!recogniser) return;
      var old = recogniser;
      recogniser = null;
      old.onresult = old.onerror = old.onend = null;
      old.abort();
    }
    // `finish` lets the browser hand over the last words; otherwise stop dead.
    function stop(message, finish) {
      listening = false;
      clearTimeout(quietTimer);
      clearTimeout(restartTimer);
      if (finish && recogniser) recogniser.stop();
      else letGo();
      paint(message);
    }
    function waitForSpeech() {
      clearTimeout(quietTimer);
      quietTimer = setTimeout(function () {
        stop("Stopped, because it was quiet. Press Speak to carry on.", true);
      }, QUIET_LIMIT);
    }
    function listen() {
      var Engine = engine();
      var mine = new Engine();
      recogniser = mine;
      before = box.value;
      mine.lang = /^en\b/i.test(navigator.language) ? navigator.language : "en-US"; // the key points are in English
      // Android repeats words in continuous mode, so there it hears one sentence at a time.
      mine.continuous = !/Android/i.test(navigator.userAgent);
      mine.interimResults = true;
      mine.onresult = function (event) {
        var said = [];
        for (var i = 0; i < event.results.length; i++) {
          var piece = event.results[i][0].transcript.trim();
          if (piece) said.push(piece);
        }
        var gap = before && !/\s$/.test(before) ? " " : "";
        box.value = said.length ? before + gap + said.join(" ") : before;
        box.scrollTop = box.scrollHeight;
        if (listening) waitForSpeech();
      };
      mine.onerror = function (event) {
        // Silence is normal: people stop to think. onend starts it again.
        if (event.error === "no-speech" || event.error === "aborted") return;
        stop(ERRORS[event.error] || "Speech to text stopped working. You can still type.");
      };
      mine.onend = function () {
        recogniser = null;
        if (listening) restartTimer = setTimeout(start, 250);
      };
      mine.start();
    }
    function start() {
      try {
        listen();
      } catch (error) {
        stop("Speech to text could not start. You can still type.");
      }
    }

    button.addEventListener("click", function () {
      if (listening) {
        stop("", true);
        return;
      }
      letGo();
      listening = true;
      paint("Listening. Say your answer out loud.");
      waitForSpeech();
      start();
    });
    // Typing takes over, so speech never overwrites a correction made by hand.
    box.addEventListener("input", function () {
      if (listening) stop("Stopped, because you are typing. Press Speak to carry on.");
      else letGo();
    });
    function stopNow() {
      if (listening) stop("");
      else letGo();
    }
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stopNow();
    });
    window.addEventListener("pagehide", stopNow);
    return stopNow;
  }

  // ----- Question page: check a typed answer against the key points -----
  var tryBox = document.getElementById("try");
  if (article && tryBox) {
    var tryText = document.getElementById("try-text");
    var tryVerdict = document.getElementById("try-verdict");
    var tryPoints = null; // loaded the first time they are needed

    function showVerdict(results) {
      var covered = results.filter(function (point) {
        return point.covered;
      }).length;
      var grade = store.gradeFor(results.length ? covered / results.length : 0);
      tryVerdict.textContent = "";

      var head = document.createElement("p");
      head.className = "verdict-head";
      head.textContent = "You covered " + covered + " of " + results.length + " key points.";
      tryVerdict.appendChild(head);

      var list = document.createElement("ul");
      list.className = "verdict-list";
      results.forEach(function (point) {
        var line = document.createElement("li");
        line.className = point.covered ? "is-covered" : "is-missing";
        line.textContent = point.say;
        list.appendChild(line);
      });
      tryVerdict.appendChild(list);

      var note = document.createElement("p");
      note.className = "attempt-note";
      note.textContent =
        grade === "strong"
          ? "Good. Read the full answer below to see how it is explained."
          : "The points marked missing were not found in your answer. Read the full answer below, then try again in your own words.";
      tryVerdict.appendChild(note);
      tryVerdict.hidden = false;

      // Now the answer may be seen, and the mark follows the result.
      var answerBox = article.querySelector(".answer");
      answerBox.open = true;
      if (store.status(article.dataset.questionId) !== (grade === "strong" ? "done" : "revise")) {
        article.querySelector(grade === "strong" ? ".mark-done" : ".mark-revise").click();
      }
    }

    var stopMic = setUpMic(tryText);

    document.getElementById("try-check").addEventListener("click", function () {
      stopMic();
      if (!tryText.value.trim()) {
        tryVerdict.textContent = "Type an answer first, or speak it. A rough one is fine.";
        tryVerdict.hidden = false;
        tryText.focus();
        return;
      }
      if (tryPoints) {
        showVerdict(store.checkAnswer(tryText.value, tryPoints));
        return;
      }
      fetch("/" + article.dataset.questionId + "/q.json")
        .then(function (response) {
          return response.json();
        })
        .then(function (data) {
          tryPoints = data.points || [];
          showVerdict(store.checkAnswer(tryText.value, tryPoints));
        })
        .catch(function () {
          tryVerdict.textContent = "The key points could not be loaded. Check your connection and try again.";
          tryVerdict.hidden = false;
        });
    });
  }

  // ----- Code blocks: colours and a copy button -----
  var KEYWORDS = {
    rust: "as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while",
    java: "abstract boolean break byte case catch char class continue default do double else enum extends false final finally float for if implements import instanceof int interface long new null package private protected public return short static super switch synchronized this throw throws try true var void volatile while",
    javascript: "async await break case catch class const continue default delete else export extends false finally for function if import in instanceof let new null of return static super switch this throw true try typeof undefined var while yield",
    python: "and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield",
    sql: "select from where insert into values update set delete create table index primary key foreign references join left right inner outer on group by order having limit begin commit rollback transaction isolation level repeatable read and or not null as distinct",
    bash: "if then else fi for in do done while case esac function return export cd git cargo",
  };
  var ALIASES = { rs: "rust", js: "javascript", py: "python", sh: "bash", shell: "bash" };
  var HASH_COMMENTS = { python: true, bash: true, toml: true };
  var HIGHLIGHT_LIMIT = 20000; // characters

  function tokenPattern(language) {
    var comment = HASH_COMMENTS[language] ? "#[^\\n]*" : language === "sql" ? "--[^\\n]*" : "\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/";
    // In Rust a single quote usually starts a lifetime, so only 'x' counts as a string.
    var single = language === "rust" ? "'(?:\\\\.|[^'\\\\\\n])'" : "'(?:\\\\.|[^'\\\\\\n])*'";
    var string = '"(?:\\\\.|[^"\\\\\\n])*"|' + single;
    return new RegExp("(" + comment + ")|(" + string + ")|\\b(\\d[\\d_]*(?:\\.\\d+)?)\\b|([A-Za-z_][A-Za-z0-9_]*)", "g");
  }

  function highlight(code) {
    var match = /language-([a-z0-9]+)/i.exec(code.className);
    if (!match) return;
    var name = match[1].toLowerCase();
    var language = ALIASES[name] || name;
    // Unknown languages (plain text, diagrams, shell output) are left uncoloured,
    // and so are very large blocks, which would be slow to scan.
    if (!KEYWORDS[language] || code.textContent.length > HIGHLIGHT_LIMIT) return;
    var words = KEYWORDS[language].split(" ");
    var caseless = language === "sql";
    var text = code.textContent;
    var pattern = tokenPattern(language);
    var pieces = document.createDocumentFragment();
    var last = 0;
    var found;

    function plain(until) {
      if (until > last) pieces.appendChild(document.createTextNode(text.slice(last, until)));
    }
    function token(kind, value) {
      var span = document.createElement("span");
      span.className = "tok-" + kind;
      span.textContent = value;
      pieces.appendChild(span);
    }

    while ((found = pattern.exec(text))) {
      var kind = found[1] ? "comment" : found[2] ? "string" : found[3] ? "number" : null;
      if (!kind) {
        var word = caseless ? found[4].toLowerCase() : found[4];
        if (words.indexOf(word) === -1) continue; // an ordinary name: leave as plain text
        kind = "keyword";
      }
      plain(found.index);
      token(kind, found[0]);
      last = found.index + found[0].length;
    }
    plain(text.length);
    code.textContent = "";
    code.appendChild(pieces);
  }

  // Adds colours and a Copy button to every code block inside `container`.
  function decorateCode(container) {
    container.querySelectorAll(".prose pre").forEach(function (block) {
      if (block.parentNode.classList.contains("code-wrap")) return; // already done
      var code = block.querySelector("code");
      if (code) highlight(code);

      var wrap = document.createElement("div");
      wrap.className = "code-wrap";
      block.parentNode.insertBefore(wrap, block);
      wrap.appendChild(block);

      var button = document.createElement("button");
      button.type = "button";
      button.className = "code-copy";
      button.textContent = "Copy";
      button.addEventListener("click", function () {
        var done = function (ok) {
          button.textContent = ok ? "Copied" : "Could not copy";
          setTimeout(function () {
            button.textContent = "Copy";
          }, 1500);
        };
        if (!navigator.clipboard) return done(false);
        navigator.clipboard.writeText(block.textContent).then(
          function () {
            done(true);
          },
          function () {
            done(false);
          }
        );
      });
      wrap.appendChild(button);
    });
    groupLanguages(container);
  }

  // The same example in several languages is written as code blocks directly
  // after each other. They become one block with a switch, and the choice is
  // remembered for every question.
  var CODE_LANGUAGES = { python: "Python", java: "Java", rust: "Rust" };
  var CODE_KEY = "devv:code";

  function languageOf(wrap) {
    var code = wrap && wrap.classList.contains("code-wrap") && wrap.querySelector("code");
    var match = code && /language-([a-z0-9]+)/i.exec(code.className);
    var name = match && match[1].toLowerCase();
    name = ALIASES[name] || name;
    return Object.prototype.hasOwnProperty.call(CODE_LANGUAGES, name) ? name : null;
  }

  function preferredLanguage() {
    try {
      return localStorage.getItem(CODE_KEY);
    } catch (error) {
      return null; // storage is switched off: start with the first language
    }
  }

  function showLanguage(group, wanted) {
    var buttons = Array.from(group.querySelectorAll(".code-tab"));
    var has = buttons.some(function (button) {
      return button.dataset.code === wanted;
    });
    var chosen = has ? wanted : buttons[0].dataset.code;
    buttons.forEach(function (button) {
      button.setAttribute("aria-pressed", button.dataset.code === chosen ? "true" : "false");
    });
    group.querySelectorAll(".code-wrap").forEach(function (wrap) {
      wrap.hidden = languageOf(wrap) !== chosen;
    });
  }

  function groupLanguages(container) {
    container.querySelectorAll(".code-wrap").forEach(function (first) {
      if (first.parentNode.classList.contains("code-group") || !languageOf(first)) return;
      var wraps = [first];
      var used = [languageOf(first)];
      var next = first.nextElementSibling;
      while (languageOf(next) && used.indexOf(languageOf(next)) === -1) {
        wraps.push(next);
        used.push(languageOf(next));
        next = next.nextElementSibling;
      }
      if (wraps.length < 2) return;

      var group = document.createElement("div");
      group.className = "code-group";
      var tabs = document.createElement("div");
      tabs.className = "code-tabs";
      tabs.setAttribute("role", "group");
      tabs.setAttribute("aria-label", "Code language");
      first.parentNode.insertBefore(group, first);
      group.appendChild(tabs);
      wraps.forEach(function (wrap, i) {
        var tab = document.createElement("button");
        tab.type = "button";
        tab.className = "code-tab";
        tab.dataset.code = used[i];
        tab.textContent = CODE_LANGUAGES[used[i]];
        tab.addEventListener("click", function () {
          var before = group.getBoundingClientRect().top;
          try {
            localStorage.setItem(CODE_KEY, used[i]);
          } catch (error) {
            // Storage is full or switched off: the switch still works on this page.
          }
          document.querySelectorAll(".code-group").forEach(function (other) {
            showLanguage(other, used[i]);
          });
          // Blocks above may have changed height: keep this one where it was.
          window.scrollBy({ top: group.getBoundingClientRect().top - before, behavior: "instant" });
        });
        tabs.appendChild(tab);
        group.appendChild(wrap);
      });
      showLanguage(group, preferredLanguage());
    });
  }
  decorateCode(document);

  paintRows();
  paintTopics();
  paintNavProgress();
})();
