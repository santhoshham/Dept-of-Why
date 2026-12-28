// The admin page. It grants no rights by itself: worker/admin.mjs checks the
// login on every request, and GitHub checks who may change the files.
(function () {
  var list = document.getElementById("admin-list");
  if (!list) return;
  function byId(id) {
    return document.getElementById(id);
  }
  var filterBox = byId("admin-filter");
  var onlyHidden = byId("admin-only-hidden");
  var status = byId("admin-status");
  var rows = Array.prototype.slice.call(list.querySelectorAll(".admin-row"));
  var NAMES = { hide: "Hid", restore: "Restored", announcement: "Announcement", pin: "Question of the day" };

  function filter() {
    var words = filterBox.value.toLowerCase().split(/\s+/).filter(Boolean);
    var shown = 0;
    rows.forEach(function (row) {
      var text = row.dataset.find.toLowerCase();
      var match =
        (!onlyHidden.checked || row.classList.contains("is-hidden")) &&
        words.every(function (word) {
          return text.indexOf(word) !== -1;
        });
      row.hidden = !match;
      if (match) shown++;
    });
    byId("admin-count").textContent = shown + (shown === 1 ? " question" : " questions");
  }

  function show(state) {
    var reasons = {};
    state.hidden.forEach(function (one) {
      reasons[one.id] = one.reason || "no reason written";
    });
    rows.forEach(function (row) {
      var hidden = Object.prototype.hasOwnProperty.call(reasons, row.dataset.id);
      var button = row.querySelector("[data-hide]");
      row.classList.toggle("is-hidden", hidden);
      row.querySelector(".admin-reason").textContent = hidden ? "Hidden: " + reasons[row.dataset.id] : "";
      button.hidden = false;
      button.textContent = hidden ? "Restore" : "Hide now";
      button.setAttribute("aria-label", button.textContent + ": " + row.querySelector("a").textContent);
    });
    byId("announce-text").value = state.announcement;
    byId("pin-id").value = state.pinned;
    if (byId("pin-id").selectedIndex === -1) byId("pin-id").value = "";

    var log = byId("admin-log");
    log.textContent = state.log.length ? "" : "Nothing yet.";
    state.log.forEach(function (entry) {
      var item = document.createElement("li");
      var time = document.createElement("time");
      time.dateTime = entry.at;
      time.textContent = new Date(entry.at).toLocaleString();
      item.appendChild(time);
      item.appendChild(document.createTextNode((NAMES[entry.action] || entry.action) + ": " + entry.detail));
      log.appendChild(item);
    });
    byId("admin-live").hidden = false;
    byId("admin-only").hidden = false;
    byId("admin-hide-help").hidden = false;
    filter();
  }

  // Sends one request; resolves to the new state or fails with words to show.
  function ask(name, body) {
    var options = body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
    return fetch("/admin/api/" + name, options || undefined).then(function (response) {
      return response.json().then(function (data) {
        if (!response.ok) throw new Error(data.error);
        return data;
      });
    });
  }

  function change(name, body, done, control) {
    control.disabled = true;
    ask(name, body)
      .then(function (state) {
        show(state);
        status.textContent = done;
      })
      .catch(function (error) {
        // Anything that is not our own JSON means the login page answered.
        status.textContent = error instanceof SyntaxError || error instanceof TypeError ? "Not saved. Your login may have ended: reload this page." : "Not saved. " + error.message;
      })
      .then(function () {
        control.disabled = false;
      });
  }

  list.addEventListener("click", function (event) {
    var button = event.target.closest("[data-hide]");
    if (!button) return;
    var row = button.closest(".admin-row");
    var title = row.querySelector("a").textContent;
    if (row.classList.contains("is-hidden")) {
      change("restore", { id: row.dataset.id }, "Restored: " + title, button);
      return;
    }
    var reason = window.prompt("Hide \"" + title + "\"?\n\nWhy? Only you see this. You can leave it empty.", "");
    if (reason === null) return;
    change("hide", { id: row.dataset.id, reason: reason.slice(0, 200) }, "Hidden: " + title, button);
  });
  byId("admin-announce").addEventListener("submit", function (event) {
    event.preventDefault();
    change("announcement", { text: byId("announce-text").value }, "Announcement saved.", event.target.querySelector("button"));
  });
  byId("admin-pin").addEventListener("submit", function (event) {
    event.preventDefault();
    change("pin", { id: byId("pin-id").value }, "Question of the day saved.", event.target.querySelector("button"));
  });
  filterBox.addEventListener("input", filter);
  onlyHidden.addEventListener("change", filter);
  filter(); // the browser may have kept the text from the last visit

  ask("state")
    .then(function (state) {
      show(state);
      status.textContent = "Connected. Changes reach readers in about 30 seconds.";
    })
    .catch(function () {
      status.textContent = "Every button opens GitHub, and GitHub checks who you are.";
    });
})();
