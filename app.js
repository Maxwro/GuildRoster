// =========================================================
// Forever Armory — real WoW: Forever data
// The data comes from data.js (made by fetch-data.mjs).
// =========================================================

// "let" because the page swaps in fresh data every few minutes (see "Live refresh" at the bottom)
let DATA = window.ARMORY_DATA;
let members = DATA.members;

// ---------- Things you can change ----------

// The API only gives rank numbers, not their names — rename these to match the guild
const RANK_NAMES = { 0: "Guild Master", 1: "Officer", 2: "Veteran", 3: "Member", 4: "Initiate" };

// ---------- Class colours + icons ----------
const CLASS_COLORS = {
  Warrior: "#c69b6d", Paladin: "#f48cba", Hunter: "#aad372", Rogue: "#fff468", Priest: "#ffffff",
  Shaman: "#0070dd", Mage: "#3fc7eb", Warlock: "#8788ee", Druid: "#ff7c0a",
};

// Icons for the achievement categories
const CATEGORY_ICONS = {
  "Classes": "ability_warrior_defensivestance",
  "Tradeskills": "trade_engineering",
  "Dungeons": "achievement_dungeon_gloryoftheraider",
  "Raids": "achievement_boss_onyxia",
  "Player vs. Player": "achievement_arena_2v2_7",
  "Adventure": "inv_misc_map02",
};

// ---------- Small helpers ----------
const $ = (sel) => document.querySelector(sel);
const ICON_URL = "https://render.worldofwarcraft.com/us/icons/56/";
const FALLBACK_ICON = ICON_URL + "inv_misc_questionmark.jpg";

const percent = (done, total) => (total ? Math.round((done / total) * 100) : 0);
const colorOf = (m) => CLASS_COLORS[m.className] || "#ccc";
const classIcon = (className) => `${ICON_URL}classicon_${className.toLowerCase()}.jpg`;
const rankName = (rank) => RANK_NAMES[rank] ?? `Rank ${rank}`;
const fullName = (m) => `${m.name} ${m.surname}`;

// An <img> that shows the red "?" icon if the picture is missing
function img(src, cssClass = "", alt = "") {
  // If a picture doesn't load: try the same file on Retail's image server, then a question mark
  return `<img class="${cssClass}" src="${src || FALLBACK_ICON}" alt="${alt}" loading="lazy"
    onerror="const r=this.src.replace('/forever-eu/','/us/').replace('/forever-us/','/us/'); if(r!==this.src){this.src=r}else{this.onerror=null;this.src='${FALLBACK_ICON}'}">`;
}

function portrait(m, size = "") {
  return `<div class="portrait ${size}" style="--class:${colorOf(m)}">${img(classIcon(m.className))}</div>`;
}

function bar(done, total) {
  const full = total && done >= total ? "done" : "";
  return `<div class="bar ${full}"><span data-w="${percent(done, total)}%"></span></div>`;
}

// Bars start empty and then grow to their width
function growBars() {
  requestAnimationFrame(() => {
    document.querySelectorAll(".bar > span").forEach((el) => (el.style.width = el.dataset.w));
  });
}

