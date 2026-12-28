// Everything the site remembers about a visitor lives here, in their browser
// only: progress, visited questions, notes, saved questions, active days, and
// the history of the mock interview (removed for now; old data and backups are kept).
// There is no account, and nothing about the visitor is sent anywhere.
//
// Every value is passed through a "clean" function when it is read, so damaged
// storage or a hand-edited backup file can never put unexpected data on a page.
window.Devv = (function () {
  var KEYS = {
    progress: "devv:progress",
    notes: "devv:notes",
    saved: "devv:saved",
    seen: "devv:seen",
    days: "devv:days",
    history: "devv:history",
  };
  var ID = /^[a-z0-9-]+\/[a-z0-9-]+$/; // "<topic>/<question>"
  var DAY = /^\d{4}-\d{2}-\d{2}$/;
  var GRADES = ["strong", "partial", "missed"];
  var NOTE_LIMIT = 4000;
  var HISTORY_LIMIT = 30;
  var DAYS_LIMIT = 800;
  var ENTRY_LIMIT = 5000; // most questions that can carry a mark or a note

  function read(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch (error) {
      return null;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      return false; // storage full or unavailable; the page keeps working
    }
  }

  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  // A whole number from 0 to max, or 0 for anything else.
  function whole(value, max) {
    var number = Math.floor(Number(value));
    return number >= 0 && number <= max ? number : 0;
  }

  function cleanProgress(raw) {
    var out = {};
    if (!isObject(raw)) return out;
    Object.keys(raw)
      .slice(0, ENTRY_LIMIT)
      .forEach(function (id) {
        if (ID.test(id) && (raw[id] === "done" || raw[id] === "revise")) out[id] = raw[id];
      });
    return out;
  }

  function cleanNotes(raw) {
    var out = {};
    if (!isObject(raw)) return out;
    Object.keys(raw)
      .slice(0, ENTRY_LIMIT)
      .forEach(function (id) {
        if (!ID.test(id) || typeof raw[id] !== "string") return;
        var text = raw[id].trim().slice(0, NOTE_LIMIT);
        if (text) out[id] = text;
      });
    return out;
  }

  function cleanList(raw, pattern, limit) {
    if (!Array.isArray(raw)) return [];
    var seen = {};
    return raw
      .filter(function (value) {
        if (typeof value !== "string" || !pattern.test(value) || seen[value]) return false;
        seen[value] = true;
        return true;
      })
      .slice(-limit);
  }

  function cleanHistory(raw) {
    if (!Array.isArray(raw)) return [];
    return raw
      .filter(isObject)
      .slice(-HISTORY_LIMIT)
      .map(function (entry) {
        var items = Array.isArray(entry.items) ? entry.items : [];
        return {
          date: typeof entry.date === "string" ? entry.date.slice(0, 40) : "",
          round: typeof entry.round === "string" ? entry.round.slice(0, 40) : "",
          strong: whole(entry.strong, 50),
          partial: whole(entry.partial, 50),
          missed: whole(entry.missed, 50),
          seconds: whole(entry.seconds, 86400),
          items: items
            .filter(function (item) {
              return isObject(item) && typeof item.id === "string" && ID.test(item.id) && GRADES.indexOf(item.grade) !== -1;
            })
            .slice(0, 50)
            .map(function (item) {
              return { id: item.id, grade: item.grade, seconds: whole(item.seconds, 3600) };
            }),
        };
      });
  }

  function pad(number) {
    return (number < 10 ? "0" : "") + number;
  }

  // Local date as "2026-01-31".
  function dayString(date) {
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
  }

  // Active days: real dates only, and never in the future (a made-up future
  // date would otherwise push today out of the list and break the streak).
  function cleanDays(raw) {
    var today = dayString(new Date());
    return cleanList(raw, DAY, DAYS_LIMIT * 4)
      .filter(function (day) {
        return day <= today && !isNaN(new Date(day + "T12:00:00"));
      })
      .sort()
      .slice(-DAYS_LIMIT);
  }

  // `progress` and `notes` are handed out to pages as live objects, so they
  // are refilled in place and never replaced.
  var progress = {};
  var notes = {};
  var saved = [];
  var seen = []; // questions that were opened, the latest one last
  var days = [];
  var history = [];

  function refill(target, source) {
    Object.keys(target).forEach(function (key) {
      delete target[key];
    });
    Object.keys(source).forEach(function (key) {
      target[key] = source[key];
    });
  }

  // Reads everything from storage again. Another tab, or this page restored by
  // the Back button, may hold an older copy; every change starts from here so
  // an old copy can never overwrite newer data.
  function load() {
    refill(progress, cleanProgress(read(KEYS.progress)));
    refill(notes, cleanNotes(read(KEYS.notes)));
    saved = cleanList(read(KEYS.saved), ID, 2000);
    seen = cleanList(read(KEYS.seen), ID, ENTRY_LIMIT);
    days = cleanDays(read(KEYS.days));
    history = cleanHistory(read(KEYS.history));
  }
  load();

  function announce() {
    document.dispatchEvent(new CustomEvent("devv:progress"));
  }

  // Another tab changed something: pick it up and let the page repaint.
  window.addEventListener("storage", function (event) {
    if (event.key === null || Object.keys(KEYS).some(function (name) { return KEYS[name] === event.key; })) {
      load();
      announce();
    }
  });
  // This page was restored from the browser's back/forward cache.
  window.addEventListener("pageshow", function (event) {
    if (event.persisted) {
      load();
      announce();
    }
  });

  // Records that the visitor did something today, for the streak.
  function touchToday() {
    var today = dayString(new Date());
    days = cleanDays(read(KEYS.days));
    if (days.indexOf(today) !== -1) return;
    days.push(today);
    days = days.sort().slice(-DAYS_LIMIT);
    write(KEYS.days, days);
  }

  function streak() {
    var active = {};
    days.forEach(function (day) {
      active[day] = true;
    });

    // The current streak still counts if today has no activity yet.
    var cursor = new Date();
    if (!active[dayString(cursor)]) cursor.setDate(cursor.getDate() - 1);
    var current = 0;
    while (active[dayString(cursor)]) {
      current += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    var best = 0;
    var run = 0;
    var previous = null;
    days
      .slice()
      .sort()
      .forEach(function (day) {
        var date = new Date(day + "T12:00:00");
        var gap = previous ? Math.round((date - previous) / 86400000) : 0;
        run = gap === 1 ? run + 1 : 1;
        if (run > best) best = run;
        previous = date;
      });

    return { current: current, best: best, days: days.length };
  }

  // ----- Checking a typed answer against a question's key points -----

  // Lowercase, with everything that is not a letter or digit turned into one
  // space. The site generator prepares text in exactly the same way.
  function normalise(text) {
    return (" " + String(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ") + " ").replace(/ +/g, " ");
  }

  // True if the prepared answer contains one of the "a|b|c" alternatives,
  // starting at a word boundary ("lock" also finds "locks").
  function mentions(prepared, alternatives) {
    return String(alternatives)
      .split("|")
      .some(function (alternative) {
        var wanted = normalise(alternative).replace(/ $/, "");
        return wanted.length > 1 && prepared.indexOf(wanted) !== -1;
      });
  }

  // For each key point, whether the answer covers it: every entry in the
  // point's `words` has to be found.
  function checkAnswer(answer, points) {
    var prepared = normalise(answer);
    return (Array.isArray(points) ? points : [])
      .filter(function (point) {
        return isObject(point) && typeof point.say === "string" && Array.isArray(point.words) && point.words.length;
      })
      .map(function (point) {
        return {
          say: point.say,
          covered: point.words.every(function (entry) {
            return mentions(prepared, entry);
          }),
        };
      });
  }

  // ----- What the owner changed since the site was built -----
  // Hidden questions, an announcement and a pinned question. Asked for once per
  // page. Without the live program (a plain file server) there is nothing.
  var live = null;
  function liveState() {
    if (!live) {
      live = fetch("/api/state")
        .then(function (response) {
          return response.ok ? response.json() : {};
        })
        .catch(function () {
          return {};
        })
        .then(function (raw) {
          var state = isObject(raw) ? raw : {};
          return {
            hidden: cleanList(state.hidden, ID, ENTRY_LIMIT),
            announcement: typeof state.announcement === "string" ? state.announcement.slice(0, 200) : "",
            pinned: typeof state.pinned === "string" && ID.test(state.pinned) ? state.pinned : "",
          };
        });
    }
    return live;
  }

  // The list of every question that is not hidden.
  function loadQuestions() {
    var list = fetch("/questions.json", { cache: "no-cache" })
      .then(function (response) {
        return response.json();
      })
      .catch(function () {
        return [];
      });
    return Promise.all([list, liveState()]).then(function (both) {
      return both[0].filter(function (q) {
        return both[1].hidden.indexOf(q.id) === -1;
      });
    });
  }

  // Turns the share of key points covered into a grade.
  function gradeFor(share) {
    return share >= 0.75 ? "strong" : share >= 0.4 ? "partial" : "missed";
  }

  return {
    checkAnswer: checkAnswer,
    gradeFor: gradeFor,
    liveState: liveState,
    loadQuestions: loadQuestions,
    isId: function (id) {
      return typeof id === "string" && ID.test(id);
    },

    // ----- progress -----
    allProgress: function () {
      return progress; // live object: read from it, change it with setStatus
    },
    status: function (id) {
      return progress[id] || null;
    },
    setStatus: function (id, status) {
      if (!ID.test(id)) return;
      refill(progress, cleanProgress(read(KEYS.progress)));
      if (status === "done" || status === "revise") {
        progress[id] = status;
        touchToday();
      } else {
        delete progress[id];
      }
      write(KEYS.progress, progress);
      announce(); // the top bar and the lists repaint
    },

    // ----- visited questions -----
    allSeen: function () {
      return seen.slice();
    },
    markSeen: function (id) {
      if (!ID.test(id)) return;
      seen = cleanList(read(KEYS.seen), ID, ENTRY_LIMIT).filter(function (other) {
        return other !== id;
      });
      seen.push(id);
      write(KEYS.seen, seen);
    },

    // ----- notes -----
    allNotes: function () {
      return notes;
    },
    note: function (id) {
      return notes[id] || "";
    },
    // Returns false if the browser refused to store it (storage full or off).
    setNote: function (id, text) {
      if (!ID.test(id)) return false;
      refill(notes, cleanNotes(read(KEYS.notes)));
      var clean = String(text).trim().slice(0, NOTE_LIMIT);
      if (clean) notes[id] = clean;
      else delete notes[id];
      return write(KEYS.notes, notes);
    },

    // ----- saved questions -----
    allSaved: function () {
      return saved.slice();
    },
    isSaved: function (id) {
      return saved.indexOf(id) !== -1;
    },
    toggleSaved: function (id) {
      if (!ID.test(id)) return false;
      saved = cleanList(read(KEYS.saved), ID, 2000);
      var at = saved.indexOf(id);
      if (at === -1) saved.push(id);
      else saved.splice(at, 1);
      write(KEYS.saved, saved);
      return at === -1;
    },

    // ----- streak and interview history -----
    touchToday: touchToday,
    streak: streak,
    allDays: function () {
      return days.slice();
    },
    history: function () {
      return history.slice();
    },
    addHistory: function (entry) {
      history = cleanHistory(cleanHistory(read(KEYS.history)).concat([entry]));
      write(KEYS.history, history);
    },

    // ----- backup -----
    exportData: function () {
      return {
        app: "devv",
        version: 1,
        exportedAt: new Date().toISOString(),
        progress: progress,
        notes: notes,
        saved: saved,
        seen: seen,
        days: days,
        history: history,
      };
    },
    // Replaces everything with the contents of a backup. Throws if the file is
    // not one of ours; anything malformed inside it is silently dropped.
    importData: function (raw) {
      if (!isObject(raw) || raw.app !== "devv") {
        throw new Error("That file is not a backup from this site.");
      }
      refill(progress, cleanProgress(raw.progress));
      refill(notes, cleanNotes(raw.notes));
      saved = cleanList(raw.saved, ID, 2000);
      seen = cleanList(raw.seen, ID, ENTRY_LIMIT);
      days = cleanDays(raw.days);
      history = cleanHistory(raw.history);
      var stored = [
        write(KEYS.progress, progress),
        write(KEYS.notes, notes),
        write(KEYS.saved, saved),
        write(KEYS.seen, seen),
        write(KEYS.days, days),
        write(KEYS.history, history),
      ].every(Boolean);
      announce();
      return {
        progress: Object.keys(progress).length,
        notes: Object.keys(notes).length,
        saved: saved.length,
        seen: seen.length,
        history: history.length,
        stored: stored, // false if the browser refused to save it
      };
    },
    // What a backup file holds, without changing anything (used to ask first).
    previewData: function (raw) {
      if (!isObject(raw) || raw.app !== "devv") {
        throw new Error("That file is not a backup from this site.");
      }
      return {
        progress: Object.keys(cleanProgress(raw.progress)).length,
        notes: Object.keys(cleanNotes(raw.notes)).length,
        saved: cleanList(raw.saved, ID, 2000).length,
        seen: cleanList(raw.seen, ID, ENTRY_LIMIT).length,
        history: cleanHistory(raw.history).length,
      };
    },
    reset: function () {
      Object.keys(KEYS).forEach(function (name) {
        try {
          localStorage.removeItem(KEYS[name]);
        } catch (error) {}
      });
      load();
      announce();
    },
  };
})();
