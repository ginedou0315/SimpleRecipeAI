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
    actionsElement.classList.remove("hidden");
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
copyButton.addEventListener("click", copyRecipe);
printButton.addEventListener("click", () => window.print());
for (const example of document.querySelectorAll(".example")) {
  example.addEventListener("click", () => {
    input.value = example.dataset.example;
    form.requestSubmit();
  });
}