// "Less than an hour ago", "1 hour ago", "13 hours ago", "2 days ago"
// Hover over it (see lastOnline below) to see the exact date and time.
function timeAgo(timestamp) {
  if (!timestamp) return "—";
  const hours = Math.floor((Date.now() - timestamp) / 3600000);
  if (hours < 1) return "Less than an hour ago";
  if (hours === 1) return "1 hour ago";
  if (hours < 24) return `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "1 day ago";
  if (days < 30) return `${days} days ago`;
  return new Date(timestamp).toLocaleDateString("en-GB");
}

// The exact moment, e.g. "9 Nov 2026, 22:55"
function exactTime(timestamp) {
  const t = new Date(timestamp);
  return `${niceDate(t)}, ${t.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
}

// "13 hours ago" with the exact time on hover
const lastOnline = (timestamp) =>
  timestamp ? `<span title="${exactTime(timestamp)}">${timeAgo(timestamp)}</span>` : "—";

function niceDate(timestamp) {
  return new Date(timestamp).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

// ---------- State ----------
let classFilter = "All";
let sortBy = "level";
let sortReversed = false; // clicking the same heading again flips the order
let mountFilter = "all";
let current = null; // the character being viewed (null = guild page)

// =========================================================
// GUILD PAGE
// =========================================================
function renderGuild() {
  const g = DATA.guild;
  const gm = members.find((m) => m.rank === 0);

  // The numbers in the guild's headline
  const levels = members.map((m) => m.level);
  const avg = Math.round(levels.reduce((a, b) => a + b, 0) / levels.length);
  // Counted from when the data was fetched, so it doesn't drop to 0 as the data gets older
  const snapshot = new Date(DATA.fetchedAt).getTime();
  const onlineToday = members.filter((m) => m.lastLogin && snapshot - m.lastLogin < 86400000).length;
  const sep = `<span class="sep">·</span>`;

  $("#guild-hero").innerHTML = `
    ${g.crest ? `<canvas id="guild-crest" class="guild-crest" width="179" height="210"></canvas>` : img(ICON_URL + "inv_bannerpvp_02.jpg", "guild-emblem")}
    <h1>${g.name}</h1>
    <div class="ornament">✦</div>
    <div class="tagline">${g.faction} · ${g.ruleset} ruleset · ${DATA.region.toUpperCase()}</div>
    <div class="facts">
      <b>${members.length}</b> members ${sep} highest level <b>${Math.max(...levels)}</b> ${sep}
      average <b>${avg}</b> ${sep} <b>${onlineToday}</b> online in the last day
    </div>
    <div class="sub-facts">${gm ? `Guild Master ${fullName(gm)} · ` : ""}Founded ${niceDate(g.created)}</div>
    ${rpPlaceLine()}`;
  // (a button, not a #link: the part after # in the address picks a character)
  $("#rp-jump")?.addEventListener("click", () => {
    openTab("rp");
    $("#guild-tabs").scrollIntoView({ behavior: "smooth" });
  });

  if (g.crest) drawCrest($("#guild-crest"), g.crest, false);

  // Classes, largest first (used for the roster's class filter)
  const counts = {};
  members.forEach((m) => (counts[m.className] = (counts[m.className] || 0) + 1));
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  // (the class breakdown itself is in the Stats tab)

  // Class filter: text links with each class's icon and colour
  $("#class-filter").innerHTML = ["All", ...sorted.map(([cls]) => cls)].map((cls) => cls === "All"
    ? `<button class="${classFilter === "All" ? "active" : ""}" data-class="All">All</button>`
    : `<button class="class-link ${cls === classFilter ? "active" : ""}" data-class="${cls}" style="--class:${CLASS_COLORS[cls]}">
         <span class="portrait">${img(classIcon(cls))}</span>${cls}
       </button>`).join("");

  renderRoster();
  renderSilly();
  renderCrafters();
  renderRpGuilds();
  renderStats();
}

// ---------- Guild crest ----------
// Blizzard's crest pictures are grey shapes. We paint them in three layers:
// a shield in the background colour, then the border and the emblem in their own colours.
const rgbaText = (c) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${c[3] ?? 1})`;

function loadImage(src) {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

// Colour a grey picture: multiply it with the colour, then cut it back to the picture's shape
function tinted(image, color) {
  const c = document.createElement("canvas");
  c.width = image.width;
  c.height = image.height;
  const ctx = c.getContext("2d");
  ctx.drawImage(image, 0, 0);
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = rgbaText(color);
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(image, 0, 0);
  return c;
}

// Just the guild's banner: Blizzard's banner cloth, border and emblem
// (render.worldofwarcraft.com/.../guild/tabards/), each in the guild's own colour.
// cloth: the dark banner behind the border. Blizzard only has that picture for border
// style 00, so every crest on the page leaves it out — then they all look alike.
async function drawCrest(canvas, crest, cloth = true) {
  const base = crest.emblem.replace(/emblem_[^/]+$/, "");           // the folder with the pictures
  const style = crest.border?.match(/border_(\d+)/)?.[1] ?? "00";   // the guild's border style

  const [banner, border, emblem] = await Promise.all([
    cloth ? `${base}bg_${style}.png` : null,
    crest.border,
    crest.emblem,
  ].map((src) => (src ? loadImage(src) : null)));

  const ctx = canvas.getContext("2d");
  if (banner) ctx.drawImage(tinted(banner, crest.backgroundColor), 0, 0);   // the cloth
  if (border) ctx.drawImage(tinted(border, crest.borderColor), 13, 13);     // the border
  if (emblem) ctx.drawImage(tinted(emblem, crest.emblemColor), 15, 30);     // the emblem
}

// Short reason shown when hovering the "—" in the roster
const noProfileReason = (m) => m.level < 10
  ? "Blizzard publishes profiles from level 10"
  : "Profile not shared by Blizzard (privacy setting, or not logged out yet)";

// The natural first order for each column (names A–Z, but highest level first, newest login first...)
function compare(a, b) {
  if (sortBy === "name") return fullName(a).localeCompare(fullName(b));
  if (sortBy === "race") return a.race.localeCompare(b.race) || b.level - a.level;
  if (sortBy === "rank") return a.rank - b.rank || b.level - a.level;
  if (sortBy === "ilvl") return (b.ilvl || 0) - (a.ilvl || 0);
  if (sortBy === "login") return (b.lastLogin || 0) - (a.lastLogin || 0);
  // By level: same order as the places
  return byLevel(a, b);
}

// When this member reached their current level (a timestamp), or null if we don't know.
// 1. Blizzard's level achievements ("Reach level 60 for the first time on a Hunter"),
//    which exist for 25, 45 and 60. Blizzard lists each one twice: take the earliest.
// 2. Otherwise the time fetch-data.mjs first saw the new level (m.levelAt).
function reachedLevelAt(m) {
  const ids = levelAchievements().get(`${m.level} ${m.className}`) ?? [];
  const times = ids.map((id) => m.achievements?.done?.[id]).filter(Boolean);
  return times.length ? Math.min(...times) : (m.levelAt ?? null);
}

// "60 Hunter" -> the ids of the level achievements for it (made once, then reused)
let levelAchCache = null, levelAchFor = null;
function levelAchievements() {
  if (levelAchFor === ACH) return levelAchCache;
  levelAchCache = new Map();
  for (const [id, a] of Object.entries(ACH)) {
    const hit = /^Reach level (\d+) for the first time on a (\w+)\.$/.exec(a.desc ?? "");
    if (!hit) continue;
    const key = `${hit[1]} ${hit[2]}`;
    levelAchCache.set(key, [...(levelAchCache.get(key) ?? []), id]);
  }
  levelAchFor = ACH;
  return levelAchCache;
}

// Order by level: highest first. At the same level, whoever got there first.
// "Don't know when" goes after a known time; then item level, then the name (A to Z).
function byLevel(a, b) {
  if (a.level !== b.level) return b.level - a.level;
  const ta = reachedLevelAt(a) ?? Infinity;
  const tb = reachedLevelAt(b) ?? Infinity;
  if (ta !== tb) return ta - tb;
  return (b.ilvl || 0) - (a.ilvl || 0) || fullName(a).localeCompare(fullName(b));
}

// Place in the whole guild: the highest level is 1st. Nobody shares a place —
// see byLevel for who goes first at the same level.
function places() {
  const order = [...members].sort(byLevel);
  // (the same order as sorting the roster by level, see compare)
  return new Map(order.map((m, i) => [m.slug, i + 1]));
}

// ===================== Stats tab =====================
// Role colours: checked for colour-blind readers (blue / green / rose) against the dark page
const ROLE_COLORS = { Tank: "#3d8be8", Healer: "#4fb065", DPS: "#c8507f", "No talents yet": "#4a4134" };
const HEALER_SPECS = new Set(["Discipline", "Holy", "Restoration"]);
const SECONDARY_PROFS = new Set(["Cooking", "Fishing", "First Aid"]);

// A member's role, from the talent tree with the most points
function roleOf(m) {
  const trees = window.ARMORY_TALENTS?.[m.classId] ?? [];
  let best = null, most = 0;
  for (const [specId, t] of Object.entries(m.talents ?? {}))
    if (t.points > most) { most = t.points; best = trees.find((tr) => String(tr.id) === specId); }
  if (!best) return "No talents yet";
  if (best.name === "Protection") return "Tank";   // Warrior or Paladin
  if (best.name === "Feral Combat") {
    // Feral: tank or cat? The two bear-only defence talents decide it
    const tankNodes = new Set(best.nodes.filter((n) => /Thick Hide|Feral Instinct/.test(n.name)).map((n) => String(n.id)));
    const picks = m.talents[best.id]?.picks ?? {};
    return Object.keys(picks).some((id) => tankNodes.has(id) && picks[id] > 0) ? "Tank" : "DPS";
  }
  if (HEALER_SPECS.has(best.name)) return "Healer";
  return "DPS";
}

const pct = (n, total) => (total ? Math.round((n / total) * 100) : 0);

// A ring chart: one arc per part, a 2px gap between arcs. The middle shows the biggest
// part's share ("61% DPS"); hovering a part shows that part instead.
function donut(parts, caption) {
  const total = parts.reduce((s, p) => s + p.n, 0);
  const R = 62, C = 2 * Math.PI * R;
  const used = parts.filter((p) => p.n > 0);
  const top = used.reduce((a, b) => (b.n > a.n ? b : a), used[0] ?? { n: 0, name: "" });
  const gap = used.length > 1 ? 2 : 0;
  let start = 0;
  const arcs = used.map((p) => {
    const len = (p.n / total) * C;
    const arc = `<circle class="arc" data-name="${p.name}" data-pct="${pct(p.n, total)}%" data-tip="<b>${p.name}</b> · ${p.n} (${pct(p.n, total)}%)"
      r="${R}" cx="80" cy="80" fill="none" stroke="${p.color}" stroke-width="24"
      stroke-dasharray="${Math.max(len - gap, 0.5)} ${C}" stroke-dashoffset="${-start}"></circle>`;
    start += len;
    return arc;
  }).join("");
  return `
    <svg class="donut" viewBox="0 0 160 160" role="img" aria-label="${caption}: ${used.map((p) => `${p.name} ${p.n}`).join(", ")}">
      <g transform="rotate(-90 80 80)">${arcs}</g>
      <text x="80" y="80" class="donut-n" data-default="${pct(top.n, total)}%">${pct(top.n, total)}%</text>
      <text x="80" y="98" class="donut-cap" data-default="${top.name}">${top.name}</text>
    </svg>`;
}

// The list beside a ring: colour, (icon), name, count and share — the numbers behind the chart
function legend(parts, withIcon) {
  const total = parts.reduce((s, p) => s + p.n, 0);
  return `<ul class="legend">${parts.filter((p) => p.n > 0).map((p) => `
    <li data-name="${p.name}" data-pct="${pct(p.n, total)}%" data-tip="<b>${p.name}</b> · ${p.n} (${pct(p.n, total)}%)">
      <span class="swatch" style="background:${p.color}"></span>
      ${withIcon ? `<span class="portrait">${img(classIcon(p.name))}</span>` : ""}
      <span class="lname">${p.name}</span>
      <span class="lnum num">${p.n}</span><span class="lpct">${pct(p.n, total)}%</span>
    </li>`).join("")}</ul>`;
}

function renderStats() {
  // Roles
  const roles = { Tank: 0, Healer: 0, DPS: 0, "No talents yet": 0 };
  members.forEach((m) => roles[roleOf(m)]++);
  const roleParts = Object.entries(roles).map(([name, n]) => ({ name, n, color: ROLE_COLORS[name] }));
  $("#stat-roles").innerHTML = donut(roleParts, "Roles") + legend(roleParts, false);

  // Classes: the game's own class colours, largest first
  const counts = {};
  members.forEach((m) => (counts[m.className] = (counts[m.className] || 0) + 1));
  const classParts = Object.entries(counts).sort((a, b) => b[1] - a[1])
    .map(([name, n]) => ({ name, n, color: CLASS_COLORS[name] || "#888" }));
  $("#stat-classes").innerHTML = donut(classParts, "Classes") + legend(classParts, true);

  // Professions: too many for a ring, so ranked bars (primary and secondary apart)
  const profs = {};
  members.forEach((m) => (m.professions ?? []).forEach((p) => {
    const e = (profs[p.name] ??= { n: 0, maxed: 0 });
    e.n++;
    if (p.max && p.skill >= p.max && p.max >= 300) e.maxed++;
  }));
  const bars = (secondary) => {
    const group = Object.entries(profs).filter(([name]) => SECONDARY_PROFS.has(name) === secondary);
    const most = Math.max(1, ...group.map(([, e]) => e.n)); // each column measured against its own biggest
    return group.sort((a, b) => b[1].n - a[1].n).map(([name, e]) => `
      <div class="pbar" data-tip="<b>${name}</b> · ${e.n} members · ${e.maxed} at 300">
        <span class="pname">${name}</span>
        <span class="ptrack"><span class="pfill" style="width:${(e.n / most) * 100}%"></span></span>
        <span class="pnum num">${e.n}</span>
      </div>`).join("");
  };
  $("#stat-profs").innerHTML = `
    <div><h4 class="prof-head">Primary</h4>${bars(false)}</div>
    <div><h4 class="prof-head">Secondary</h4>${bars(true)}</div>`;
}

// The ring's middle: the hovered part's share and name, or back to the biggest part
function showInMiddle(card, el) {
  const n = card.querySelector(".donut-n"), cap = card.querySelector(".donut-cap");
  if (!n) return;
  n.textContent = el ? el.dataset.pct : n.dataset.default;
  cap.textContent = el ? el.dataset.name : cap.dataset.default;
}
const resetMiddles = () => document.querySelectorAll("#tab-stats .stat-card").forEach((c) => showInMiddle(c, null));

// Hover: a small tooltip, and the hovered part stands out in its ring
(function chartHover() {
  const tip = $("#chart-tip");
  const panel = $("#tab-stats");
  panel.addEventListener("mousemove", (e) => {
    const el = e.target.closest("[data-tip]");
    if (!el) { tip.hidden = true; panel.querySelectorAll(".dim").forEach((x) => x.classList.remove("dim")); resetMiddles(); return; }
    tip.innerHTML = el.dataset.tip;
    tip.hidden = false;
    const box = panel.getBoundingClientRect();
    tip.style.left = `${e.clientX - box.left + 14}px`;
    tip.style.top = `${e.clientY - box.top + 14}px`;
    const card = el.closest(".stat-card");
    const name = el.dataset.name;
    card.querySelectorAll(".arc, .legend li").forEach((x) => x.classList.toggle("dim", !!name && x.dataset.name !== name));
    showInMiddle(card, name ? el : null);
  });
  panel.addEventListener("mouseleave", () => {
    tip.hidden = true;
    resetMiddles();
    panel.querySelectorAll(".dim").forEach((x) => x.classList.remove("dim"));
  });
})();

// "8th biggest RP guild in EU" under the guild name; clicking it scrolls down to the list
function rpPlaceLine() {
  const list = DATA.rpGuilds ?? [];
  const n = list.findIndex((g) => g.slug === DATA.guild.slug) + 1;
  if (!n || list.length < 2) return "";
  const end = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th");
  const words = n === 1 ? "The biggest" : `${n}${end} biggest`;
  return `<button id="rp-jump" class="rp-jump">${words} RP guild in ${DATA.region.toUpperCase()} ›</button>`;
}

// Biggest RP guilds in EU (top 10). Our own guild is highlighted, and if it isn't
// in the top 10 it's shown underneath with its real place.
function renderRpGuilds() {
  const list = DATA.rpGuilds ?? [];
  $("#rp-tab").hidden = list.length < 2;
  const ours = list.findIndex((g) => g.slug === DATA.guild.slug);
  const shown = list.slice(0, 10).map((g, i) => [g, i + 1]);
  if (ours >= 10) shown.push([list[ours], ours + 1]);
  const banner = (faction) => ICON_URL + (faction === "Horde" ? "inv_bannerpvp_01.jpg" : "inv_bannerpvp_02.jpg");
  $("#rp-body").innerHTML = shown.map(([g, n]) => `
    <tr class="${g.slug === DATA.guild.slug ? "ours" : ""}">
      <td class="place ${n <= 3 ? `top top-${n}` : ""}">${placeLabel(n)}</td>
      <td><div class="who">${g.crest?.emblem
        ? `<canvas class="rp-crest" data-slug="${g.slug}" width="179" height="210"></canvas>`
        : `<span class="portrait">${img(banner(g.faction))}</span>`}<span class="gname">${g.name}</span></div></td>
      <td class="hide-sm">${g.faction ?? ""}</td>
      <td class="num">${g.members}</td>
    </tr>`).join("");
  // Each guild's own crest, drawn the same way as the big one at the top
  for (const [g] of shown) {
    const canvas = g.crest?.emblem && $(`#rp-body canvas[data-slug="${g.slug}"]`);
    if (canvas) drawCrest(canvas, g.crest, false);
  }
}

