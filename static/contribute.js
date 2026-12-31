// The "Add a question" page: builds the content file from the form, shows a
// live preview, and sends it to become a GitHub issue. Once approved,
// .github/workflows/issue-to-pr.yml turns the issue into a pull request.
(function () {
  var form = document.getElementById("c-form");
  if (!form) return;

  var DRAFT_KEY = "devv:draft";
  var NEW_TOPIC = "__new";
  var shared = window.Devv; // burst, from app.js
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var WHY_MIN = 10; // shortest "Why this question?" line, the same as in src/content.rs
  var MAX_URL = 7000; // longer than this and the file is copied instead of sent in the link

  function byId(id) {
    return document.getElementById(id);
  }

  var fields = {
    topicName: byId("c-topic-name"),
    topicDesc: byId("c-topic-desc"),
    title: byId("c-title"),
    author: byId("c-author"),
    tags: byId("c-tags"),
    question: byId("c-question"),
    answer: byId("c-answer"),
    whyReason: byId("c-why-reason"),
    whySatisfies: byId("c-why-satisfies"),
    whyAdds: byId("c-why-adds"),
    whyImportance: byId("c-why-importance"),
  };
  // Name in the file, field in the form.
  var WHY = [
    ["reason", "whyReason"],
    ["satisfies", "whySatisfies"],
    ["adds", "whyAdds"],
    ["importance", "whyImportance"],
  ];
  var newTopicBox = byId("c-new-topic");
  var messageBox = byId("c-error");
  var existingTitles = [];
  var topicValues = Array.prototype.map.call(form.querySelectorAll('input[name="topic"]'), function (radio) {
    return radio.value;
  });

  fetch("/questions.json", { cache: "no-cache" })
    .then(function (response) {
      return response.json();
    })
    .then(function (list) {
      existingTitles = list.map(function (q) {
        return q.title.toLowerCase();
      });
    })
    .catch(function () {});

  // ----- Reading the form -----

  // "Only a question": no answer, so fewer parts to fill in.
  function isShort() {
    return checked("kind").value === "short";
  }

  // The "Why this question?" lines that are asked for. Only the first one without an answer.
  function whyParts() {
    return isShort() ? WHY.slice(0, 1) : WHY;
  }

  // "How does X work?" -> "how-does-x-work"
  function slugify(text) {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60)
      .replace(/-+$/, "");
  }

  function oneLine(input) {
    return input.value.replace(/\s+/g, " ").trim();
  }

  // Free text must not contain the marker that separates question from answer.
  function body(input) {
    return input.value.replace(/<!--\s*answer\s*-->/gi, "").trim();
  }

  function checked(name) {
    return form.querySelector('input[name="' + name + '"]:checked');
  }

  // Nothing is chosen at first, so nobody sends a question to the wrong topic by accident.
  function topicChoice() {
    var radio = checked("topic");
    return radio ? radio.value : "";
  }

  function isNewTopic() {
    return topicChoice() === NEW_TOPIC;
  }

  function topicSlug() {
    return isNewTopic() ? slugify(fields.topicName.value) : topicChoice();
  }

  function topicLabel() {
    if (isNewTopic()) return oneLine(fields.topicName) || "New topic";
    return topicChoice() ? checked("topic").nextElementSibling.textContent : "";
  }

  function difficulty() {
    return checked("difficulty").value;
  }

  function filePath() {
    return "content/" + (topicSlug() || "topic") + "/" + (slugify(fields.title.value) || "your-question") + ".md";
  }

  // JSON.stringify produces a quoted, escaped string that is also valid TOML.
  function buildFile() {
    var tags = tagList();
    var lines = [
      "+++",
      "title = " + JSON.stringify(oneLine(fields.title)),
      'difficulty = "' + difficulty() + '"',
      "important = false",
      "tags = [" + tags.map(JSON.stringify).join(", ") + "]",
      "author = " + JSON.stringify(oneLine(fields.author)),
    ];
    if (isNewTopic()) {
      lines.push("topic_name = " + JSON.stringify(oneLine(fields.topicName)));
      if (oneLine(fields.topicDesc)) {
        lines.push("topic_description = " + JSON.stringify(oneLine(fields.topicDesc)));
      }
    }
    lines.push("", "[why]");
    WHY.forEach(function (part) {
      lines.push(part[0] + " = " + JSON.stringify(oneLine(fields[part[1]])));
    });
    lines.push("+++", "", body(fields.question), "", "<!-- answer -->", "", body(fields.answer), "");
    return lines.join("\n");
  }

  function newTopicExists() {
    // Also true for the names the site keeps for its own pages.
    var slug = slugify(fields.topicName.value);
    return isNewTopic() && (topicValues.indexOf(slug) !== -1 || ["about", "admin", "api", "contribute", "interview", "me", "tag"].indexOf(slug) !== -1);
  }

  // Lower case, without punctuation: how the site's own check compares two lines.
  function plain(text) {
    return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  }

  // For each "Why this question?" line: how many characters are missing, and
  // whether it repeats an earlier line. The site's own check refuses the same things.
  function whyLines() {
    var parts = whyParts();
    var texts = parts.map(function (part) {
      return oneLine(fields[part[1]]);
    });
    return parts.map(function (part, position) {
      var text = texts[position];
      var length = Array.from(text).length;
      var missing = Math.max(0, WHY_MIN - length);
      var repeats = !missing && texts.slice(0, position).map(plain).indexOf(plain(text)) !== -1;
      return { field: fields[part[1]], length: length, missing: missing, repeats: repeats, ok: !missing && !repeats };
    });
  }

  // The first line that still needs work, or undefined.
  function whyToFix() {
    return whyLines().filter(function (line) {
      return !line.ok;
    })[0];
  }

  function tagList() {
    return fields.tags.value.split(",").map(slugify).filter(Boolean);
  }

  // A title starter that nobody has finished yet, such as "Why does … ?".
  var starters = Array.prototype.slice.call(form.querySelectorAll("[data-starter]"));
  function isStarter(title) {
    return starters.some(function (button) {
      return button.dataset.starter === title;
    });
  }

  // What the "Ready to send" list ticks off.
  function checks() {
    var ok = {
      topic: !isNewTopic() ? !!topicChoice() : (!!slugify(fields.topicName.value) && !newTopicExists()),
      title: !!slugify(fields.title.value) && !isStarter(oneLine(fields.title)),
      question: !!body(fields.question),
      answer: !!body(fields.answer),
      why: !whyToFix(),
      author: !!oneLine(fields.author),
    };
    if (isShort()) {
      delete ok.answer;
      delete ok.author;
    }
    return ok;
  }

  // The first problem with the form: what to say, and the field it is about.
  // Returns null when the form is ready.
  function problem() {
    var ok = checks();
    function about(field, text) {
      return { field: field, text: text };
    }
    if (newTopicExists()) {
      return about(
        fields.topicName,
        topicValues.indexOf(slugify(fields.topicName.value)) !== -1
          ? "That topic already exists. Pick it from the list instead."
          : "The site uses that name for one of its own pages. Choose another topic name."
      );
    }
    if (!ok.topic) return about(topicField(), isNewTopic() ? "Give the new topic a name." : "Choose a topic. If none fits, press + New topic.");
    if (isStarter(oneLine(fields.title))) return about(fields.title, "Finish the title: put your own words in place of the dots.");
    if (!ok.title) return about(fields.title, "Add a question title.");
    if (existingTitles.indexOf(oneLine(fields.title).toLowerCase()) !== -1) {
      return about(fields.title, "A question with this exact title is already on the site.");
    }
    var tags = isShort() ? [] : tagList();
    if (tags.length > 8) return about(fields.tags, "Use at most 8 tags.");
    if (tags.some(function (tag) { return tag.length > 30; })) return about(fields.tags, "One tag is longer than 30 characters. Put a comma between tags.");
    if (!ok.question) return about(fields.question, "Write the question.");
    if (ok.answer === false) return about(fields.answer, "Write the answer.");
    var line = whyToFix();
    if (line) {
      return about(
        line.field,
        line.repeats
          ? 'Two of the "Why this question?" lines are the same. Each one answers a different question.'
          : 'Each "Why this question?" line needs at least ' + WHY_MIN + " characters."
      );
    }
    if (ok.author === false) return about(fields.author, "Add your name or GitHub username so you get the credit.");
    return null;
  }

  // Shows a message above the buttons or, for a problem, right under its field.
  var badField = null;
  var messageHome = messageBox.nextElementSibling;
  function showMessage(message, field) {
    if (badField) badField.removeAttribute("aria-invalid");
    badField = field || null;
    if (badField) {
      badField.setAttribute("aria-invalid", "true");
      (badField.closest(".field") || badField.closest(".c-step")).appendChild(messageBox);
    } else {
      messageHome.before(messageBox);
    }
    messageBox.textContent = message;
    messageBox.hidden = !message;
  }

  // ----- A small Markdown renderer for the preview -----
  // Everything is escaped first, so typed HTML is shown as text, never run.

  function escapeHtml(text) {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function inline(text) {
    return escapeHtml(text)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  }

  // Splits one table line, "| a | b |", into its cells.
  function cells(line) {
    return line
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map(function (cell) {
        return cell.trim();
      });
  }

  function renderMarkdown(source) {
    var lines = source.replace(/\r/g, "").split("\n");
    var html = [];
    var i = 0;

    function collect(pattern) {
      var items = [];
      while (i < lines.length && pattern.test(lines[i])) {
        items.push("<li>" + inline(lines[i].replace(pattern, "")) + "</li>");
        i += 1;
      }
      return items.join("");
    }

    while (i < lines.length) {
      var line = lines[i];
      if (/^```/.test(line)) {
        var code = [];
        i += 1;
        while (i < lines.length && !/^```/.test(lines[i])) {
          code.push(lines[i]);
          i += 1;
        }
        i += 1;
        html.push("<pre><code>" + escapeHtml(code.join("\n")) + "</code></pre>");
      } else if (/^#{1,6}\s+/.test(line)) {
        html.push("<h3>" + inline(line.replace(/^#{1,6}\s+/, "")) + "</h3>");
        i += 1;
      } else if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1])) {
        // A table: a header row, a row of dashes, then one row per line.
        var head = cells(line);
        var rows = [];
        i += 2;
        while (i < lines.length && /^\s*\|/.test(lines[i])) {
          rows.push(cells(lines[i]));
          i += 1;
        }
        html.push(
          "<table><thead><tr>" +
            head.map(function (cell) { return "<th>" + inline(cell) + "</th>"; }).join("") +
            "</tr></thead><tbody>" +
            rows
              .map(function (row) {
                return "<tr>" + head.map(function (unused, column) { return "<td>" + inline(row[column] || "") + "</td>"; }).join("") + "</tr>";
              })
              .join("") +
            "</tbody></table>"
        );
      } else if (/^\s*[-*]\s+/.test(line)) {
        html.push("<ul>" + collect(/^\s*[-*]\s+/) + "</ul>");
      } else if (/^\s*\d+\.\s+/.test(line)) {
        html.push("<ol>" + collect(/^\s*\d+\.\s+/) + "</ol>");
      } else if (!line.trim()) {
        i += 1;
      } else {
        var paragraph = [];
        while (i < lines.length && lines[i].trim() && !/^(```|#{1,6}\s|\s*[-*]\s|\s*\d+\.\s)/.test(lines[i]) && !(paragraph.length && /^\s*\|/.test(lines[i]))) {
          paragraph.push(lines[i]);
          i += 1;
        }
        html.push("<p>" + inline(paragraph.join(" ")) + "</p>");
      }
    }
    return html.join("");
  }

  function setText(element, text, placeholder) {
    element.textContent = text || placeholder;
    element.classList.toggle("is-empty", !text);
  }

  function setMarkdown(element, markdown, placeholder) {
    element.innerHTML = markdown ? renderMarkdown(markdown) : '<p class="is-empty">' + placeholder + "</p>";
  }

  // ----- Keeping the page in step with the form -----

  // Shows only the parts that belong to the chosen kind, and numbers the steps again.
  function paintKind() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-full]"), function (part) {
      part.hidden = isShort();
    });
    if (isShort()) showTab("look"); // there is no file to look at
    var steps = Array.prototype.filter.call(form.querySelectorAll(".c-step"), function (step) {
      return !step.hidden;
    });
    steps.forEach(function (step, position) {
      step.querySelector(".step-n").textContent = "0" + (position + 1);
    });
  }

  function refresh() {
    paintKind();
    newTopicBox.hidden = !isNewTopic();

    byId("c-path").textContent = filePath();
    byId("c-preview").textContent = buildFile();

    var level = difficulty();
    var pill = byId("p-difficulty");
    pill.className = "pill pill-" + level;
    pill.textContent = level.charAt(0).toUpperCase() + level.slice(1);
    byId("p-topic").textContent = topicLabel();
    setText(byId("p-title"), oneLine(fields.title), "Your question title");
    setMarkdown(byId("p-question"), body(fields.question), "Your question appears here.");
    setMarkdown(byId("p-answer"), body(fields.answer), "Your answer appears here as you type.");
    setText(byId("p-author"), oneLine(fields.author), "you");

    var words = body(fields.answer).split(/\s+/).filter(Boolean).length;
    byId("c-count").textContent = words + (words === 1 ? " word" : " words");

    var ok = checks();
    var names = Object.keys(ok);
    var done = names.filter(function (name) {
      return ok[name];
    }).length;
    var parts = document.querySelectorAll("[data-check]");
    Array.prototype.forEach.call(parts, function (part) {
      part.hidden = !(part.dataset.check in ok);
    });
    names.forEach(function (name) {
      document.querySelector('[data-check="' + name + '"]').classList.toggle("is-ok", ok[name]);
    });
    byId("ready-count").textContent = done + " / " + names.length;
    byId("ready-bar").style.width = (done / names.length) * 100 + "%";
    byId("ready").classList.toggle("is-ready", done === names.length);
    byId("c-send").classList.toggle("is-ready", done === names.length);
    paintHelp(ok, done, names.length);

    Array.prototype.forEach.call(form.querySelectorAll("[data-step]"), function (step) {
      var finished = step.dataset.step.split(" ").every(function (name) {
        return ok[name];
      });
      step.classList.toggle("is-done", finished);
    });

    whyLines().forEach(function (line) {
      var state = byId(line.field.id + "-state");
      state.classList.toggle("is-ok", line.ok);
      if (line.ok) state.textContent = "✓ Good";
      else if (line.repeats) state.textContent = "Same as another line";
      else if (line.length) state.textContent = line.missing + " more character" + (line.missing === 1 ? "" : "s");
      else state.textContent = "At least " + WHY_MIN + " characters";
    });

    // Keep the message only while the same field still has a problem, so it
    // never jumps to another part of the form while someone is typing.
    if (!messageBox.hidden) {
      var current = problem();
      if (current && current.field === badField) showMessage(current.text, badField);
      else showMessage("");
    }
  }

  // ----- The "Ready to send" list takes you to the part it names -----

  function goTo(field) {
    field.focus({ preventScroll: true });
    field.scrollIntoView({ block: "center" });
  }

  function topicField() {
    return isNewTopic() ? fields.topicName : checked("topic") || form.querySelector('input[name="topic"]');
  }

  function goToPart(name) {
    if (name === "topic") goTo(topicField());
    else if (name === "why") goTo((whyToFix() || whyLines()[0]).field);
    else goTo(fields[name]);
  }

  Array.prototype.forEach.call(document.querySelectorAll("[data-check] button"), function (button) {
    button.addEventListener("click", function () {
      goToPart(button.parentNode.dataset.check);
    });
  });

  // ----- The Grim Reaper, and on small screens the bar at the bottom -----

  var firstMissing = "";
  var celebrated = null; // null until the page has been painted once

  function guideLine(ok) {
    if (!ok.topic) return isNewTopic() ? "A new topic. Name it, mortal." : "I come for your question. Which topic?";
    if (!ok.title) return "Good. What do you want to ask? Give it a title.";
    if (!ok.question) return "Good title. Now ask it the way an interviewer would.";
    if (ok.answer === false) return "Questions die without answers. Save this one.";
    if (!ok.why) {
      var left = whyLines().filter(function (line) {
        return !line.ok;
      }).length;
      if (isShort()) return "Why should this question live on?";
      return left === WHY.length ? "But why? Four short lines. I have time." : left === 1 ? "One more why." : left + " more whys.";
    }
    if (ok.author === false) return "Who shall I write in my book?";
    return "Its time has come. Send it!";
  }

  function paintHelp(ok, done, total) {
    firstMissing = Object.keys(ok).filter(function (name) {
      return !ok[name];
    })[0];
    var line = byId("guide-line");
    var text = guideLine(ok);
    if (line.textContent !== text) {
      line.textContent = text;
      if (celebrated !== null && !reducedMotion && line.animate) {
        line.animate([{ transform: "translateY(6px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 260, easing: "ease-out" });
        byId("guide-face").animate([{ transform: "rotate(-5deg)" }, { transform: "rotate(4deg)" }, { transform: "none" }], { duration: 320 });
      }
    }

    byId("next-count").textContent = done + " / " + total;
    byId("next-label").textContent = firstMissing
      ? "Next: " + document.querySelector('[data-check="' + firstMissing + '"] button').dataset.next
      : "Ready to send";
    byId("next-fill").style.width = (done / total) * 100 + "%";

    // One burst when the last part is finished, not for a draft that was already complete.
    var ready = !firstMissing;
    if (celebrated === null) celebrated = ready;
    else if (ready && !celebrated) {
      celebrated = true;
      var bar = byId("next-bar");
      shared.burst(bar.offsetParent ? bar : byId("guide-face"));
    }
  }

  byId("next-bar").addEventListener("click", function () {
    if (firstMissing) goToPart(firstMissing);
    else goTo(byId("c-send"));
  });

  // ----- Quiet topics and title starters -----

  function changed(field) {
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }

  // Puts a title in the form. Asks first if that would replace someone's own words.
  function setTitle(text) {
    var now = oneLine(fields.title);
    var replaceable = !now || isStarter(now);
    if (!replaceable && now !== text && !window.confirm("Replace the title you have typed?")) return false;
    fields.title.value = text;
    changed(fields.title);
    return true;
  }

  function pickTopic(slug) {
    var radio = form.querySelector('input[name="topic"][value="' + slug + '"]');
    radio.checked = true;
    changed(radio);
  }

  // The two big buttons at the top of the page.
  Array.prototype.forEach.call(document.querySelectorAll("[data-kind]"), function (button) {
    button.addEventListener("click", function () {
      var radio = form.querySelector('input[name="kind"][value="' + button.dataset.kind + '"]');
      radio.checked = true;
      changed(radio);
      byId("write").scrollIntoView();
      radio.focus({ preventScroll: true });
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll("[data-pick]"), function (card) {
    card.querySelector("[data-share]").style.width = card.querySelector("[data-share]").dataset.share + "%";
    card.addEventListener("click", function () {
      pickTopic(card.dataset.pick);
      goTo(fields.title);
    });
  });

  starters.forEach(function (button) {
    button.addEventListener("click", function () {
      if (!setTitle(button.dataset.starter)) return;
      var dots = button.dataset.starter.indexOf("…");
      fields.title.focus();
      fields.title.setSelectionRange(dots, dots + 1); // typing replaces the dots
    });
  });

  // ----- Draft kept in this browser -----

  function saveDraft() {
    var draft = { kind: checked("kind").value, topic: topicChoice(), difficulty: difficulty() };
    Object.keys(fields).forEach(function (key) {
      draft[key] = fields[key].value;
    });
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch (error) {}
  }

  function restoreDraft() {
    var draft;
    try {
      draft = JSON.parse(localStorage.getItem(DRAFT_KEY));
    } catch (error) {}
    if (!draft) return;
    Object.keys(fields).forEach(function (key) {
      if (typeof draft[key] === "string") fields[key].value = draft[key];
    });
    ["kind", "topic", "difficulty"].forEach(function (name) {
      var radios = form.querySelectorAll('input[name="' + name + '"]');
      Array.prototype.forEach.call(radios, function (radio) {
        if (radio.value === draft[name]) radio.checked = true;
      });
    });
  }

  form.addEventListener("input", function () {
    byId("sent").hidden = true; // a link made before this change would send the old text
    refresh();
    saveDraft();
  });

  // ----- Formatting toolbar -----

  function wrapSelection(before, after, placeholder) {
    var area = fields.answer;
    var start = area.selectionStart;
    var end = area.selectionEnd;
    var chosen = area.value.slice(start, end) || placeholder;
    if (start === 0) before = before.replace(/^\n+/, "");
    area.setRangeText(before + chosen + after, start, end, "end");
    area.selectionStart = start + before.length;
    area.selectionEnd = start + before.length + chosen.length;
    area.focus();
    area.dispatchEvent(new Event("input", { bubbles: true }));
  }

  var formats = {
    heading: ["\n\n## ", "\n", "Section title"],
    bold: ["**", "**", "bold text"],
    code: ["`", "`", "code"],
    block: ["\n\n```\n", "\n```\n", "code here"],
    list: ["\n- ", "", "list item"],
    table: ["\n\n| ", " | Second column |\n|---|---|\n| value | value |\n", "First column"],
  };

  Array.prototype.forEach.call(form.querySelectorAll("[data-md]"), function (button) {
    button.addEventListener("click", function () {
      var format = formats[button.dataset.md];
      wrapSelection(format[0], format[1], format[2]);
    });
  });

  // ----- Preview / File tabs -----

  var tabs = document.querySelectorAll(".tab");
  function showTab(name) {
    Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (tab) {
      tab.classList.toggle("is-active", tab.dataset.tab === name);
    });
    byId("c-look").hidden = name !== "look";
    byId("c-file").hidden = name !== "file";
  }
  Array.prototype.forEach.call(tabs, function (tab) {
    tab.addEventListener("click", function () {
      showTab(tab.dataset.tab);
    });
  });

  // ----- Copy buttons -----

  function copyText(text) {
    if (!navigator.clipboard) return Promise.resolve(false);
    return navigator.clipboard.writeText(text).then(
      function () {
        return true;
      },
      function () {
        return false;
      }
    );
  }

  function flash(button, copied) {
    // Remember the real label once, so a second click cannot capture "Copied".
    if (!button.dataset.label) button.dataset.label = button.textContent;
    button.textContent = copied ? "Copied" : "Could not copy";
    clearTimeout(button.flashTimer);
    button.flashTimer = setTimeout(function () {
      button.textContent = button.dataset.label;
    }, 1600);
  }

  var copyButton = byId("c-copy");
  copyButton.addEventListener("click", function () {
    copyText(buildFile()).then(function (copied) {
      flash(copyButton, copied);
    });
  });

  // ----- Sending -----

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var wrong = problem();
    if (wrong) {
      showMessage(wrong.text, wrong.field);
      goTo(wrong.field);
      return;
    }

    showMessage("");
    byId("sent").hidden = true;
    sendButton.disabled = true;
    fetch("/api/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(question()),
    })
      .then(function (response) {
        return response.json().then(function (data) {
          return { status: response.status, data: data };
        });
      })
      .then(function (answer) {
        if (answer.status === 201 && String(answer.data.url).indexOf(form.dataset.repo + "/issues/") === 0) showThanks(answer.data.url);
        else if (answer.status === 400) showMessage(answer.data.error);
        else finishOnGitHub();
      })
      .catch(finishOnGitHub) // offline, too many at once, or a site without this service
      .then(function () {
        sendButton.disabled = false;
      });
  });

  var sendButton = byId("c-send");

  // What netlify/functions/send.mjs expects.
  function question() {
    var data = { kind: isShort() ? "short" : "full", title: oneLine(fields.title), website: byId("c-website").value };
    if (isShort()) {
      data.topic = topicLabel();
      data.question = body(fields.question);
      data.why = oneLine(fields.whyReason);
    } else {
      data.path = filePath();
      data.file = buildFile();
    }
    return data;
  }

  function showSent(title, text, link, label, done) {
    byId("sent-title").textContent = title;
    byId("sent-text").textContent = text;
    byId("sent-link").href = link;
    byId("sent-link").textContent = label;
    byId("sent-star").hidden = !done;
    byId("sent-again").hidden = !done;
    byId("write").classList.toggle("is-sent", done);
    byId("sent").hidden = false;
    goTo(byId("sent"));
  }

  function showThanks(url) {
    clearForm();
    byId("guide-line").textContent = "It is written in my book. Thank you.";
    showSent("Thank you! Your question is in.", "A maintainer reads it next. If it fits, it goes live with one of the next updates.", url, "See your question on GitHub", true);
    shared.burst(byId("sent-link"));
  }

  byId("sent-again").addEventListener("click", function () {
    byId("sent").hidden = true;
    byId("write").classList.remove("is-sent");
    refresh();
    byId("guide-line").textContent = guideLine(checks());
    goToPart("topic");
  });

  // Sending from here did not work: GitHub's own form, with everything filled in.
  // An issue, not a new file: for a new file GitHub makes people fork the repository.
  var toCopy = "";
  function finishOnGitHub() {
    // `long` is the text that may not fit in a link, and `box` is its name in the GitHub form.
    var data = question();
    var link, long, box;
    if (isShort()) {
      link = issueLink("suggest-question.yml", { title: "[Question] " + data.title, topic: data.topic, question_title: data.title, why: data.why });
      long = { name: "question", text: data.question };
      box = "The question";
    } else {
      link = issueLink("send-question.yml", { title: "[New question] " + data.title, path: data.path });
      long = { name: "file", text: data.file };
      box = "The file";
    }
    var full = link + "&" + long.name + "=" + encodeURIComponent(long.text);
    var fits = full.length <= MAX_URL;
    toCopy = fits ? "" : long.text;
    showSent(
      "One more step",
      fits
        ? "It could not be sent from here, but nothing is lost. GitHub opens with everything filled in: submit it there. You need a free GitHub account."
        : "It could not be sent from here, but nothing is lost. The button copies your text and opens GitHub: paste it into the box \"" + box + "\" and submit. You need a free GitHub account.",
      fits ? full : link,
      fits ? "Finish on GitHub" : "Copy it and open GitHub",
      false
    );
  }
  byId("sent-link").addEventListener("click", function () {
    if (toCopy) copyText(toCopy);
  });

  // A link to one of the forms in .github/ISSUE_TEMPLATE/, with its fields filled in.
  function issueLink(template, values) {
    return Object.keys(values).reduce(function (link, name) {
      return link + "&" + name + "=" + encodeURIComponent(values[name]);
    }, form.dataset.repo + "/issues/new?template=" + template);
  }

  // Ctrl or Cmd + Enter sends from anywhere in the form.
  form.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      form.requestSubmit();
    }
  });

  byId("c-clear").addEventListener("click", function () {
    if (!window.confirm("Clear everything you have typed?")) return;
    clearForm();
  });

  function clearForm() {
    var kind = checked("kind").value;
    form.reset();
    form.querySelector('input[name="kind"][value="' + kind + '"]').checked = true;
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch (error) {}
    toCopy = "";
    byId("sent").hidden = true;
    showMessage("");
    refresh();
    celebrated = false;
  }

  restoreDraft();
  refresh();
})();
