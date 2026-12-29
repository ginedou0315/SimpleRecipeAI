// Ginny's AI Simple Recipe Generator
// Sends the user's ingredients to the SheCodes AI API and shows the recipe it writes.

// The SheCodes key is visible to anyone who opens the page, as it is in every
// browser-only app. See README.md for how to move it to a Netlify Function.
const API_URL = "https://api.shecodes.io/ai/v1/generate";
const API_KEY = "e430a0b40t5635ffab9bc012406aa3ao";
const REQUEST_TIMEOUT_MS = 30000;

const form = document.querySelector("#recipe_generator");
const input = document.querySelector("#user_instruction");
const submitButton = document.querySelector("#submit_button");
const servingsSelect = document.querySelector("#servings");
const dietSelect = document.querySelector("#diet");
const languageSelect = document.querySelector("#language");
const recipeElement = document.querySelector("#recipe");
const actionsElement = document.querySelector("#recipe_actions");
const copyButton = document.querySelector("#copy_button");
const printButton = document.querySelector("#print_button");
const saveButton = document.querySelector("#save_button");
const shoppingButton = document.querySelector("#shopping_button");
const whatsappButton = document.querySelector("#whatsapp_button");
const statusElement = document.querySelector("#action_status");
const shoppingSection = document.querySelector("#shopping");
const shoppingItems = document.querySelector("#shopping_items");
const shoppingWhatsapp = document.querySelector("#shopping_whatsapp");
const favouritesSection = document.querySelector("#favourites");
const favouriteList = document.querySelector("#favourite_list");

const APP_URL = "https://ginnysrecipegenerator.netlify.app/";
const FAVOURITES_KEY = "recipe.favourites";
const SHOPPING_KEY = "recipe.shoppingList";
const MAX_FAVOURITES = 50;

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let typewriter = null;
let currentRequest = null;

const CONTEXT = [
  "You are Chef AI, a friendly professional chef with deep knowledge of cooking and baking.",
  "You write simple, tasty home recipes using ingredients most kitchens have.",
  "Reply with an HTML fragment only: no <html>, <head> or <body> tags, no Markdown and no code fences.",
  "Use this structure: <h2> with the recipe name; <p> with one sentence describing the dish;",
  "<p> with servings, preparation time and cooking time; <h3>Ingredients</h3> and a <ul> with at least 5 ingredients and metric quantities;",
  "<h3>Steps</h3> and an <ol>; optionally <h3>Tip</h3> and a <p>.",
  "If the request is not about food or cooking, reply only with a short <p> asking for ingredients or a dish.",
  'End with <p class="signature">Chef AI 👩‍🍳</p>.',
].join(" ");

function buildPrompt({ ingredients, servings, diet, language }) {
  const parts = [
    `Create a simple but tasty recipe based on: ${ingredients}.`,
    "Make these the main ingredients.",
    `It should serve ${servings}.`,
  ];
  if (diet) parts.push(`The recipe must be ${diet}.`);
  parts.push(`Write the whole recipe in ${language}.`);
  return parts.join(" ");
}

// The AI sometimes wraps its answer in ```html fences; remove them, then keep only safe HTML.
function cleanRecipeHtml(answer) {
  const unfenced = String(answer || "")
    .replace(/^\s*```(?:html)?\s*/i, "")
    .replace(/\s*```\s*$/, "");
  return DOMPurify.sanitize(unfenced, {
    FORBID_TAGS: ["style", "form", "input", "button", "iframe", "img", "video", "audio"],
    FORBID_ATTR: ["style"],
  });
}

function setBusy(busy) {
  submitButton.disabled = busy;
  submitButton.textContent = busy ? "Cooking…" : "Generate recipe";
  recipeElement.setAttribute("aria-busy", String(busy));
  // Lights the stove, rattles the lid and drops ingredients into the pot
  document.body.classList.toggle("cooking", busy);
}

function stopTyping() {
  if (typewriter) {
    typewriter.stop();
    typewriter = null;
  }
}

function showMessage(text, className) {
  stopTyping();
  recipeElement.classList.remove("hidden");
  const message = document.createElement("div");
  message.className = className;
  message.textContent = text;
  recipeElement.replaceChildren(message);
}

function showRecipe(html) {
  stopTyping();
  recipeElement.replaceChildren();
  const done = () => {
    showActions();
    setBusy(false);
  };
  if (reduceMotion) {
    recipeElement.innerHTML = html;
    done();
    return;
  }
  typewriter = new Typewriter(recipeElement, { delay: 8, cursor: "" });
  typewriter.typeString(html).callFunction(done).start();
}