// 1st, 2nd and 3rd get a big number with small raised letters; the rest a plain number
function placeLabel(n) {
  const letters = ["ST", "ND", "RD"][n - 1];
  return letters ? `<span class="medal"><b>${n}</b><sup>${letters}</sup></span>` : n;
}

// "16 Nov, 01:37" — short enough for a phone
function shortTime(timestamp) {
  const t = new Date(timestamp);
  return `${t.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}, ${t.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
}

// Roster column "Last updated": when Blizzard last updated this character.
// With a profile that is their last logout. Without one, only the level is
// known, and it comes from Blizzard's guild list.
function rosterStamp(m) {
  if (m.hasProfile && m.lastLogin) {
    return `<span title="Updated at their last logout">${shortTime(m.lastLogin)}</span><small>${timeAgo(m.lastLogin)}</small>`;
  }
  const why = m.level < 10 ? "Under level 10" : "Hidden";
  const when = DATA.rosterChanged ? shortTime(DATA.rosterChanged) : "—";
  return `<span class="muted" title="${noProfileReason(m)} Level from Blizzard's guild list.">${when}</span><small>${why} · level only</small>`;
}

// The same stamp as one small line, shown under the name on phones
function phoneStamp(m) {
  if (m.hasProfile && m.lastLogin) return `Updated ${shortTime(m.lastLogin)}`;
  const why = m.level < 10 ? "Under level 10" : "Hidden";
  return DATA.rosterChanged ? `${why}<br>Level: ${shortTime(DATA.rosterChanged)}` : why;
}

function renderRoster() {
  const list = members
    .filter((m) => classFilter === "All" || m.className === classFilter)
    .sort((a, b) => (sortReversed ? -compare(a, b) : compare(a, b)));

  const place = places();

  // Arrow on the heading we're sorting by
  document.querySelectorAll("#roster-head th").forEach((th) => {
    const active = th.dataset.sort === sortBy;
    th.classList.toggle("sorted", active);
    th.dataset.arrow = active ? (sortReversed ? "▴" : "▾") : "";
  });

  $("#roster-body").innerHTML = list.map((m) => `
    <tr data-slug="${m.slug}">
      <td class="place ${place.get(m.slug) <= 3 ? `top top-${place.get(m.slug)}` : ""}">${placeLabel(place.get(m.slug))}</td>
      <td>
        <div class="who">
          ${portrait(m)}
          <span class="cname" style="color:${colorOf(m)}">${m.name} <span class="surname">${m.surname}</span>
            <span class="stamp-sm">${phoneStamp(m)}</span></span>
        </div>
      </td>
      <td class="num">${m.level}</td>
      <td class="hide-sm">${m.race}</td>
      <td class="${m.rank === 0 ? "rank-gm" : ""}">${rankName(m.rank)}</td>
      <td class="hide-sm">${!m.hasProfile
        ? `<span class="muted" title="${noProfileReason(m)}">—</span>`
        : m.ilvl
          ? m.ilvl
          : `<span class="muted" title="No gear on at their last logout">No gear</span>`}</td>
      <td class="stamp hide-sm">${rosterStamp(m)}</td>
    </tr>`).join("");
}

// =========================================================
// SILLY LEADERBOARD — numbers from the in-game Statistics window
// (fetch-data.mjs saves them per member as m.silly)
// =========================================================
const SILLY = {
  deaths:   { column: "Deaths",   note: "Every death, anywhere. Each character counts on its own." },
  falling:  { column: "Falls",    note: "Deaths from falling." },
  drowning: { column: "Drowned",  note: "Deaths from drowning." },
  fire:     { column: "Burned",   note: "Deaths from fire and lava." },
  fatigue:  { column: "Fatigue",  note: "Deaths from fatigue: swam too far out to sea." },
  fish:     { column: "Fish caught",   note: "Fish caught (and the odd boot)." },
  critters: { column: "Critters killed", note: "Rabbits, squirrels, frogs and other harmless critters killed." },
};
let sillyCat = "deaths"; // the category link that's picked (Deaths, Fishing, Critters)
let sillySub = "deaths"; // under Deaths: Total or one way to die

// Members with a number above 0, highest first. Equal numbers share a place (1, 2, 2, 4).
function sillyRanking(key) {
  const list = members.filter((m) => (m.silly?.[key] ?? 0) > 0).sort((a, b) => b.silly[key] - a.silly[key] || fullName(a).localeCompare(fullName(b)));
  let place = 0;
  return list.map((m, i) => {
    if (i === 0 || m.silly[key] < list[i - 1].silly[key]) place = i + 1;
    return { m, place, value: m.silly[key] };
  });
}

function sillyRow({ m, place, value }) {
  return `
    <tr data-slug="${m.slug}">
      <td class="place ${place <= 3 ? `top top-${place}` : ""}">${placeLabel(place)}</td>
      <td><div class="who">${portrait(m)}<span class="cname" style="color:${colorOf(m)}">${m.name} <span class="surname">${m.surname}</span></span></div></td>
      <td class="num">${value.toLocaleString("en-GB")}</td>
    </tr>`;
}

function renderSilly() {
  const key = sillyCat === "deaths" ? sillySub : sillyCat;
  const ranking = sillyRanking(key);
  const q = $("#silly-search").value.trim().toLowerCase();
  $("#silly-subs").hidden = sillyCat !== "deaths";
  $("#silly-col").textContent = SILLY[key].column;

  if (q) {
    // Searching: show everyone who matches, with their real place
    const found = members.filter((m) => fullName(m).toLowerCase().includes(q));
    const rows = found.map((m) => ranking.find((r) => r.m === m)).filter(Boolean).sort((a, b) => a.place - b.place);
    const missing = found.length - rows.length;
    $("#silly-body").innerHTML = rows.map(sillyRow).join("") +
      (!found.length ? `<tr class="empty"><td colspan="3">Nobody in the guild matches “${q}”</td></tr>`
        : missing ? `<tr class="empty"><td colspan="3">${missing} more match${missing > 1 ? "es" : ""} with nothing on this board yet (or no Blizzard profile)</td></tr>` : "");
  } else {
    $("#silly-body").innerHTML = ranking.slice(0, 50).map(sillyRow).join("") ||
      `<tr class="empty"><td colspan="3">Nobody yet</td></tr>`;
  }
  $("#silly-note").textContent = `${SILLY[key].note} Top 50 shown (nobody with 0) — search to find anyone's place.`;
}

