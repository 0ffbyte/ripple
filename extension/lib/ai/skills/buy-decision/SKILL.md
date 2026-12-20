---
name: buy-decision
description: Decide if the user should buy the product on their current page. Use for "should I buy this?", "is this worth it?", "is this a good deal?", "should I get this?".
---

## Steps

Do all 3 steps, in order. Write the answer only after step 3.

1. read_tab. Get product name, price, key specs. If there is no product on the page, say so and stop.
2. read_memory. Get the user's tastes, budget, and past interests.
3. search_web. Query: "<product name> price deals alternatives". Find the lowest price and one cheaper or better alternative.

## Answer format

Open with a clear verdict (buy, wait, or skip), then briefly explain why, tying it to the price and the user's tastes, and mention a better or cheaper option if you found one. Format it however reads best, but stay short.

## Rules

- Use only facts from the tools. Never guess a price.
- If a tool fails or returns nothing, say what is missing and still give a verdict.
- Max 60 words.
