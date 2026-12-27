// Runs before the page is drawn, so a saved light theme does not flash dark first.
try {
  var savedTheme = localStorage.getItem("devv:theme");
  if (savedTheme === "light" || savedTheme === "dark") {
    document.documentElement.dataset.theme = savedTheme;
  }
} catch (error) {
  // Storage can be unavailable (private mode); the default theme is used.
}
