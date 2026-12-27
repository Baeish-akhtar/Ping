const STORAGE_KEY = "brainping_scores";

/**
 * Save a game score to sessionStorage.
 * @param {string} game - Game identifier (e.g. "typing")
 * @param {number} points - Normalized score (0-100)
 * @param {string} label - Display label (e.g. "64 WPM")
 */
function saveScore(game, points, label) {
  try {
    const scores = getScores();
    scores[game] = {
      points: points,
      label: label,
      updatedAt: Date.now()
    };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(scores));
  } catch (err) {
    // Ignore storage errors (e.g. private browsing or quota limits)
  }
}

/**
 * Retrieve saved game scores from sessionStorage.
 * @returns {Object} Map of game identifier to score object
 */
function getScores() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (err) {
    return {};
  }
}
