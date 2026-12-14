const isGamesPage = window.location.pathname === "/games" || window.location.pathname === "/play.html";
const isAppsPage = window.location.pathname === "/apps";

const ZERO_WIDTH = ["​", "‌", "‍", "⁠", "﻿"];
const ZERO_WIDTH_RE = /​|‌|‍|‎|‏|⁠|﻿/g;

function stripZeroWidth(text) {
  return text.replace(ZERO_WIDTH_RE, "");
}

function createSpanElements(text) {
  const points = Array.from(text);
  return points.map((char, index) => {
    const span = document.createElement("span");
    span.textContent = index < points.length - 1 ? char + ZERO_WIDTH[Math.floor(Math.random() * ZERO_WIDTH.length)] : char;
    return span;
  });
}

function saveUrlToSession(url) {
  sessionStorage.setItem("GoUrl", url);
}

function handleAppClick(app) {
  if (app.say) {
    alert(app.say);
  }

  let selectedUrl = app.link;
  if (app.links && app.links.length > 1) {
    selectedUrl = promptUserForLink(app.links);
    if (!selectedUrl) return false;
  }

  const proxy = app.proxy;

  // isInTabMode is declared in main.js
  if (app.local) {
    saveUrlToSession(selectedUrl);
    window.location.href = isInTabMode ? selectedUrl : "tabs";
  } else if (app.local2) {
    saveUrlToSession(selectedUrl);
    window.location.href = selectedUrl;
  } else if (app.blank) {
    blank(selectedUrl, proxy);
  } else if (app.now) {
    blank(selectedUrl, proxy);
    if (isInTabMode) window.location.href = selectedUrl;
  } else {
    openUrl(selectedUrl, proxy);
    if (isInTabMode) blank(selectedUrl, proxy);
  }

  return false;
}

function promptUserForLink(links) {
  const options = links.map((link, index) => `${index + 1}: ${link.name}`).join("\n");

  const choice = prompt(`Select a link by entering the corresponding number:\n${options}`);
  const selectedIndex = parseInt(choice, 10) - 1;

  if (Number.isNaN(selectedIndex) || selectedIndex < 0 || selectedIndex >= links.length) {
    alert("Invalid selection. Please try again.");
    return null;
  }

  return links[selectedIndex].url;
}

function renderAppCard(app) {
  const columnDiv = document.createElement("div");
  columnDiv.classList.add("column");

  const categories = (app.categories || []).map(tag => tag.replace(/,+$/, "")).join(" ");
  columnDiv.setAttribute("data-category", categories);

  const link = document.createElement("a");
  link.onclick = () => handleAppClick(app);

  const image = document.createElement("img");
  image.width = 145;
  image.height = 145;
  image.loading = "lazy";

  if (app.image) {
    image.src = app.image;
  } else {
    image.style.display = "none";
  }

  const paragraph = document.createElement("p");
  for (const span of createSpanElements(app.name)) {
    paragraph.appendChild(span);
  }

  if (app.error) {
    paragraph.style.color = "red";
    app.say = app.say || "This app is currently not working.";
  } else if (app.load) {
    paragraph.style.color = "yellow";
    app.say = app.say || "This app may experience excessive loading times.";
  } else if (app.partial) {
    paragraph.style.color = "yellow";
    app.say = app.say || "This app is currently experiencing some issues, it may not work for you.";
  }

  link.appendChild(image);
  link.appendChild(paragraph);
  columnDiv.appendChild(link);


  return columnDiv;
}

function getJsonPath() {
  if (isGamesPage) return "/assets/json/games.min.json";
  if (isAppsPage) return "/assets/json/apps.min.json";
  return "/assets/json/apps.min.json";
}