// =========================================================
// PROFESSIONS — who has which profession, and who knows which recipe
// DATA.recipeBook = [{ name, recipes: [{ id, name, cat, spell, how, skill }] }]
// m.professions   = [{ name, skill, max, recipes: [known recipe ids] }]
// =========================================================
const RECIPE_BOOK = Object.fromEntries((DATA.recipeBook ?? []).map((p) => [p.name, p.recipes]));
// Recipes learned from an item (Schematic:, Pattern:, Plans: ...) link to that item's page, which says
// where to get it. Trainer recipes have no item: they link to the spell, whose page shows the trainer.
const wowheadLink = (r) => r.item
  ? `https://www.wowhead.com/forever/item=${r.item}`
  : `https://www.wowhead.com/forever/spell=${r.spell}`;
let crafterProf = null; // the profession picked on the guild page
let crafterSpec = "All"; // and the specialization picked under it
let crafterSort = "skill", crafterReversed = false; // column the list is sorted by (click a heading)

// ---------- Specializations ----------
// Blizzard doesn't say who has which specialization, but Wowhead marks the recipes only one
// specialization can learn (recipe.spec). Knowing one of those = having that specialization.
const RECIPE_BY_ID = new Map(Object.values(RECIPE_BOOK).flat().map((r) => [r.id, r]));
const SPEC_PARENT = { "Master Axesmith": "Weaponsmith", "Master Hammersmith": "Weaponsmith", "Master Swordsmith": "Weaponsmith" };
const specsOf = (profName) => [...new Set((RECIPE_BOOK[profName] ?? []).map((r) => r.spec).filter(Boolean))];

// The most specific specialization found in a character's recipes (null = can't tell)
function specOf(p) {
  const found = [...new Set((p.recipes ?? []).map((id) => RECIPE_BY_ID.get(id)?.spec).filter(Boolean))];
  return found.find((s) => SPEC_PARENT[s]) ?? found[0] ?? null;
}

// Can someone with this specialization learn this recipe? (unknown specialization: yes, any)
function canLearn(r, spec) {
  if (!r.spec || !spec || r.spec === spec || SPEC_PARENT[spec] === r.spec) return true;
  return spec === "Weaponsmith" && SPEC_PARENT[r.spec] === "Weaponsmith"; // can still pick a master path
}

function crafterProfessions() {
  const counts = {};
  members.forEach((m) => (m.professions ?? []).forEach((p) => (counts[p.name] = (counts[p.name] || 0) + 1)));
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([name]) => name);
}

