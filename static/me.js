// "My progress": everything the browser has saved for this visitor, plus
// export, import and reset of that data.
(function () {
  var tiles = document.getElementById("me-tiles");
  if (!tiles) return;
  var store = window.Devv;
  var MAX_BACKUP_BYTES = 2 * 1024 * 1024;

  function byId(id) {
    return document.getElementById(id);
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function showMessage(text) {
    var box = byId("me-message");
    box.textContent = text;
    box.hidden = !text;
  }

  function empty(container, text) {
    container.appendChild(el("p", "me-empty", text));
  }

  function tile(value, label) {
    var box = el("div", "tile");
    box.appendChild(el("strong", "", String(value)));
    box.appendChild(el("span", "", label));
    return box;
  }

  function row(question, id, className) {
    var link = el("a", "q-row " + (className || ""));
    link.href = "/" + id + "/";
    link.appendChild(el("span", "q-status"));
    link.appendChild(el("span", "q-title", question ? question.title : id));
    if (question) link.appendChild(el("span", "q-topic", question.topic));
    return link;
  }

  function render(index) {
    var byIdMap = {};
    index.forEach(function (q) {
      byIdMap[q.id] = q;
    });

    // Once the question list is loaded, skip anything saved for a question that
    // has since been renamed or removed, so the counts match the rest of the site.
    function exists(id) {
      return !index.length || Boolean(byIdMap[id]);
    }

    var progress = store.allProgress();
    var ids = Object.keys(progress).filter(exists);
    var done = ids.filter(function (id) {
      return progress[id] === "done";
    });
    var revise = ids.filter(function (id) {
      return progress[id] === "revise";
    });
    var streak = store.streak();

    tiles.textContent = "";
    tiles.appendChild(tile(done.length + (index.length ? " / " + index.length : ""), "questions done"));
    tiles.appendChild(tile(store.allSeen().filter(exists).length, "visited"));
    tiles.appendChild(tile(revise.length, "to revise"));
    tiles.appendChild(tile(streak.current, "day streak"));
    tiles.appendChild(tile(streak.best, "best streak"));

    var reviseBox = byId("me-revise");
    reviseBox.textContent = "";
    if (!revise.length) empty(reviseBox, "Nothing to revise. Either you know everything, or you have not started. Mark a question \"Need to revise\" and it shows up here.");
    revise.forEach(function (id) {
      reviseBox.appendChild(row(byIdMap[id], id, "is-revise"));
    });

    var savedBox = byId("me-saved");
    var saved = store.allSaved().filter(exists);
    savedBox.textContent = "";
    if (!saved.length) empty(savedBox, "Nothing saved yet. A cat would have hidden something here by now. Use \"Save for later\" on any question.");
    saved.forEach(function (id) {
      savedBox.appendChild(row(byIdMap[id], id, progress[id] === "done" ? "is-done" : ""));
    });

    var notesBox = byId("me-notes");
    var notes = store.allNotes();
    notesBox.textContent = "";
    if (!Object.keys(notes).length) empty(notesBox, "No notes yet. \"I will remember it\" is what everybody says. Every question has a \"My notes\" box under the answer.");
    Object.keys(notes).forEach(function (id) {
      var card = el("a", "note-card");
      card.href = "/" + id + "/";
      card.appendChild(el("strong", "", byIdMap[id] ? byIdMap[id].title : "A question that is no longer here (" + id + ")"));
      card.appendChild(el("p", "", notes[id]));
      notesBox.appendChild(card);
    });
  }

  // ----- Backup -----

  byId("me-export").addEventListener("click", function () {
    var text = JSON.stringify(store.exportData(), null, 2);
    var url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    var link = el("a");
    link.href = url;
    link.download = "learning-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
    showMessage("Backup downloaded. Keep the file somewhere safe.");
  });

  byId("me-import").addEventListener("change", function (event) {
    var file = event.target.files[0];
    event.target.value = ""; // so the same file can be chosen again
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      showMessage("That file is too large to be a backup from this site.");
      return;
    }
    var reader = new FileReader();
    reader.onerror = function () {
      showMessage("The file could not be read.");
    };
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        var holds = store.previewData(data);
        var summary = holds.progress + " questions marked, " + holds.seen + " visited, " + holds.notes + " notes, " + holds.saved + " saved";
        if (holds.progress + holds.notes + holds.saved + holds.seen + holds.history === 0) {
          showMessage("That backup has nothing in it, so nothing was changed.");
          return;
        }
        // Importing replaces what is here, so say what is coming in and ask.
        if (!window.confirm("This backup holds " + summary + ".\n\nImporting it replaces everything saved in this browser. Continue?")) {
          return;
        }
        var counts = store.importData(data);
        if (!counts.stored) {
          showMessage("Your browser refused to save the backup (storage is full or switched off).");
          return;
        }
        showMessage("Backup restored: " + summary + ". Reloading.");
        setTimeout(function () {
          window.location.reload();
        }, 1200);
      } catch (error) {
        showMessage(error instanceof SyntaxError ? "That file is not valid JSON." : error.message);
      }
    };
    reader.readAsText(file);
  });

  byId("me-reset").addEventListener("click", function () {
    if (!window.confirm("Delete all progress, notes, and saved questions from this browser? This cannot be undone.")) {
      return;
    }
    store.reset();
    window.location.reload();
  });

  // ----- Calendar: one square per day for the last 26 weeks, a column per week -----
  function paintDays() {
    var box = byId("me-days");
    var active = store.allDays();
    var today = new Date();
    today.setHours(12, 0, 0, 0);
    var weekday = (today.getDay() + 6) % 7; // Monday is 0
    var total = 25 * 7 + weekday + 1;
    var count = 0;
    box.textContent = "";
    for (var back = total - 1; back >= 0; back--) {
      var date = new Date(today);
      date.setDate(date.getDate() - back);
      var name = date.getFullYear() + "-" + ("0" + (date.getMonth() + 1)).slice(-2) + "-" + ("0" + date.getDate()).slice(-2);
      var on = active.indexOf(name) !== -1;
      if (on) count += 1;
      var square = el("span", "cal-day" + (on ? " is-on" : "") + (back === 0 ? " is-today" : ""));
      square.title = name + (on ? ": active" : "");
      box.appendChild(square);
    }
    byId("me-days-text").textContent =
      count === 0 ? "Mark a question and today lights up." : count + (count === 1 ? " active day" : " active days") + " in the last six months.";
  }
  paintDays();
  document.addEventListener("devv:progress", paintDays);

  // Somebody new sees one clear first step instead of zeros and empty boxes.
  function paintStart(index) {
    var isNew = ![store.allProgress(), store.allNotes(), store.allSeen(), store.allSaved(), store.allDays()].some(function (saved) {
      return Object.keys(saved).length > 0;
    });
    byId("me-start").hidden = !isNew;
    Array.prototype.forEach.call(document.querySelectorAll("[data-has-progress]"), function (section) {
      section.hidden = isNew;
    });
    var good = index.filter(function (q) {
      return q.important && q.difficulty.toLowerCase() === "easy";
    });
    if (!isNew || !good.length) return;
    var first = good[Math.floor(Math.random() * good.length)];
    byId("me-start-title").textContent = first.title;
    byId("me-start-go").href = "/" + first.id + "/";
  }

  store.loadQuestions().then(function (index) {
    render(index);
    paintStart(index);
  });
})();