function applyAppFlags(app) {
  if (app.categories?.includes("local")) {
    app.local = true;
  }

  if (app.link && (app.link.includes("now.gg") || app.link.includes("nowgg.me"))) {
    if (app.partial === null || app.partial === undefined) {
      app.partial = true;
      app.say = "Now.gg is currently not working for some users.";
    }
  }

  if (app.link?.includes("nowgg.nl")) {
    if (app.error === null || app.error === undefined) {
      app.error = true;
      app.say = "NowGG.nl is currently down.";
    }
  }
}

// Replaced at build time with the per-build key. [0] is identity, so dev serves the plain
// dataset and the production payload arrives as an encoded string instead of an array.
const CATALOGUE_KEY = [0];

function decodeCatalogue(payload) {
  const binary = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index) ^ CATALOGUE_KEY[index % CATALOGUE_KEY.length];
  return JSON.parse(new TextDecoder().decode(bytes));
}

const catalogueSections = new Map();

const gameGenres = [
  ["Game Sites & Cloud Gaming", /^(?:Amazon Luna|Fancade|Newgrounds|Steam|Addicting Games|Geforce NOW|Neal\.Fun|Two Player Games|Donitz - itch\.io)$/i],
  ["Horror & Mystery", /FNAF|Five Nights|Haunted|FeedVid|Dreader|A Dark Room|Buckshot Roulette/i],
  ["Rhythm & Music", /Friday Night Funkin|^FNF/i],
  ["Racing & Driving", /drift|race|racing|\bkart|stunt cars|drive mad|moto x3m|mx3m|earn to die|happy wheels|tanuki sunset/i],
  ["Sports", /baseball|basketball|basket random|football|soccer|rocket league|8 ball pool|snow rider|wrassling|tiny fishing/i],
  ["Puzzles, Words & Trivia", /wordl|connections|globle|brain test|riddle school|quiz|google feud|marbles garden|3 slices|merge fruit|sugar sugar|tetris|sandtrix|there is no game|deal or no deal/i],
  ["Simulation, Idle & Sandbox", /papa|cooking mama|clicker|\bidle\b|tycoon|sandbox|sand spiel|thisissand|animal crossing|bitlife|capitalist|candy box|mr\. mine|space plan|jacksmith|duck life|interactive buddy|shapez/i],
  ["Retro & Emulation", /(?:\bGBA\b|\bNES\b|\bSNES\b|Mario 64|Smash Bros 64|Golden Eye|Windows 96|Pokemon Heart|Light Platinum)/i],
  ["Multiplayer", /\.io$|\.lol$|gartic phone|rocket bot royale|poke\w*n showdown|stumble guys|buildnow|precision client|^kiomet$|^hordes$/i],
  ["Platformers & Arcade", /mario|jump|parkour|^red ball|^g-switch|^ovo$|fancy pants|celeste|kirby|pizza tower|slope|temple run|tiny square|crossy road|ninja cat|tunnel rush|dino game|google snake|^saul run/i],
  ["Action & Adventure", /shooter|fight|doom|counter strike|half-life|krunker|mortal kombat|shell shockers|deadshot|siege|apex legends|fortnite|fallout|gunspin|n-gon|rooftop snipers|narrow one|^kirka$|^venge$|^cryzen$|deepest sword|gladihoppers|btd/i],
];

const appNameSections = new Map([
  ["Shopping", ["Amazon", "Temu"]],
  ["Sports", ["ESPN", "Fifa Rosters", "MLB", "NFL", "NBA", "Premier League", "GOAL"]],
  ["Music & Audio", ["Soundcloud", "Spotify"]],
  ["Email & Messaging", ["Discord", "Discord - Login", "Telegram", "Proton Mail"]],
  ["Design & Productivity", ["Pixlr", "Canva", "Trello"]],
  ["Browsing & Reference", ["Firefox Web Browser", "Google", "Wikipedia", "Wattpad", "BuzzFeed Quizzes"]],
  ["Development & Learning", ["Github", "VS Code", "Vercel", "W3Schools", "Scratch"]],
  ["Social", ["Pinterest"]],
  ["Games & Cloud Gaming", ["Steam", "Gidd.io Games"]],
].flatMap(([name, titles]) => titles.map(title => [title, name])));

