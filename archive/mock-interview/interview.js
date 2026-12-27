// Mock interview: a timed round with no answers until the end, then a debrief
// where you grade yourself against the model answer, then a result.
(function () {
  var form = document.getElementById("iv-form");
  if (!form) return;
  var store = window.Devv;

  // `plan` is the difficulty of each question in order, so a round ramps up.
  var ROUNDS = {
    quick: { name: "Quick screen", seconds: 120, plan: ["Easy", "Easy", "Medium", "Medium", "Medium"] },
    rapid: { name: "Rapid fire", seconds: 45, plan: ["Easy", "Easy", "Easy", "Medium", "Medium", "Medium", "Medium", "Medium"] },
    technical: {
      name: "Technical round",
      seconds: 180,
      plan: ["Easy", "Easy", "Medium", "Medium", "Medium", "Medium", "Hard", "Hard"],
    },
    deep: { name: "Deep dive", seconds: 240, plan: ["Easy", "Medium", "Medium", "Medium", "Hard", "Hard"] },
  };
  var RANK = { Easy: 0, Medium: 1, Hard: 2 };
  var GRADES = [
    { key: "strong", label: "Strong", points: 1 },
    { key: "partial", label: "Partial", points: 0.5 },
    { key: "missed", label: "Missed", points: 0 },
  ];
  var LATE = 10; // seconds left when the clock starts warning
  var GUARD = 700; // milliseconds a new question ignores Submit, Skip and Done

  function byId(id) {
    return document.getElementById(id);
  }

  // Small helper for building elements without ever using untrusted HTML.
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  var views = { setup: byId("iv-setup"), run: byId("iv-run"), debrief: byId("iv-debrief"), result: byId("iv-result") };
  var index = [];
  var state = null; // the round in progress
  var ticker = null;

  function show(name) {
    Object.keys(views).forEach(function (key) {
      views[key].hidden = key !== name;
    });
    byId("iv-head").hidden = name !== "setup";
    window.scrollTo(0, 0);
  }

  function showError(message) {
    var box = byId("iv-error");
    box.textContent = message;
    box.hidden = !message;
  }

  function clock(seconds) {
    var minutes = Math.floor(seconds / 60);
    var rest = seconds % 60;
    return minutes + ":" + (rest < 10 ? "0" : "") + rest;
  }

  function shuffle(list) {
    for (var i = list.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var held = list[i];
      list[i] = list[j];
      list[j] = held;
    }
    return list;
  }

  // ----- Setup -----

  function chosen(name) {
    return Array.prototype.filter
      .call(form.querySelectorAll('input[name="' + name + '"]'), function (input) {
        return input.checked;
      })
      .map(function (input) {
        return input.value;
      });
  }

  function pool() {
    var topics = chosen("topic");
    return index.filter(function (q) {
      return topics.indexOf(q.id.split("/")[0]) !== -1;
    });
  }

  function paintAvailable() {
    var count = pool().length;
    byId("iv-available").textContent = count + (count === 1 ? " question" : " questions") + " to draw from";
  }

  // Picks questions following the round's difficulty plan. With `fresh`,
  // questions not yet marked done are preferred.
  function pickQuestions(round, fresh) {
    var candidates = shuffle(pool());
    if (fresh) {
      candidates.sort(function (a, b) {
        return (store.status(a.id) === "done") - (store.status(b.id) === "done");
      });
    }
    var picked = [];
    round.plan.forEach(function (level) {
      if (!candidates.length) return;
      var at = -1;
      for (var i = 0; i < candidates.length; i++) {
        if (candidates[i].difficulty === level) {
          at = i;
          break;
        }
      }
      picked.push(candidates.splice(at === -1 ? 0 : at, 1)[0]);
    });
    return picked.sort(function (a, b) {
      return RANK[a.difficulty] - RANK[b.difficulty];
    });
  }

  function paintHistory() {
    var rounds = store.history().slice(-5).reverse();
    var list = byId("iv-history");
    list.textContent = "";
    byId("iv-history-box").hidden = !rounds.length;
    rounds.forEach(function (round) {
      var total = round.strong + round.partial + round.missed;
      var row = el("li");
      var date = new Date(round.date);
      row.appendChild(el("span", "", (isNaN(date) ? "" : date.toLocaleDateString() + " · ") + round.round));
      row.appendChild(el("strong", "", total ? Math.round(((round.strong + round.partial / 2) / total) * 100) + "%" : "0%"));
      list.appendChild(row);
    });
  }

  // ----- Running a round -----

  function begin(questions, round, mode) {
    showError("");
    if (!questions.length) {
      showError("Pick at least one topic that has questions.");
      return;
    }
    var button = byId("iv-start");
    button.disabled = true;
    button.textContent = "Getting your questions ready";

    // The full question text and model answer are only loaded now.
    Promise.all(
      questions.map(function (q) {
        return fetch("/" + q.id + "/q.json")
          .then(function (response) {
            return response.ok ? response.json() : null;
          })
          .catch(function () {
            return null;
          });
      })
    ).then(function (loaded) {
      button.disabled = false;
      button.textContent = "Start the interview";
      var items = loaded
        .filter(function (data) {
          return data && store.isId(data.id);
        })
        .map(function (data) {
          return { data: data, answer: "", seconds: 0, outcome: "skipped", grade: null, opened: false };
        });
      if (!items.length) {
        state = null;
        show("setup");
        showError("The questions could not be loaded. Check your connection and try again.");
        return;
      }
      state = { round: round, mode: mode, items: items, at: 0, deadline: 0, started: 0 };
      show("run");
      ask();
    });
  }

  function ask() {
    var item = state.items[state.at];
    var typing = state.mode === "type";
    byId("iv-count").textContent = "Question " + (state.at + 1) + " of " + state.items.length;
    byId("iv-meta").textContent = item.data.topic + " · " + item.data.difficulty;
    byId("iv-title").textContent = item.data.title;
    byId("iv-question").innerHTML = item.data.question; // built by our own generator
    store.decorateCode(byId("iv-question"));

    var text = byId("iv-text");
    text.value = "";
    text.hidden = !typing;
    byId("iv-speak").hidden = typing;
    byId("iv-submit").textContent = typing ? "Submit answer" : "Done";
    if (typing) text.focus();

    state.started = Date.now();
    state.deadline = state.started + state.round.seconds * 1000;
    clearInterval(ticker);
    ticker = setInterval(tick, 250);
    tick();
    window.scrollTo(0, 0);
  }

  function tick() {
    var left = Math.max(0, Math.ceil((state.deadline - Date.now()) / 1000));
    var timer = byId("iv-clock");
    timer.textContent = clock(left);
    timer.classList.toggle("is-late", left <= LATE);
    byId("iv-timebar").style.width = (left / state.round.seconds) * 100 + "%";
    if (left === 0) finish("timeout");
  }

  // Stores what was typed and the time used for the current question.
  function record(outcome) {
    var item = state.items[state.at];
    item.answer = state.mode === "type" ? byId("iv-text").value.trim() : "";
    // Clamped at both ends in case the device clock changes mid-question.
    item.seconds = Math.max(0, Math.min(state.round.seconds, Math.round((Date.now() - state.started) / 1000)));
    // Submitting an empty typed answer is the same as skipping.
    if (outcome === "answered" && state.mode === "type" && !item.answer) outcome = "skipped";
    // Running out of time with nothing written is a miss, not an answer.
    if (outcome === "timeout" && state.mode === "type" && !item.answer) outcome = "skipped-timeout";
    item.outcome = outcome;
  }

  // Closes the current question and moves to the next one, or to the debrief.
  // `byUser` presses are ignored for a moment after a question appears, so a
  // double-click or a held key cannot skip the questions that follow.
  function finish(outcome, byUser) {
    if (!state || views.run.hidden) return;
    if (byUser && Date.now() - state.started < GUARD) return;
    clearInterval(ticker);
    record(outcome);

    state.at += 1;
    if (state.at < state.items.length) ask();
    else debrief();
  }

  byId("iv-submit").addEventListener("click", function () {
    finish("answered", true);
  });
  byId("iv-skip").addEventListener("click", function () {
    finish("skipped", true);
  });
  byId("iv-end").addEventListener("click", function () {
    if (!window.confirm("End the interview now? Unanswered questions count as missed.")) return;
    clearInterval(ticker);
    record("answered"); // keep what was typed for the question on screen
    debrief();
  });
  byId("iv-text").addEventListener("keydown", function (event) {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      if (!event.repeat) finish("answered", true);
    }
  });

  // Leaving in the middle of a round loses it, so ask first.
  window.addEventListener("beforeunload", function (event) {
    if (state && (!views.run.hidden || !views.debrief.hidden)) {
      event.preventDefault();
      event.returnValue = "";
    }
  });

  // ----- Debrief -----

  function outcomeText(item) {
    var used = clock(item.seconds);
    if (item.outcome === "answered") return "answered in " + used;
    if (item.outcome === "timeout") return "ran out of time";
    if (item.outcome === "skipped-timeout") return "ran out of time, nothing written";
    return "skipped";
  }

  function paintDebriefCount() {
    var graded = state.items.filter(function (item) {
      return item.grade;
    }).length;
    byId("db-count").textContent = "Graded " + graded + " of " + state.items.length;
    byId("db-done").disabled = graded !== state.items.length;
  }

  function debrief() {
    var list = byId("db-list");
    list.textContent = "";

    state.items.forEach(function (item, position) {
      var card = el("article", "db-card");

      var head = el("header", "db-head");
      head.appendChild(el("span", "db-n", "Q" + (position + 1)));
      head.appendChild(el("h3", "", item.data.title));
      head.appendChild(el("span", "db-meta", item.data.topic + " · " + item.data.difficulty + " · " + outcomeText(item)));
      card.appendChild(head);

      var yours = el("div", "db-yours");
      yours.appendChild(el("span", "db-label", "Your answer"));
      var said = item.answer || (state.mode === "speak" && item.outcome !== "skipped" ? "You answered this one out loud." : "No answer given.");
      yours.appendChild(el("p", item.answer ? "" : "is-empty", said));
      card.appendChild(yours);

      var model = el("details", "db-model");
      model.appendChild(el("summary", "", "Show the model answer"));
      var prose = el("div", "prose");
      prose.innerHTML = item.data.answer; // built by our own generator
      model.appendChild(prose);

      // House rule: a question with no answer is a miss, so there is nothing to grade.
      var unanswered = item.outcome === "skipped" || item.outcome === "skipped-timeout";

      // Questions with key points are checked by the site. The rest fall back
      // to grading yourself against the model answer.
      var checked = store.checkAnswer(item.answer, item.data.points);
      if (checked.length) {
        var typed = state.mode === "type";
        var waiting = !typed && !unanswered; // spoken: tick the points after reading the answer
        var box = el("div", "db-points");
        var top = el("div", "db-points-top");
        top.appendChild(
          el("span", "db-label", unanswered ? "The key points" : typed ? "Checked against the key points" : "Open the model answer, then tick the points you said")
        );
        var tag = el("span", "pill");
        top.appendChild(tag);
        box.appendChild(top);

        var ticks = checked.map(function (point) {
          var tick = el("button", "point-btn", point.say);
          tick.type = "button";
          tick.disabled = unanswered || waiting;
          tick.setAttribute("aria-pressed", point.covered ? "true" : "false");
          tick.addEventListener("click", function () {
            point.covered = !point.covered;
            tick.setAttribute("aria-pressed", point.covered ? "true" : "false");
            paintPoints();
          });
          box.appendChild(tick);
          return tick;
        });
        if (typed && !unanswered) {
          box.appendChild(el("p", "db-note", "Matched by key words, so it can miss a point you put in other words. Tap a point to correct it."));
        }

        function paintPoints() {
          var covered = checked.filter(function (point) {
            return point.covered;
          }).length;
          item.score = covered / checked.length;
          item.missing = checked
            .filter(function (point) {
              return !point.covered;
            })
            .map(function (point) {
              return point.say;
            });
          if (waiting) {
            tag.textContent = "not checked yet";
            return;
          }
          item.grade = store.gradeFor(item.score);
          tag.textContent = covered + " of " + checked.length + " · " + item.grade;
          tag.className = "pill pill-" + (item.grade === "strong" ? "important" : item.grade === "partial" ? "medium" : "hard");
          card.classList.add("is-graded");
          paintDebriefCount();
        }
        paintPoints();

        card.appendChild(box);
        card.appendChild(model);
        model.addEventListener("toggle", function () {
          if (!model.open || item.opened) return;
          item.opened = true;
          store.decorateCode(prose);
          if (!waiting) return;
          waiting = false;
          ticks.forEach(function (tick) {
            tick.disabled = false;
          });
          paintPoints();
        });
        list.appendChild(card);
        return;
      }

      card.appendChild(model);
      var grading = el("div", "db-grade");
      if (unanswered) {
        item.grade = "missed";
        card.classList.add("is-graded");
      }
      var hint = el("span", "", unanswered ? "No answer, so this counts as missed. Read the model answer." : "Open the model answer to grade yourself");
      grading.appendChild(hint);
      var buttons = (unanswered ? [] : GRADES).map(function (grade) {
        var button = el("button", "grade-btn", grade.label);
        button.type = "button";
        button.disabled = true;
        button.addEventListener("click", function () {
          item.grade = grade.key;
          buttons.forEach(function (other) {
            other.classList.toggle("is-active", other === button);
          });
          card.classList.add("is-graded");
          paintDebriefCount();
        });
        grading.appendChild(button);
        return button;
      });
      card.appendChild(grading);

      // Grading only unlocks once the model answer has been looked at.
      model.addEventListener("toggle", function () {
        if (!model.open || item.opened) return;
        item.opened = true;
        store.decorateCode(prose);
        if (unanswered) return;
        hint.textContent = "How did you do?";
        buttons.forEach(function (button) {
          button.disabled = false;
        });
      });

      list.appendChild(card);
    });

    paintDebriefCount();
    show("debrief");
  }

  byId("db-done").addEventListener("click", result);

  // ----- Result -----

  function verdict(percent) {
    if (percent >= 80) return ["Strong round", "You were clear on most of these. Keep the weaker ones on your revise list."];
    if (percent >= 55) return ["Solid, with gaps", "The basics are there. The questions below are where the marks were lost."];
    return ["Not there yet", "That is what practice rounds are for. The list below is your study plan."];
  }

  function tile(value, label) {
    var box = el("div", "tile");
    box.appendChild(el("strong", "", value));
    box.appendChild(el("span", "", label));
    return box;
  }

  function result() {
    var items = state.items;
    var counts = { strong: 0, partial: 0, missed: 0 };
    var points = 0;
    var seconds = 0;
    var topics = Object.create(null); // keyed by topic name, which contributors choose

    items.forEach(function (item) {
      var grade = GRADES.filter(function (g) {
        return g.key === item.grade;
      })[0];
      // A checked answer scores the share of key points it covered.
      var earned = typeof item.score === "number" ? item.score : grade.points;
      counts[grade.key] += 1;
      points += earned;
      seconds += item.seconds;
      var topic = topics[item.data.topic] || (topics[item.data.topic] = { points: 0, total: 0 });
      topic.points += earned;
      topic.total += 1;
      // A strong answer is done; anything else goes on the revise list.
      store.setStatus(item.data.id, grade.key === "strong" ? "done" : "revise");
    });

    var percent = Math.round((points / items.length) * 100);
    store.addHistory({
      date: new Date().toISOString(),
      round: state.round.name,
      strong: counts.strong,
      partial: counts.partial,
      missed: counts.missed,
      seconds: seconds,
      items: items.map(function (item) {
        return { id: item.data.id, grade: item.grade, seconds: item.seconds };
      }),
    });
    store.touchToday();

    var view = views.result;
    view.textContent = "";

    var words = verdict(percent);
    var score = el("div", "score");
    score.appendChild(el("span", "score-n grad", percent + "%"));
    var scoreText = el("div", "score-text");
    scoreText.appendChild(el("h2", "", words[0]));
    scoreText.appendChild(el("p", "", state.round.name + ". " + words[1]));
    score.appendChild(scoreText);
    view.appendChild(score);

    var tiles = el("div", "tiles");
    tiles.appendChild(tile(String(counts.strong), "strong"));
    tiles.appendChild(tile(String(counts.partial), "partial"));
    tiles.appendChild(tile(String(counts.missed), "missed"));
    tiles.appendChild(tile(clock(seconds), "time used"));
    tiles.appendChild(tile(clock(Math.round(seconds / items.length)), "per question"));
    view.appendChild(tiles);

    view.appendChild(el("h3", "result-title", "By topic"));
    var bars = el("div", "bars");
    Object.keys(topics).forEach(function (name) {
      var row = el("div", "bar-row");
      row.appendChild(el("span", "", name));
      var track = el("div", "progress");
      var fill = el("span", "progress-bar");
      fill.style.width = (topics[name].points / topics[name].total) * 100 + "%";
      track.appendChild(fill);
      row.appendChild(track);
      row.appendChild(el("span", "bar-n", Math.round(topics[name].points * 10) / 10 + " / " + topics[name].total));
      bars.appendChild(row);
    });
    view.appendChild(bars);

    var weak = items.filter(function (item) {
      return item.grade !== "strong";
    });
    if (weak.length) {
      view.appendChild(el("h3", "result-title", "Revise these"));
      var list = el("div", "q-list");
      weak.forEach(function (item) {
        var link = el("a", "q-row is-revise");
        link.href = "/" + item.data.id + "/";
        link.appendChild(el("span", "q-status"));
        link.appendChild(el("span", "q-title", item.data.title));
        link.appendChild(el("span", "q-topic", item.data.topic));
        link.appendChild(el("span", "pill pill-" + (item.grade === "partial" ? "medium" : "hard"), item.grade));
        list.appendChild(link);
        if (item.missing && item.missing.length) {
          var gaps = el("ul", "miss");
          item.missing.forEach(function (say) {
            gaps.appendChild(el("li", "", say));
          });
          list.appendChild(gaps);
        }
      });
      view.appendChild(list);
      view.appendChild(el("p", "c-note", "These are now on your revise list, and the strong ones are marked done."));
    }

    var actions = el("div", "c-actions");
    if (weak.length) {
      var retry = el("button", "btn", "Retry the ones I missed");
      retry.type = "button";
      retry.addEventListener("click", function () {
        var again = weak.map(function (item) {
          return { id: item.data.id };
        });
        begin(again, state.round, state.mode);
      });
      actions.appendChild(retry);
    }
    var fresh = el("button", weak.length ? "btn btn-ghost" : "btn", "New interview");
    fresh.type = "button";
    fresh.addEventListener("click", function () {
      state = null;
      paintHistory();
      show("setup");
    });
    actions.appendChild(fresh);
    var mine = el("a", "btn btn-ghost", "My progress");
    mine.href = "/me/";
    actions.appendChild(mine);
    view.appendChild(actions);

    show("result");
  }

  // ----- Wiring up the setup form -----

  form.addEventListener("change", paintAvailable);
  byId("iv-all").addEventListener("click", function () {
    Array.prototype.forEach.call(form.querySelectorAll('input[name="topic"]'), function (input) {
      input.checked = true;
    });
    paintAvailable();
  });
  byId("iv-none").addEventListener("click", function () {
    Array.prototype.forEach.call(form.querySelectorAll('input[name="topic"]'), function (input) {
      input.checked = false;
    });
    paintAvailable();
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var round = ROUNDS[chosen("round")[0]];
    if (round === ROUNDS.deep && chosen("topic").length !== 1) {
      showError("A deep dive stays on one topic. Pick exactly one topic above.");
      return;
    }
    begin(pickQuestions(round, byId("iv-fresh").checked), round, chosen("mode")[0]);
  });

  fetch("/questions.json")
    .then(function (response) {
      return response.json();
    })
    .then(function (list) {
      index = list;
      paintAvailable();
    })
    .catch(function () {
      showError("The question list could not be loaded. Reload the page to try again.");
    });

  paintHistory();
})();
