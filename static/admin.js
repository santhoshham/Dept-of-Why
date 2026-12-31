// The admin page: the filter above the list. The page grants no rights by itself,
// because its links lead to GitHub, which checks who may change the files.
(function () {
  var filterBox = document.getElementById("admin-filter");
  var rows = Array.prototype.slice.call(document.querySelectorAll(".admin-row"));

  function filter() {
    var words = filterBox.value.toLowerCase().split(/\s+/).filter(Boolean);
    var shown = 0;
    rows.forEach(function (row) {
      var text = row.dataset.find.toLowerCase();
      row.hidden = !words.every(function (word) {
        return text.indexOf(word) !== -1;
      });
      if (!row.hidden) shown++;
    });
    document.getElementById("admin-count").textContent = shown + (shown === 1 ? " question" : " questions");
  }

  filterBox.addEventListener("input", filter);
  filter(); // the browser may have kept the text from the last visit
})();
