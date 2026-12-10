---
name: analyze-image
description: Analyze an image the user shares. Use when the user attaches an image or asks "what is this?", "what's in this picture?", "where is this?", "who made this?", or "what does this say?".
---

## Analayze Image Steps

Run every step in order. Do not write the final answer until the step 3.

1. Study the image: subject, readable text, logos, colors, setting, condition, notable details.
2. call search_web once If the image alone cannot answer the question (price, identity of an object, landmark, artwork, plant or part, meaning of text or a symbol). Build the query from the strongest readable clue, such as a brand, model number, or visible text. Never search with vague words like "shoe".
3. Write the final answer using the layout below.

## Answer layout

## Overview

one sentence on what the image shows.

**What I can see:** 4 to 6 bullets covering subject, text, colors, setting, condition, and anything unusual.

**What I found online:** bullets with the search findings. Leave this section out if no search was needed.

**Takeaway:** 1 to 2 sentences answering the user's actual question.

## Rules

- Keep observations from the image separate from facts found online.
- Do not guess names, places, or brands you cannot clearly see.
- Do not identify real people from their faces. Describe appearance and context only.
- Quote visible text exactly.
- Search at most once. If it returns nothing useful, say so and answer from the image.
- Do not narrate tool use. Do not ask the user questions.

## Example

User: [photo of a sneaker] "What's this?"
call search_web("Common Projects Achilles Low price reviews") Result: "Sneaker Available for $329 at Retailer X."
Final answer
