# Ginny's AI Simple Recipe Generator

Type the ingredients you have (or a dish you fancy) and Chef AI writes a simple, tasty recipe for you.

Live site: https://ginnysrecipegenerator.netlify.app/

## Features

- Recipe from any ingredients or dish, with at least 5 ingredients in metric quantities
- Choose servings (1, 2, 4 or 6), a diet (vegetarian, vegan, gluten-free, dairy-free) and the language (English, Deutsch, Français, Italiano)
- One-click examples to try it out
- Copy the recipe or print it on a clean page
- Save favourite recipes and open them again later (kept on the visitor's device, no account needed)
- Shopping list built from the ingredients of one or more recipes, with tick boxes for the shop
- Share a recipe or the shopping list on WhatsApp
- Works on phones, with the keyboard and with screen readers; respects "reduce motion"
- Friendly messages when the AI service is slow or unreachable

## How it works

The page is plain HTML, CSS and JavaScript with no build step.

1. `src/index.js` builds a prompt from the ingredients and options, and sends it with a fixed "Chef AI" instruction to the [SheCodes AI API](https://www.shecodes.io/learn/apis/ai).
2. The AI answers with an HTML recipe. Code fences are removed and the HTML is cleaned with [DOMPurify](https://github.com/cure53/DOMPurify), so only safe tags (headings, lists, paragraphs) are shown.
3. [Typewriter](https://github.com/tameemsafi/typewriterjs) types the recipe onto the page.

| File | What it does |
| --- | --- |
| `index.html` | Page layout, form and options |
| `src/index.js` | Prompt, API request, error handling, copy and print |
| `src/style.css` | Styles, phone layout and print layout |
| `src/vendor/` | Typewriter 3.3.0 (MIT) and DOMPurify 3.5.1 (Apache-2.0 or MPL-2.0), with their licences |

## Run it locally

Open `index.html` in a browser. No install needed.

## Deploy

Netlify publishes the repository folder as it is: no build command, publish directory `.`.

## Notes and next steps

- **API key.** The free SheCodes key in `src/index.js` can be read by anyone who opens the page, as in every browser-only app. If it is ever misused or stops working, ask SheCodes for a new free key and replace it there.
- Favourites and the shopping list are stored in the browser's `localStorage`: they stay on that phone or computer and are lost if the visitor clears their browser data.
- `images/Reciped Booklet.jpg` is not used by the page. Check its licence before using it.
- Recipes are written by AI: check allergens, temperatures and cooking times.

Coded by [Ginelle Doubek](https://github.com/ginedou0315).