function renderCrafters() {
  const profs = crafterProfessions();
  if (!crafterProf || !profs.includes(crafterProf)) crafterProf = profs[0];
  $("#crafter-profs").innerHTML = profs.map((p) =>
    `<button class="${p === crafterProf ? "active" : ""}" data-prof="${p}">${p}</button>`).join("");

  const book = RECIPE_BOOK[crafterProf] ?? [];
  const specs = specsOf(crafterProf);
  if (crafterSpec !== "All" && crafterSpec !== "Unknown" && !specs.includes(crafterSpec)) crafterSpec = "All";
  $("#crafter-specs").hidden = !specs.length;
  $("#crafter-spec-col").hidden = !specs.length;
  $("#crafter-specs").innerHTML = ["All", ...specs, "Unknown"].map((s) =>
    `<button class="${s === crafterSpec ? "active" : ""}" data-spec="${s}">${s === "Unknown" ? "Not known yet" : s}</button>`).join("");
  $("#recipe-search").closest(".search").hidden = !book.length;
  $("#recipe-names").innerHTML = book.map((r) => `<option value="${r.name.replace(/"/g, "&quot;")}">`).join("");

  // A recipe typed in the box (exact name) narrows the list to who knows it
  const q = $("#recipe-search").value.trim().toLowerCase();
  const recipe = q ? book.find((r) => r.name.toLowerCase() === q) : null;

  const have = members
    .map((m) => ({ m, p: (m.professions ?? []).find((p) => p.name === crafterProf) }))
    .filter((x) => x.p)
    .map((x) => ({ ...x, spec: specs.length ? specOf(x.p) : null }))
    .filter((x) => crafterSpec === "All" || (crafterSpec === "Unknown" ? !x.spec
      : x.spec === crafterSpec || SPEC_PARENT[x.spec] === crafterSpec))
    .map((x) => ({ ...x, known: x.p.recipes?.length ?? 0, learnable: book.filter((r) => canLearn(r, x.spec)).length }));
  // Default order: highest first for Skill and Recipes known, A–Z for Name; clicking again reverses
  const byName = (a, b) => fullName(a.m).localeCompare(fullName(b.m));
  const order = {
    name: byName,
    skill: (a, b) => b.p.skill - a.p.skill || b.known - a.known || byName(a, b),
    recipes: (a, b) => b.known - a.known || b.p.skill - a.p.skill || byName(a, b),
  }[crafterSort];
  have.sort((a, b) => (crafterReversed ? -order(a, b) : order(a, b)));
  document.querySelectorAll("#crafter-head th").forEach((th) => {
    const active = th.dataset.sort === crafterSort;
    th.classList.toggle("sorted", active);
    th.dataset.arrow = active ? (crafterReversed ? "▴" : "▾") : "";
    if (!th.dataset.arrow) delete th.dataset.arrow;
  });
  if (!book.length) $("#crafter-head [data-sort=recipes]").hidden = true;
  else $("#crafter-head [data-sort=recipes]").hidden = false;
  const shown = recipe ? have.filter((x) => x.p.recipes?.includes(recipe.id)) : have;

  $("#crafter-summary").innerHTML = recipe
    ? `<b>${shown.length}</b> of ${have.length} members with ${crafterProf} know
       <a href="${wowheadLink(recipe)}" target="_blank" rel="noopener">${recipe.name}</a>
       ${recipe.how.length ? `<span class="muted">· ${recipe.how.join(", ")}</span>` : ""}`
    : q ? `<span class="muted">Pick a recipe from the list as you type.</span>`
    : crafterSpec === "Unknown" ? `<b>${have.length}</b> members with ${crafterProf} whose specialization isn't known yet.`
    : crafterSpec !== "All" ? `<b>${have.length}</b> ${crafterSpec}${crafterSpec.endsWith("r") ? "s" : ""} (${crafterProf}), highest skill first.`
    : `<b>${have.length}</b> members have ${crafterProf}. Click Skill or Recipes known to sort.`;

  $("#crafter-body").innerHTML = shown.map((x) => {
    return `
      <tr data-slug="${x.m.slug}">
        <td><div class="who">${portrait(x.m)}<span class="cname" style="color:${colorOf(x.m)}">${x.m.name} <span class="surname">${x.m.surname}</span></span></div></td>
        <td class="skill-cell"><span class="num">${x.p.skill} / ${x.p.max}</span>${bar(x.p.skill, x.p.max)}</td>
        ${specs.length ? `<td class="spec-cell">${x.spec ?? `<span class="muted">—</span>`}</td>` : ""}
        ${book.length ? `<td class="hide-sm skill-cell"><span class="num">${x.known} / ${x.learnable}</span>${bar(x.known, x.learnable)}</td>` : ""}
      </tr>`;
  }).join("") || `<tr class="empty"><td colspan="4">Nobody yet</td></tr>`;
  growBars();
}

// ---------- A character's recipes (character page, Professions tab) ----------
let recipeProf = null;      // which of their professions is shown
let recipeFilter = "all";   // "all", "known" or "missing"