// The service now and then answers "OK" with an empty recipe, and the same
// request usually works a moment later, so one empty answer is retried.
async function requestRecipe(options) {
  const answer = await requestOnce(options);
  return answer || requestOnce(options, true);
}

async function requestOnce(options, isRetry = false) {
  const params = new URLSearchParams({
    prompt: buildPrompt(options),
    context: CONTEXT,
    key: API_KEY,
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${API_URL}?${params}`, { signal: controller.signal });
    if (!response.ok) throw new Error(`The recipe service answered with status ${response.status}.`);
    const data = await response.json();
    if (!data.answer && isRetry) throw new Error("The recipe service sent an empty answer.");
    return data.answer || "";
  } finally {
    clearTimeout(timer);
  }
}

async function generateRecipe(event) {
  event.preventDefault();
  const ingredients = input.value.trim();
  if (!ingredients) {
    input.focus();
    return;
  }
  const options = {
    ingredients,
    servings: servingsSelect.value,
    diet: dietSelect.value,
    language: languageSelect.value,
  };

  const request = {};
  currentRequest = request;
  setBusy(true);
  actionsElement.classList.add("hidden");
  showMessage(`🪄 Concocting the best recipe for ${ingredients}…`, "generating");

  try {
    const answer = await requestRecipe(options);
    if (currentRequest !== request) return;
    showRecipe(cleanRecipeHtml(answer));
  } catch (error) {
    if (currentRequest !== request) return;
    const reason =
      error.name === "AbortError"
        ? "The recipe service took too long to answer."
        : error instanceof TypeError
          ? "The recipe service could not be reached; check your internet connection."
          : error.message;
    showMessage(`Sorry, no recipe this time. ${reason} Please try again.`, "error");
    setBusy(false);
  }
}

// ---------- Reading the recipe on the page ----------

function recipeTitle() {
  const heading = recipeElement.querySelector("h2");
  return heading ? heading.textContent.trim() : "";
}

// The ingredients are the list after the "Ingredients" heading (in any language),
// which is the first bullet list in the recipe.
function recipeIngredients() {
  const list = recipeElement.querySelector("ul");
  return list ? [...list.querySelectorAll("li")].map((li) => li.textContent.trim()).filter(Boolean) : [];
}

// Plain text with WhatsApp formatting (*bold*), for sharing
function recipeAsText() {
  const lines = [];
  for (const element of recipeElement.children) {
    const text = element.textContent.trim();
    if (!text) continue;
    if (element.tagName === "H2") lines.push(`*${text}*`);
    else if (element.tagName === "H3") lines.push("", `*${text}*`);
    else if (element.tagName === "UL") element.querySelectorAll("li").forEach((li) => lines.push(`• ${li.textContent.trim()}`));
    else if (element.tagName === "OL")
      element.querySelectorAll("li").forEach((li, index) => lines.push(`${index + 1}. ${li.textContent.trim()}`));
    else lines.push(text);
  }
  return lines.join("\n");
}

function whatsappLink(text) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

function announce(text) {
  statusElement.textContent = text;
  clearTimeout(announce.timer);
  announce.timer = setTimeout(() => (statusElement.textContent = ""), 3000);
}

// Save, shopping list and sharing only make sense for a real recipe,
// not for the short "please ask about food" answer.
function showActions() {
  const isRecipe = Boolean(recipeTitle()) && recipeIngredients().length > 0;
  saveButton.hidden = !isRecipe;
  shoppingButton.hidden = !isRecipe;
  whatsappButton.hidden = !isRecipe;
  if (isRecipe) {
    whatsappButton.href = whatsappLink(`${recipeAsText()}\n\nMade with Ginny's AI Recipe Generator: ${APP_URL}`);
    updateSaveButton();
  }
  actionsElement.classList.remove("hidden");
}

// ---------- Storage on this device ----------

// localStorage can be missing or full (e.g. private browsing), so never let it break the app
function load(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function store(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    announce("Sorry, this browser doesn't let the page save anything.");
    return false;
  }
}

// ---------- Favourites ----------

function findFavourite(title) {
  return load(FAVOURITES_KEY).find((favourite) => favourite.title === title);
}

function updateSaveButton() {
  const saved = Boolean(findFavourite(recipeTitle()));
  saveButton.textContent = saved ? "♥ Saved" : "♡ Save";
  saveButton.setAttribute("aria-pressed", String(saved));
}

function toggleFavourite() {
  const title = recipeTitle();
  let favourites = load(FAVOURITES_KEY);
  if (findFavourite(title)) {
    favourites = favourites.filter((favourite) => favourite.title !== title);
    announce(`Removed "${title}" from your favourites.`);
  } else {
    favourites.unshift({ title, html: recipeElement.innerHTML, savedAt: new Date().toISOString() });
    favourites = favourites.slice(0, MAX_FAVOURITES);
    announce(`Saved "${title}" to your favourites.`);
  }
  if (store(FAVOURITES_KEY, favourites)) {
    updateSaveButton();
    renderFavourites();
  }
}

function openFavourite(title) {
  const favourite = findFavourite(title);
  if (!favourite) return;
  currentRequest = null;
  stopTyping();
  setBusy(false);
  recipeElement.classList.remove("hidden");
  // Saved HTML is cleaned again, in case it was changed on the device
  recipeElement.innerHTML = cleanRecipeHtml(favourite.html);
  showActions();
  recipeElement.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
}

function removeFavourite(title) {
  store(FAVOURITES_KEY, load(FAVOURITES_KEY).filter((favourite) => favourite.title !== title));
  renderFavourites();
  if (recipeTitle() === title) updateSaveButton();
}

function renderFavourites() {
  const favourites = load(FAVOURITES_KEY);
  favouritesSection.classList.toggle("hidden", favourites.length === 0);
  favouriteList.replaceChildren(
    ...favourites.map(({ title }) => {
      const item = document.createElement("li");
      const open = document.createElement("button");
      open.type = "button";
      open.className = "favourite_open";
      open.textContent = title;
      open.addEventListener("click", () => openFavourite(title));
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "favourite_remove";
      remove.textContent = "✕";
      remove.setAttribute("aria-label", `Remove ${title} from favourites`);
      remove.addEventListener("click", () => removeFavourite(title));
      item.append(open, remove);
      return item;
    }),
  );
}

// ---------- Shopping list ----------

function addToShoppingList() {
  const list = load(SHOPPING_KEY);
  const known = new Set(list.map((item) => item.text.toLowerCase()));
  const fresh = recipeIngredients().filter((text) => !known.has(text.toLowerCase()));
  if (store(SHOPPING_KEY, [...list, ...fresh.map((text) => ({ text, done: false }))])) {
    renderShoppingList();
    announce(fresh.length ? `Added ${fresh.length} ingredients to your shopping list.` : "These ingredients are already on your list.");
  }
}

function updateShoppingList(change) {
  store(SHOPPING_KEY, change(load(SHOPPING_KEY)));
  renderShoppingList();
}

function renderShoppingList() {
  const list = load(SHOPPING_KEY);
  shoppingSection.classList.toggle("hidden", list.length === 0);
  shoppingItems.replaceChildren(
    ...list.map((item, index) => {
      const row = document.createElement("li");
      const label = document.createElement("label");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = item.done;
      box.addEventListener("change", () =>
        updateShoppingList((items) => items.map((entry, i) => (i === index ? { ...entry, done: box.checked } : entry))),
      );
      const text = document.createElement("span");
      text.textContent = item.text;
      label.append(box, text);
      row.append(label);
      return row;
    }),
  );
  const toBuy = list.filter((item) => !item.done).map((item) => `☐ ${item.text}`);
  shoppingWhatsapp.href = whatsappLink(`*Shopping list*\n${toBuy.join("\n")}`);
}

async function copyRecipe() {
  try {
    await navigator.clipboard.writeText(recipeElement.innerText.trim());
    copyButton.textContent = "Copied!";
  } catch {
    copyButton.textContent = "Copy not available";
  }
  setTimeout(() => (copyButton.textContent = "Copy recipe"), 2000);
}

form.addEventListener("submit", generateRecipe);
saveButton.addEventListener("click", toggleFavourite);
shoppingButton.addEventListener("click", addToShoppingList);
document.querySelector("#shopping_remove_ticked").addEventListener("click", () =>
  updateShoppingList((items) => items.filter((item) => !item.done)),
);
document.querySelector("#shopping_clear").addEventListener("click", () => {
  if (confirm("Clear the whole shopping list?")) updateShoppingList(() => []);
});
copyButton.addEventListener("click", copyRecipe);
printButton.addEventListener("click", () => window.print());
for (const example of document.querySelectorAll(".example")) {
  example.addEventListener("click", () => {
    input.value = example.dataset.example;
    form.requestSubmit();
  });
}

renderFavourites();
renderShoppingList();
