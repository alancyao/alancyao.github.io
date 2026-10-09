// Fills the games shelf in the home page's Builds section with the three highest-rated games.
//
// The games site is a separate repository served from the same domain. Its /games/catalog.js sets
// window.CATALOG = { variant, genres, games } before this script runs. If the catalog is missing
// or has no rated games, the shelf is left out and the games keep their sentence and two links.
// Nothing here touches the rest of the section (Namae), which is plain HTML.

const GAMES = "/games/";
const INK = "#1f1a14";
const PAPER = "#fffbf2";
const DEFAULT_ACCENT = "#f2cf99";
const SHOWN = 3;
const NOTES = ["", "This is the highest rated.", "These are the two highest rated.", "These are the three highest rated."];
// Two clips side by side sit within a fraction of a pixel of each other. Placements this close, as a share of the screen's height, count as a tie.
const TIE = 0.01;

const root = document.documentElement;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
// A visitor who has asked their browser to save data gets posters, and clips only on request.
const saveData = Boolean(navigator.connection && navigator.connection.saveData);
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

/** Every clip on the shelf: { slot, frame, video, held }. `held` means the visitor paused it. */
const clips = [];
/** On touch screens, the clip that is playing because it is the one most in view. */
let inView = null;

const wall = document.querySelector("[data-builds-wall]");
try {
  const shelf = wall && wall.querySelector(".shelf");
  const top = shelf ? topRated(window.CATALOG) : [];
  if (top.length) {
    stock(shelf, top, window.CATALOG);
    root.dataset.builds = "ready";
    watch();
  } else {
    leaveOut();
  }
} catch (error) {
  leaveOut();
  console.warn("The builds shelf was left out:", error);
}

/** No shelf: the empty boxes go, and the games are their sentence and two links. */
function leaveOut() {
  root.dataset.builds = "none";
  clips.length = 0;
  if (wall) wall.textContent = "";
  const note = document.querySelector("[data-builds-note]");
  if (note) note.hidden = true;
}

/** The highest-rated games, best first. Unrated games and malformed entries are skipped. */
function topRated(catalog) {
  const games = catalog && Array.isArray(catalog.games) ? catalog.games : [];
  return games
    .filter((game) => game && typeof game.id === "string" && game.id && typeof game.title === "string" && Number.isFinite(game.score))
    .sort((a, b) => b.score - a.score)
    .slice(0, SHOWN);
}

/** Puts one game in each empty box and removes the boxes that are left over. */
function stock(shelf, games, catalog) {
  const genres = new Map((Array.isArray(catalog.genres) ? catalog.genres : []).filter(Boolean).map((genre) => [genre.id, genre]));
  const slots = [...shelf.querySelectorAll(".slot")];
  slots.slice(games.length).forEach((slot) => slot.remove());
  games.forEach((game, i) => fill(slots[i], game, genres.get(game.genre)));

  const note = document.querySelector("[data-builds-note]");
  if (note) {
    note.textContent = NOTES[games.length];
    note.hidden = false;
  }
}

function fill(slot, game, genre) {
  const media = game.media || {};
  const id = encodeURIComponent(game.id);
  const page = inGames(game.url, `${id}/`);
  const poster = inGames(media.poster, `media/${id}.jpg`);

  const accent = /^#[0-9a-f]{6}$/i.test(game.accent || "") ? game.accent : DEFAULT_ACCENT;
  const [onAccent, onAccentText] = textOn(accent);
  slot.style.setProperty("--accent", accent);
  slot.style.setProperty("--on-accent", onAccent);
  slot.style.setProperty("--on-accent-text", onAccentText);

  const titleId = `build-${id}`;
  const title = slot.querySelector("[data-title]");
  title.id = titleId;
  title.textContent = game.title;
  slot.querySelector(".box").setAttribute("aria-labelledby", titleId);
  slot.querySelector("[data-play-title]").textContent = ` ${game.title}`;
  slot.querySelectorAll("[data-game-link]").forEach((link) => link.setAttribute("href", page));

  const genreName = (genre && (genre.short || genre.name)) || game.genre;
  if (genreName) slot.querySelector("[data-genre]").textContent = genreName;
  else slot.querySelector(".tag").remove();

  const score = slot.querySelector("[data-score]");
  score.textContent = String(game.score);
  score.toggleAttribute("data-long", score.textContent.length > 2);

  // The model's name is shown exactly as the catalog gives it.
  const label = slot.querySelector("[data-model]");
  if (typeof game.model === "string" && game.model) {
    label.textContent = `Built by ${game.model}`;
    label.title = label.textContent;
  } else {
    label.remove();
  }

  const frame = slot.querySelector(".clip");
  const video = frame.querySelector("video");
  const toggle = frame.querySelector(".clip-toggle");
  frame.style.backgroundImage = `url("${poster}")`;
  video.poster = poster;
  video.muted = true;
  const sources = [
    ["video/webm", inGames(media.webm, `media/${id}.webm`)],
    ["video/mp4", inGames(media.mp4, `media/${id}.mp4`)],
  ];
  for (const [type, src] of sources) {
    const source = document.createElement("source");
    source.type = type;
    source.src = src;
    video.append(source);
  }

  const clip = { slot, frame, video, held: false };
  clips.push(clip);

  const toggleLabel = toggle.querySelector("[data-toggle-label]");
  const describe = () => {
    const playing = !video.paused;
    frame.classList.toggle("is-playing", playing);
    toggleLabel.textContent = `${playing ? "Pause" : "Play"} clip of ${game.title}`;
  };
  video.addEventListener("play", describe);
  video.addEventListener("pause", describe);
  describe();

  toggle.addEventListener("click", () => {
    if (video.paused) {
      clip.held = false;
      play(clip);
    } else {
      clip.held = true;
      video.pause();
    }
  });

  // Mouse: the clip plays while the pointer is on the box. Keyboard: while focus is in the box.
  slot.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse") autoplay(clip);
  });
  slot.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse" && !hasKeyboardFocus(slot)) stop(clip);
  });
  slot.addEventListener("focusin", () => {
    if (finePointer.matches && hasKeyboardFocus(slot)) autoplay(clip);
  });
  slot.addEventListener("focusout", (event) => {
    if (finePointer.matches && !slot.contains(event.relatedTarget) && !slot.matches(":hover")) stop(clip);
  });
}