function renderRecipes(m) {
  const profs = (m.professions ?? []).filter((p) => RECIPE_BOOK[p.name]);
  if (!profs.some((p) => p.name === recipeProf)) recipeProf = profs[0]?.name ?? null;
  $("#recipe-profs").innerHTML = profs.map((p) =>
    `<button class="${p.name === recipeProf ? "active" : ""}" data-prof="${p.name}">${p.name}</button>`).join("");
  $("#recipe-filters").hidden = !profs.length;
  if (!profs.length) {
    $("#recipe-summary").innerHTML = "";
    $("#recipes").innerHTML = `<div class="empty">No crafting professions with recipes.</div>`;
    return;
  }

  const p = profs.find((x) => x.name === recipeProf);
  const spec = specOf(p);
  const hasSpecs = specsOf(p.name).length > 0;
  // Recipes of other specializations can't be learned, so they don't count as missing
  const book = RECIPE_BOOK[p.name].filter((r) => canLearn(r, spec));
  const known = new Set(p.recipes ?? []);
  $("#recipe-summary").innerHTML = `
    <b>${book.filter((r) => known.has(r.id)).length}</b> of ${book.length} ${p.name} recipes known
    ${hasSpecs ? `<div class="spec-line">Specialization: <b>${spec ?? "not known yet"}</b></div>` : ""}
    <div class="hint">Skill ${p.skill} / ${p.max}. ${hasSpecs ? (spec
      ? `Recipes only other specializations can learn are left out. `
      : `No specialization recipe learned yet, so every specialization's recipes are shown. `) : ""}Click a recipe to see it on Wowhead.</div>`;

  const find = $("#recipe-find").value.trim().toLowerCase();
  const list = book.filter((r) => (recipeFilter === "all" || (recipeFilter === "known") === known.has(r.id))
    && (!find || r.name.toLowerCase().includes(find)));
  // Grouped by Blizzard's categories (Elixirs, Potions, ...), in order of skill needed.
  // Specialization recipes get their own groups ("Dragonscale only"), after the rest.
  const groups = new Map();
  for (const r of [...list].sort((a, b) => !!a.spec - !!b.spec || (a.skill ?? 999) - (b.skill ?? 999) || a.name.localeCompare(b.name))) {
    const key = r.spec ? `${r.spec} only` : r.cat;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  $("#recipes").innerHTML = list.length ? [...groups].map(([cat, rs]) => `
    <div class="recipe-group">
      <h3 class="recipe-cat ${rs[0].spec ? "spec" : ""}">${cat} <span>${rs.length}</span></h3>
      ${rs.map((r) => `
        <a class="recipe ${known.has(r.id) ? "" : "missing"}" href="${wowheadLink(r)}" target="_blank" rel="noopener">
          <span class="rname">${r.name}</span>
          <span class="rhow">${r.how.join(", ")}${r.skill ? ` <span class="rskill">${r.how.length ? "· " : ""}skill ${r.skill}${r.unsure ? `<span class="unsure" title="Not confirmed yet: no recipe item to check this number against">?</span>` : ""}</span>` : ""}</span>
        </a>`).join("")}
    </div>`).join("") : `<div class="empty">${find ? `No recipe matches “${find}”.` : "Nothing here."}</div>`;
}

// =========================================================
// CHARACTER PAGE
// =========================================================
// When Blizzard last updated this character.
// With a profile: at their last logout. Without one we only have the guild list.
function updateStamp(m) {
  if (m.hasProfile && m.lastLogin) return `Updated ${exactTime(m.lastLogin)} — at their last logout`;
  if (DATA.rosterChanged) return `Level updated ${exactTime(DATA.rosterChanged)} — from Blizzard's guild list`;
  return "";
}

function renderCharacter(m) {
  // Headline
  const sep = `<span class="sep">·</span>`;
  $("#char-hero").innerHTML = `
    ${portrait(m, "lg")}
    <h1 class="char-name" style="color:${colorOf(m)}">${m.name} <span class="surname">${m.surname}</span></h1>
    <div class="ornament">✦</div>
    <div class="tagline">Level ${m.level} ${m.race} ${m.className}</div>
    <div class="facts">
      ${rankName(m.rank)} of <b>${DATA.guild.name}</b> ${sep} ${DATA.guild.ruleset}
      ${m.hasProfile ? `${sep} item level <b>${m.ilvl || "—"}</b> ${sep} last online <span title="${exactTime(m.lastLogin)}">${timeAgo(m.lastLogin).toLowerCase()}</span>` : ""}
    </div>
    <div class="sub-facts stamp">${updateStamp(m)}</div>`;

  // No profile from Blizzard: explain why, depending on the level
  $("#no-profile").hidden = m.hasProfile;
  $("#no-profile").innerHTML = m.level < 10
    ? `This character is below level 10. Blizzard only publishes a character's gear, mounts and
       achievements once they reach level 10 and log out.`
    : `Blizzard doesn't share this character's profile right now. Usually that's because the player has
       turned off <strong>Community Sites and Apps</strong> in their Battle.net privacy settings. It can also
       mean they haven't logged out since passing level 10, or that the character was recently renamed.`;
  $("#char-tabs").hidden = !m.hasProfile;
  if (!m.hasProfile) return;

  renderGear(m);
  renderTalents(m);
  renderRecipes(m);
  renderMounts(m);
  renderAchievements(m);
  growBars();
}

function renderGear(m) {
  // Blizzard saves gear at logout — someone who logged out undressed shows (almost) nothing
  const note = !m.ilvl
    ? `<div class="empty">No gear was equipped when this character last logged out.</div>`
    : "";
  $("#gear").innerHTML = note + (m.equipment.length
    ? m.equipment.map((g) => `
        <div class="item" style="--q: var(--q-${g.quality})">
          ${img(DATA.itemIcons[g.itemId], "item-icon")}
          <div>
            <div class="slot">${g.slot}</div>
            <div class="iname">${g.name}</div>
          </div>
          ${g.ilvl ? `<span class="lvl">ilvl ${g.ilvl}</span>` : ""}
        </div>`).join("")
    : "");

  // "Health ........... 711"
  const leader = (name, value) =>
    `<div class="leader"><span>${name}</span><span class="dots"></span><span class="val num">${value}</span></div>`;

  $("#stats").innerHTML = Object.entries(m.stats)
    .filter(([, v]) => v != null)
    .map(([name, v]) => leader(name.replace(" %", ""), `${v}${name.includes("%") ? "%" : ""}`))
    .join("");

  $("#professions").innerHTML = m.professions.length
    ? m.professions.map((p) => `
        <div class="prof">
          ${leader(p.name, `${p.skill} / ${p.max}`)}
          ${bar(p.skill, p.max)}
        </div>`).join("")
    : `<div class="empty">No professions learned yet.</div>`;
}

// ---------- Talents ----------
// The trees come from talents.js (same for everyone); m.talents says what this
// character picked: { specId: { points, picks: { talentId: rank } } }
const TREE_ROWS = 7, TREE_COLS = 4;

function renderTalents(m) {
  const trees = (window.ARMORY_TALENTS || {})[m.classId] || [];
  const mine = m.talents || {};
  const pointsIn = (t) => mine[t.id]?.points || 0;
  const total = trees.reduce((sum, t) => sum + pointsIn(t), 0);

  $("#talent-summary").innerHTML = !trees.length
    ? `<div class="hint">No talent trees are known for this class yet.</div>`
    : `<b class="plain">${trees.map(pointsIn).join(" / ")}</b>
       <div class="hint">${total
          ? `${total} points spent, as of their last logout. Hover over a talent (or tap it) to read what it does.`
          : "No talent points spent yet."}</div>`;

  $("#talents").innerHTML = trees.map((t) => {
    const picks = mine[t.id]?.picks || {};
    // Blizzard gives each tree its own block of columns (1-4, 7-10, 14-17), so
    // count from the tree's first column. Anything outside the 4 x 7 grid is a
    // leftover that isn't in the game's tree, so it's only shown if it was picked.
    const firstCol = Math.min(...t.nodes.map((n) => n.col));
    const nodes = t.nodes
      .map((n) => ({ ...n, col: n.col - firstCol + 1, rank: picks[n.id] || 0 }))
      .filter((n) => n.row <= TREE_ROWS && n.col <= TREE_COLS);
    return `
      <div class="tree">
        <div class="tree-head">
          ${img(t.icon, "tree-icon")}
          <span class="tree-name">${t.name}</span>
          <span class="tree-points">${pointsIn(t)}</span>
        </div>
        <!-- the tree's painted backdrop from the game: talent-bg/<tree id>.jpg -->
        <div class="tree-grid" style="background-image:
          linear-gradient(rgba(12, 9, 7, .35), rgba(12, 9, 7, .35)), url('talent-bg/${t.id}.jpg')">${nodes.map(talentNode).join("")}</div>
      </div>`;
  }).join("");
}

function talentNode(n) {
  const state = n.rank >= n.max ? "maxed" : n.rank > 0 ? "some" : "none";
  // The text of the rank they have; with no points, what the first rank would do
  const text = n.ranks[Math.max(n.rank, 1) - 1] || "";
  const facts = [n.cost, n.range, n.cast, n.cooldown].filter(Boolean).join(" · ");
  return `
    <div class="talent ${state} ${n.col > TREE_COLS / 2 ? "tip-left" : ""}" tabindex="0"
         style="grid-row:${n.row}; grid-column:${n.col}">
      ${img(n.icon, "", n.name)}
      <span class="trank">${n.rank}/${n.max}</span>
      <div class="tip">
        <div class="tip-name">${n.name}</div>
        <div class="tip-rank">Rank ${n.rank} of ${n.max}</div>
        ${facts ? `<div class="tip-facts">${facts}</div>` : ""}
        <div class="tip-text">${n.rank ? "" : "<i>Not picked. First rank:</i> "}${text}</div>
      </div>
    </div>`;
}

// Mounts this character's faction can use (The Freeblades are Alliance)
// Blizzard lists a few mounts twice (same name, same picture, two IDs): only one
// is shown — the copy this character owns, otherwise the first one.
function usableMounts(m) {
  const faction = DATA.guild.faction;
  const kept = new Map();
  for (const x of DATA.mounts) {
    if (x.faction && x.faction !== faction) continue;
    // Blizzard's own test entries, not real mounts
    if (x.name.startsWith("[PH]") || x.name === "Translocation") continue;
    const key = x.name + "|" + x.image;
    const before = kept.get(key);
    if (!before || (m.mounts.includes(x.id) && !m.mounts.includes(before.id))) kept.set(key, x);
  }
  return [...kept.values()];
}

function renderMounts(m) {
  const all = usableMounts(m);
  const owned = m.mounts;
  const count = all.filter((x) => owned.includes(x.id)).length;

  $("#mount-summary").innerHTML = `
    <b>${count}</b> of ${all.length} mounts collected
    <div class="hint">Mounts an ${DATA.guild.faction} character can use, collected ones first.</div>`;

  const list = all
    .filter((x) => {
      const has = owned.includes(x.id);
      if (mountFilter === "owned") return has;
      if (mountFilter === "missing") return !has;
      return true;
    })
    .sort((a, b) => owned.includes(b.id) - owned.includes(a.id) || a.name.localeCompare(b.name));

  $("#mounts").innerHTML = list.length
    ? list.map((x) => {
        const has = owned.includes(x.id);
        // "how" comes from mount-sources.json; mounts nobody has a source for get no line
        const where = x.how ? x.how.join("<br>") : x.source !== "Unknown" ? x.source : "";
        return `
          <div class="mount ${has ? "" : "missing"}" title="${has ? "Collected" : "Not collected yet"}">
            ${img(x.image, "", x.name)}
            <div class="mname">${x.name}</div>
            ${has ? "" : `<div class="msource">Not collected</div>`}
            ${where ? `<div class="msource">${where}</div>` : ""}
          </div>`;
      }).join("")
    : `<div class="empty">Nothing here yet.</div>`;
}

// ---------- Achievements ----------
let achCat = null;        // the open category's id (null = overview)
let achSub = "All";       // subcategory chip, e.g. "Kalimdor"
let achShow = "missing";  // "missing", "earned" or "all"
const openAch = new Set(); // achievements whose checklist is unfolded

let ACH = DATA.achievements;
const isEarned = (m, id) => m.achievements.done[id];

// The achievements that matter for this character
// (class achievements: only their own class, so a Rogue isn't "missing" Druid ones)
function relevantIds(cat, m) {
  let ids = cat.ids.filter((id) => ACH[id]);
  if (cat.name === "Classes") ids = ids.filter((id) => ACH[id].sub === m.className);
  return withoutCopies(ids, m);
}

// Blizzard lists every Forever achievement twice, with two different IDs
// (same name, same text). Show only one: the copy this character has earned,
// otherwise the first one.
function withoutCopies(ids, m) {
  const kept = new Map();
  for (const id of ids) {
    const key = ACH[id].name + "|" + ACH[id].desc;
    if (!kept.has(key) || (isEarned(m, id) && !isEarned(m, kept.get(key)))) kept.set(key, id);
  }
  return ids.filter((id) => [...kept.values()].includes(id));
}

// Every step of an achievement, with how far this character got
function steps(m, id) {
  const a = ACH[id];
  const earned = isEarned(m, id);
  return a.criteria.map((c) => {
    const p = m.achievements.criteria[c.id];
    const done = !!earned || p === true;
    return { desc: c.desc || a.desc, have: done ? c.amount : (typeof p === "number" ? p : 0), need: c.amount, done };
  });
}

// One number pair for the whole achievement, e.g. 5/14 areas or 47/150 skill
function progressOf(m, id) {
  const s = steps(m, id);
  if (s.length === 1 && s[0].need > 1) return { have: Math.min(s[0].have, s[0].need), need: s[0].need };
  return { have: s.filter((x) => x.done).length, need: s.length };
}

function renderAchievements(m) {
  $("#ach-overview").hidden = !!achCat;
  $("#ach-detail").hidden = !achCat;
  if (achCat) { renderAchDetail(m); return; }

  const cats = DATA.achTree.map((c) => ({ ...c, ids: relevantIds(c, m) })).filter((c) => c.ids.length);
  const total = cats.reduce((sum, c) => sum + c.ids.length, 0);
  const earnedIn = (c) => c.ids.filter((id) => isEarned(m, id)).length;
  const earnedAll = cats.reduce((sum, c) => sum + earnedIn(c), 0);

  $("#ach-summary").innerHTML = `
    <b>${earnedAll}</b> of ${total} achievements earned <span class="muted">(${percent(earnedAll, total)}%)</span>
    <div class="hint">Choose a category to see exactly what's left, including what the game hides until level 25.</div>`;

  $("#ach-cats").innerHTML = cats.map((c) => {
    const n = earnedIn(c);
    const left = c.ids.length - n;
    return `
      <button class="ach-cat" data-cat="${c.id}">
        ${img(ICON_URL + (CATEGORY_ICONS[c.name] || "achievement_general") + ".jpg", "cicon")}
        <div>
          <div class="cname">${c.name} <span class="cnum">${n} of ${c.ids.length}</span></div>
          ${bar(n, c.ids.length)}
        </div>
        <div class="cmore">${left ? `${left} left ›` : "Complete"}</div>
      </button>`;
  }).join("");

  $("#ach-recent").innerHTML = m.achievements.recent.length
    ? m.achievements.recent.map((a) => `
        <li>
          ${img(ACH[a.id]?.icon, "ricon")}
          <span>${a.name}</span>
          <span class="rwhen">${niceDate(a.time)}</span>
        </li>`).join("")
    : `<li class="empty">No achievements yet.</li>`;
}

function renderAchDetail(m) {
  const cat = DATA.achTree.find((c) => c.id === achCat);
  const ids = relevantIds(cat, m);
  const subs = cat.name === "Classes" ? [] : cat.subs;

  // Subcategory first, then earned/missing
  const inSub = ids.filter((id) => achSub === "All" || ACH[id].sub === achSub);
  const earnedList = inSub.filter((id) => isEarned(m, id));
  const missingList = inSub.filter((id) => !isEarned(m, id));
  const earnedTotal = ids.filter((id) => isEarned(m, id)).length;

  // Missing: closest to done first. Earned: newest first.
  const closeness = (id) => { const p = progressOf(m, id); return p.have / p.need; };
  missingList.sort((a, b) => closeness(b) - closeness(a) || ACH[a].name.localeCompare(ACH[b].name));
  earnedList.sort((a, b) => isEarned(m, b) - isEarned(m, a));
  const list = achShow === "earned" ? earnedList : achShow === "missing" ? missingList : [...missingList, ...earnedList];

  const subLink = (name) => {
    const subIds = name === "All" ? ids : ids.filter((id) => ACH[id].sub === name);
    const n = subIds.filter((id) => isEarned(m, id)).length;
    return `<button class="${achSub === name ? "active" : ""}" data-sub="${name}">${name} <span class="count">${n}/${subIds.length}</span></button>`;
  };
  const showLink = (key, label, n) =>
    `<button class="${achShow === key ? "active" : ""}" data-show="${key}">${label} <span class="count">${n}</span></button>`;

  $("#ach-detail").innerHTML = `
    <button class="back-link" data-ach-back>‹ All categories</button>
    <div class="detail-head">
      ${img(ICON_URL + (CATEGORY_ICONS[cat.name] || "achievement_general") + ".jpg", "cicon")}
      <h3>${cat.name}${cat.name === "Classes" ? ` · ${m.className}` : ""}</h3>
    </div>
    <div class="summary"><b>${earnedTotal}</b> of ${ids.length} earned</div>
    <div class="controls">
      ${subs.length ? `<div class="textlinks">${["All", ...subs].map(subLink).join("")}</div>` : "<div></div>"}
      <div class="textlinks">
        ${showLink("missing", "Not earned yet", missingList.length)}
        ${showLink("earned", "Earned", earnedList.length)}
        ${showLink("all", "All", inSub.length)}
      </div>
    </div>
    <div class="ach-list">
      ${list.length ? list.map((id) => achRow(m, id)).join("") : `<div class="empty">${achShow === "missing" ? "Nothing left here. Well done." : "None earned here yet."}</div>`}
    </div>`;
  growBars();
}

function achRow(m, id) {
  const a = ACH[id];
  const earned = isEarned(m, id);
  const p = progressOf(m, id);
  const s = steps(m, id);
  const canOpen = s.length > 1 || (s.length === 1 && s[0].need > 1);
  const open = canOpen && openAch.has(id);

  const right = earned
    ? `<span class="earned-date">Earned ${niceDate(earned)}</span>`
    : canOpen
      ? `<span class="prog-num">${p.have} / ${p.need}</span>${bar(p.have, p.need)}`
      : `<span class="muted">Not earned</span>`;

  const checklist = open && s.length > 1
    ? `<ul class="crit-list">${s.map((x) => `
        <li class="${x.done ? "done" : ""}">${x.desc}${x.need > 1 ? ` <span class="muted">(${x.have}/${x.need})</span>` : ""}</li>`).join("")}
      </ul>`
    : "";

  return `
    <div class="ach-row ${earned ? "earned" : ""} ${canOpen ? "clickable" : ""} ${open ? "open" : ""}" data-ach="${id}">
      ${img(a.icon, "ricon")}
      <div class="ach-text">
        <div class="ach-name">${a.name}</div>
        <div class="ach-desc">${a.desc}</div>
      </div>
      <div class="ach-right">${right}</div>
      ${canOpen && s.length > 1 ? `<span class="chev">${open ? "▴" : "▾"}</span>` : ""}
    </div>
    ${checklist}`;
}

// All clicks inside the achievements tab
$("#tab-achievements").addEventListener("click", (e) => {
  if (!current) return;
  const t = e.target;
  const cat = t.closest("[data-cat]");
  const sub = t.closest("[data-sub]");
  const show = t.closest("[data-show]");
  const row = t.closest(".ach-row.clickable");

  if (cat) { achCat = Number(cat.dataset.cat); achSub = "All"; achShow = "missing"; openAch.clear(); }
  else if (t.closest("[data-ach-back]")) achCat = null;
  else if (sub) achSub = sub.dataset.sub;
  else if (show) achShow = show.dataset.show;
  else if (row) {
    const id = Number(row.dataset.ach);
    openAch.has(id) ? openAch.delete(id) : openAch.add(id);
  } else return;

  renderAchievements(current);
  growBars();
});

// =========================================================
// PAGE SWITCHING  (#name-surname in the address = character page)
// =========================================================
// options.keep = true: redraw with fresh data but stay where you are (used by the live refresh)
function route(options) {
  const keep = options?.keep === true;
  // Browsers turn letters like ñ or ë in the address into %C3%B1 etc. — turn them back
  let slug = location.hash.slice(1);
  try { slug = decodeURIComponent(slug); } catch { /* not encoded */ }
  current = members.find((m) => m.slug === slug) || null;
  if (!keep) {
    achCat = null; // a new character starts on the achievement overview
    openAch.clear();
  }

  $("#guild-view").hidden = !!current;
  $("#char-view").hidden = !current;

  if (current) {
    renderCharacter(current);
    document.title = `${fullName(current)} · Forever Armory`;
  } else {
    renderGuild();
    document.title = `<${DATA.guild.name}> · Forever Armory`;
  }
  growBars();
  if (!keep) window.scrollTo(0, 0);
}

const openCharacter = (slug) => (location.hash = slug);

// =========================================================
// SEARCH + LOGIN
// =========================================================
function searchMatches() {
  const q = $("#search").value.trim().toLowerCase();
  if (!q) return [];
  return members.filter((m) =>
    [fullName(m), m.race, m.className].some((v) => v.toLowerCase().includes(q))
  ).slice(0, 12);
}

function renderResults() {
  const box = $("#results");
  const q = $("#search").value.trim();
  if (!q) { box.hidden = true; return; }

  const list = searchMatches();
  box.hidden = false;
  box.innerHTML = list.length
    ? list.map((m) => `
        <li data-slug="${m.slug}">
          ${portrait(m)}
          <div>
            <div style="color:${colorOf(m)}">${fullName(m)}</div>
            <div class="rmeta">Level ${m.level} ${m.race} ${m.className} · ${rankName(m.rank)}</div>
          </div>
        </li>`).join("")
    : `<li class="no-match">Nobody in the guild matches “${q}”</li>`;
}

// =========================================================
// CLICKS & TYPING
// =========================================================
window.addEventListener("hashchange", route);

$("#roster-body").addEventListener("click", (e) => {
  const row = e.target.closest("tr[data-slug]");
  if (row) openCharacter(row.dataset.slug);
});

$("#class-filter").addEventListener("click", (e) => {
  const link = e.target.closest("button[data-class]");
  if (!link) return;
  classFilter = link.dataset.class;
  document.querySelectorAll("#class-filter button").forEach((b) => b.classList.toggle("active", b === link));
  renderRoster();
});

// Click a column heading to sort by it; click it again to reverse the order
$("#roster-head").addEventListener("click", (e) => {
  const th = e.target.closest("th[data-sort]");
  if (!th) return;
  if (th.dataset.sort === sortBy) sortReversed = !sortReversed;
  else { sortBy = th.dataset.sort; sortReversed = false; }
  renderRoster();
});

// Silly Leaderboard: pick a category, search, click a name to open the character
$("#silly-cats").addEventListener("click", (e) => {
  const link = e.target.closest("button[data-cat]");
  if (!link) return;
  sillyCat = link.dataset.cat;
  document.querySelectorAll("#silly-cats button").forEach((b) => b.classList.toggle("active", b === link));
  renderSilly();
});
$("#silly-subs").addEventListener("click", (e) => {
  const link = e.target.closest("button[data-sub]");
  if (!link) return;
  sillySub = link.dataset.sub;
  document.querySelectorAll("#silly-subs button").forEach((b) => b.classList.toggle("active", b === link));
  renderSilly();
});
$("#silly-search").addEventListener("input", renderSilly);

// Professions (guild page): pick a profession, type a recipe, click a name
$("#crafter-profs").addEventListener("click", (e) => {
  const link = e.target.closest("button[data-prof]");
  if (!link) return;
  crafterProf = link.dataset.prof;
  crafterSpec = "All";
  $("#recipe-search").value = "";
  renderCrafters();
});
$("#recipe-search").addEventListener("input", renderCrafters);
$("#crafter-specs").addEventListener("click", (e) => {
  const link = e.target.closest("button[data-spec]");
  if (!link) return;
  crafterSpec = link.dataset.spec;
  renderCrafters();
});
// Clicking a crafter opens their Professions tab, on the profession picked here
$("#crafter-body").addEventListener("click", (e) => {
  const row = e.target.closest("tr[data-slug]");
  if (!row) return;
  recipeProf = crafterProf;
  openTab("recipes");
  openCharacter(row.dataset.slug);
});

// Professions (character page): pick a profession, filter known/missing
$("#recipe-profs").addEventListener("click", (e) => {
  const link = e.target.closest("button[data-prof]");
  if (!link) return;
  recipeProf = link.dataset.prof;
  renderRecipes(current);
});
$("#recipe-find").addEventListener("input", () => renderRecipes(current));
$("#crafter-head").addEventListener("click", (e) => {
  const th = e.target.closest("th[data-sort]");
  if (!th) return;
  if (th.dataset.sort === crafterSort) crafterReversed = !crafterReversed;
  else { crafterSort = th.dataset.sort; crafterReversed = false; }
  renderCrafters();
});
$("#recipe-filters").addEventListener("click", (e) => {
  const link = e.target.closest("button[data-filter]");
  if (!link) return;
  recipeFilter = link.dataset.filter;
  document.querySelectorAll("#recipe-filters button").forEach((b) => b.classList.toggle("active", b === link));
  renderRecipes(current);
});
$("#tab-silly").addEventListener("click", (e) => {
  const row = e.target.closest("[data-slug]");
  if (row) openCharacter(row.dataset.slug);
});

$("#search").addEventListener("input", renderResults);
$("#search").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    const first = searchMatches()[0];
    if (first) { openCharacter(first.slug); $("#search").value = ""; $("#results").hidden = true; }
  }
  if (e.key === "Escape") $("#results").hidden = true;
});
$("#results").addEventListener("click", (e) => {
  const li = e.target.closest("li[data-slug]");
  if (!li) return;
  openCharacter(li.dataset.slug);
  $("#search").value = "";
  $("#results").hidden = true;
});
document.addEventListener("click", (e) => {
  if (!e.target.closest(".search")) $("#results").hidden = true;
});