const gameTagSections = [
  ["local", "Local Games"], ["android", "Android Games"], ["emu", "Retro & Emulation"],
  ["sports", "Sports"], ["2P", "Multiplayer"], ["flash", "Flash Games"],
];

const appTagSections = [
  ["cs", "Game Utilities"], ["android", "Emulators"], ["emu", "Emulators"],
  ["cloud", "Games & Cloud Gaming"], ["game", "Games & Cloud Gaming"],
  ["message", "Email & Messaging"], ["mail", "Email & Messaging"],
  ["ai", "AI Tools"], ["ad", "Writing & Research"], ["ts", "Writing & Research"],
  ["pc", "Writing & Research"], ["tool", "Design & Productivity"],
  ["media", "Video & Streaming"], ["stream", "Video & Streaming"], ["social", "Social"],
];

function getCatalogueSection(app) {
  const tags = (app.categories || []).map(tag => tag.replace(/,+$/, ""));
  const groups = isGamesPage ? gameTagSections : appTagSections;
  if (isGamesPage) {
    const platform = groups.slice(0, 3).find(([tag]) => tags.includes(tag));
    if (platform) return platform[1];
    return gameGenres.find(([, pattern]) => pattern.test(app.name))?.[0]
      ?? groups.find(([tag]) => tags.includes(tag))?.[1]
      ?? "More Games";
  }
  return appNameSections.get(app.name) ?? groups.find(([tag]) => tags.includes(tag))?.[1] ?? "More Apps";
}

function createCatalogueSection(name) {
  const grid = document.createElement("div");
  const section = document.createElement("section");
  section.classList.add("catalogue-section");
  const heading = document.createElement("h2");
  heading.textContent = name;
  grid.classList.add("catalogue-grid");
  section.append(heading, grid);
  return { section, grid };
}

function loadAppsFromJson() {
  fetch(getJsonPath())
    .then(response => response.json())
    .then(data => (typeof data === "string" ? decodeCatalogue(data) : data))
    .then(appsList => {
      const catalogue = document.querySelector(".apps");
      const apps = appsList.filter(app => !app.custom);
      apps.sort((a, b) => a.name.localeCompare(b.name));

      for (const app of apps) {
        applyAppFlags(app);
        const card = renderAppCard(app);
        const name = getCatalogueSection(app);
        card.dataset.section = name;
        if (!catalogueSections.has(name)) catalogueSections.set(name, createCatalogueSection(name));
        catalogueSections.get(name).grid.appendChild(card);
      }

      const category = document.getElementById("category");
      const sections = document.createElement("optgroup");
      sections.label = "Browse by section";
      for (const [name, { section }] of [...catalogueSections].sort(([a], [b]) => a.localeCompare(b))) {
        catalogue.appendChild(section);
        sections.appendChild(new Option(name, `section:${name}`));
      }
      category.appendChild(sections);
      applyFilters();
    })
    .catch(error => {
      console.error("Error fetching app data:", error);
    });
}

function applyFilters() {
  const searchTerm = (document.getElementById("search")?.value ?? "").toLowerCase();
  const selected = document.getElementById("category").value;

  for (const card of document.getElementsByClassName("column")) {
    const name = stripZeroWidth(card.querySelector("p").textContent).toLowerCase();
    const tags = card.getAttribute("data-category").split(" ");
    const matchesCategory = selected === "all" || tags.includes(selected) || selected === `section:${card.dataset.section}`;
    card.hidden = !name.includes(searchTerm) || !matchesCategory;
  }

  for (const section of document.querySelectorAll(".catalogue-section")) {
    section.hidden = !section.querySelector(".column:not([hidden])");
  }
}

function filterByCategory() {
  applyFilters();
}

function filterBySearchTerm() {
  applyFilters();
}

window.category = filterByCategory;
window.bar = filterBySearchTerm;

document.addEventListener("DOMContentLoaded", () => {
  loadAppsFromJson();
});