/** Whether focus is in the slot and the browser is showing a focus ring for it. */
function hasKeyboardFocus(slot) {
  try {
    return Boolean(slot.querySelector(":focus-visible"));
  } catch {
    // A browser that does not know :focus-visible: any focus counts.
    return slot.contains(document.activeElement);
  }
}

/** Starts a clip and stops the others, so at most one plays. */
function play(clip) {
  for (const other of clips) if (other !== clip) stop(other);
  clip.frame.classList.add("is-live");
  const started = clip.video.play();
  if (started) started.catch(() => {});
}

/** Starts a clip without being asked to. Never under reduced motion or data saving, never after the visitor paused it. */
function autoplay(clip) {
  if (!reduceMotion.matches && !saveData && !clip.held) play(clip);
}

/** Pauses a clip and shows its poster again. */
function stop(clip) {
  clip.held = false;
  clip.video.pause();
  clip.frame.classList.remove("is-live");
}

/** Touch screens have no hover, so the clip most in view plays and the rest stay paused. */
function watch() {
  let queued = false;
  const update = () => {
    queued = false;
    if (finePointer.matches || reduceMotion.matches || document.hidden) {
      inView = null;
      return;
    }
    const next = mostInView();
    if (next === inView) return;
    inView = next;
    if (next) autoplay(next);
    else clips.forEach(stop);
  };
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };
  // When the tab is hidden or a preference changes, everything stops and the rule is applied afresh.
  const reset = () => {
    inView = null;
    clips.forEach(stop);
    update();
  };
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue);
  document.addEventListener("visibilitychange", reset);
  reduceMotion.addEventListener("change", reset);
  finePointer.addEventListener("change", reset);
  update();
}

/** The clip with the most of itself on screen, nearest the middle. A tie goes to the earlier, higher-rated clip. None if all are under 60% visible. */
function mostInView() {
  const height = window.innerHeight;
  let best = null;
  let bestScore = 0;
  for (const clip of clips) {
    const box = clip.frame.getBoundingClientRect();
    if (!box.height) continue;
    // Measured against the smaller of the clip and the screen, so a clip taller than the screen can still win.
    const visible = (Math.min(box.bottom, height) - Math.max(box.top, 0)) / Math.min(box.height, height);
    if (visible < 0.6) continue;
    const offCentre = Math.abs((box.top + box.bottom) / 2 - height / 2) / height;
    // The current clip gets a small head start so two equally placed clips do not trade places.
    const score = visible - offCentre + (clip === inView ? 0.1 : 0);
    // A later clip has to be clearly better placed to take over from an earlier one.
    if (score > bestScore + (best ? TIE : 0)) {
      best = clip;
      bestScore = score;
    }
  }
  return best;
}

/** A same-origin path inside the games site. Anything else falls back to the site's own layout. */
function inGames(path, fallback) {
  const base = window.location.origin + GAMES;
  if (typeof path === "string" && path) {
    try {
      const url = new URL(path, base);
      if (url.origin === window.location.origin && url.pathname.startsWith(GAMES)) return url.pathname + url.search;
    } catch {
      // Fall through to the conventional path.
    }
  }
  return GAMES + fallback;
}

/** Text colours for a box of the given accent: [text on the accent, text on that text colour]. */
function textOn(accent) {
  const onInk = contrast(accent, INK);
  const onPaper = contrast(accent, PAPER);
  if (onInk >= onPaper && onInk >= 4.5) return [INK, PAPER];
  if (onPaper > onInk && onPaper >= 4.5) return [PAPER, INK];
  // A narrow band of mid-tones is too dark for ink and too light for paper. Black still passes.
  return ["#000000", PAPER];
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