// Tabs: each .tab-group (guild page, character page) switches only its own tabs and panels
function openTab(name) {
  const tab = document.querySelector(`.tab[data-tab="${name}"]`);
  const group = tab.closest(".tab-group");
  group.querySelectorAll(":scope > .tabs .tab, :scope > .panel").forEach((el) => el.classList.remove("active"));
  tab.classList.add("active");
  $(`#tab-${name}`).classList.add("active");
  growBars();
}
document.querySelectorAll(".tab").forEach((tab) => tab.addEventListener("click", () => openTab(tab.dataset.tab)));

$("#mount-filters").addEventListener("click", (e) => {
  const link = e.target.closest("button[data-filter]");
  if (!link || !current) return;
  document.querySelectorAll("#mount-filters button").forEach((b) => b.classList.toggle("active", b === link));
  mountFilter = link.dataset.filter;
  renderMounts(current);
  growBars();
});

// ---------- Start ----------
// Blizzard's API rules ask sites to credit them, so this one line stays
function renderFooter() {
  $("#footer").textContent = "World of Warcraft and its data © Blizzard Entertainment";
}

renderFooter();
route();

// =========================================================
// LIVE REFRESH
// Every few minutes, load data.js again. If it's newer than what we have,
// swap it in and redraw — staying on the same page, tab and category.
// =========================================================
const CHECK_EVERY_MINUTES = 1; // the data itself is fetched every 3 minutes

function reloadData() {
  const script = document.createElement("script");
  script.src = `data.js?t=${Date.now()}`; // the ?t= stops the browser using an old cached copy
  script.onload = () => {
    script.remove();
    const fresh = window.ARMORY_DATA;
    if (!fresh || fresh.fetchedAt === DATA.fetchedAt) return; // nothing new yet
    DATA = fresh;
    members = DATA.members;
    ACH = DATA.achievements;
    renderFooter();
    route({ keep: true });
  };
  script.onerror = () => script.remove();
  document.body.appendChild(script);
}

setInterval(reloadData, CHECK_EVERY_MINUTES * 60 * 1000);
