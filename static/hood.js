// Home page: "Open the hood", three small machines to play with. Every number
// shown is worked out for real, by the same rules the linked answers explain.
(function () {
  var hood = document.getElementById("hood");
  if (!hood) return;
  function byId(id) {
    return document.getElementById(id);
  }
  function make(tag, className, text) {
    var element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  // ----- Choosing a machine -----
  var tabs = Array.prototype.slice.call(hood.querySelectorAll('[role="tab"]'));
  function choose(tab) {
    tabs.forEach(function (one) {
      var on = one === tab;
      one.setAttribute("aria-selected", on ? "true" : "false");
      one.tabIndex = on ? 0 : -1;
      byId(one.getAttribute("aria-controls")).hidden = !on;
    });
  }
  tabs.forEach(function (tab, position) {
    tab.addEventListener("click", function () {
      choose(tab);
    });
    tab.addEventListener("keydown", function (event) {
      var step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      event.stopPropagation();
      var next = tabs[(position + step + tabs.length) % tabs.length];
      choose(next);
      next.focus();
    });
  });

  // ----- 1. A hash table with 8 shelves -----
  var SHELVES = 8;
  var MOST = 12; // words, before it starts again
  var key = byId("hash-key");
  var shelves = [];
  var words = [];

  // Multiply by 31 and add the next letter, the way Java hashes text.
  function hash(word) {
    var number = 0;
    for (var i = 0; i < word.length; i++) number = (Math.imul(number, 31) + word.charCodeAt(i)) >>> 0;
    return number;
  }
  function neighbours(word) {
    return words.filter(function (other) {
      return other !== word && hash(other) % SHELVES === hash(word) % SHELVES;
    });
  }

  for (var i = 0; i < SHELVES; i++) {
    var shelf = make("li", "hash-shelf");
    shelf.appendChild(make("span", "hash-index", i));
    shelf.appendChild(make("span", "hash-words"));
    byId("hash-shelves").appendChild(shelf);
    shelves.push(shelf);
  }

  function put(word) {
    if (words.indexOf(word) !== -1) return false;
    if (words.length >= MOST) {
      words = [];
      shelves.forEach(function (shelf) {
        shelf.lastChild.textContent = "";
      });
    }
    words.push(word);
    shelves[hash(word) % SHELVES].lastChild.appendChild(make("span", "hash-word", word));
    return true;
  }

  // The sum is done again on every letter, so the target moves while you type.
  function aim() {
    var word = key.value.trim();
    var number = hash(word);
    var letters = byId("hash-letters");
    letters.textContent = "";
    word.split("").forEach(function (letter) {
      var chip = make("span", "hash-letter", letter);
      chip.appendChild(make("small", "", letter.charCodeAt(0)));
      letters.appendChild(chip);
    });
    byId("hash-number").textContent = word ? number.toLocaleString("en") : "?";
    byId("hash-place").textContent = word ? "shelf " + (number % SHELVES) : "?";
    shelves.forEach(function (shelf, position) {
      shelf.classList.toggle("is-target", !!word && position === number % SHELVES);
    });
    byId("hash-say").textContent = word ? "The word itself says where it goes. Change one letter and watch the target move." : "Type a word first.";
  }

  key.addEventListener("input", aim);
  byId("hash-form").addEventListener("submit", function (event) {
    event.preventDefault();
    var word = key.value.trim();
    if (!word) {
      key.focus();
      return;
    }
    var isNew = put(word);
    aim();
    var place = "Shelf " + (hash(word) % SHELVES);
    var others = neighbours(word);
    byId("hash-say").textContent = !isNew
      ? "“" + word + "” is already there. Finding it took one sum and a look at one shelf, not all eight."
      : others.length
        ? "Collision! " + place + " already holds “" + others[0] + "”. They share it, and a lookup compares the words on this shelf only."
        : place + " it is. To find “" + word + "” again, do the same sum and look only there.";
    key.select();
  });
  ["cat", "rust", "java", "cache"].forEach(put);
  aim();

  // ----- 2. An array in memory -----
  var START = 1000;
  var SIZE = 4;
  var boxes = [42, 7, 19, 3, 88, 25].map(function (value, index) {
    var box = make("button", "array-box");
    box.type = "button";
    box.appendChild(make("small", "", START + index * SIZE));
    box.appendChild(make("b", "", value));
    box.appendChild(make("span", "", "[" + index + "]"));
    box.setAttribute("aria-label", "Index " + index + ", value " + value);
    box.addEventListener("click", function () {
      pick(index);
    });
    byId("array-boxes").appendChild(box);
    return box;
  });
  function pick(index) {
    boxes.forEach(function (box, position) {
      box.setAttribute("aria-pressed", position === index ? "true" : "false");
      box.classList.toggle("is-passed", position < index);
    });
    byId("array-sum").textContent = START + " + " + index + " × " + SIZE + " = " + (START + index * SIZE);
    byId("array-say").textContent =
      index === 0
        ? "The first item is zero steps from the start. The index is a distance, not a position: that is why it is 0."
        : "Skip " + index + (index === 1 ? " item" : " items") + " and you are there. One sum, however long the array is.";
  }
  pick(0);

  // ----- 3. Adding decimals -----
  function digits(number) {
    return number.toFixed(20);
  }
  function add() {
    var a = Number(byId("float-a").value);
    var b = Number(byId("float-b").value);
    var sum = a / 10 + b / 10;
    var hoped = (a + b) / 10; // the closest the computer can get to the right answer
    byId("float-a-text").textContent = a / 10;
    byId("float-b-text").textContent = b / 10;
    var list = byId("float-kept");
    list.textContent = "";
    [
      [a / 10 + " is stored as", digits(a / 10)],
      [b / 10 + " is stored as", digits(b / 10)],
      ["added together", digits(sum)],
      [hoped + " is stored as", digits(hoped)],
    ].forEach(function (row, position) {
      var line = make("div", position > 1 ? "is-result" : "");
      line.appendChild(make("dt", "", row[0]));
      line.appendChild(make("dd", "", row[1]));
      list.appendChild(line);
    });
    byId("float-say").textContent =
      sum === hoped
        ? a / 10 + " + " + b / 10 + " == " + hoped + " is true. This time the small errors do not show. Try 0.1 and 0.2."
        : a / 10 + " + " + b / 10 + " == " + hoped + " is false! The tiny errors add up to a different number.";
    byId("float-say").classList.toggle("is-off", sum !== hoped);
  }
  byId("float-a").addEventListener("input", add);
  byId("float-b").addEventListener("input", add);
  add();

  hood.hidden = false;
})();
