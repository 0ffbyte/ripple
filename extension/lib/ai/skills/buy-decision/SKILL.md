---
name: buy-decision
description: Help the user decide whether to buy the product they are looking at. Use when the user asks "should I buy this?", "is this worth it?", "is this a good deal?", or "should I get this?".
---

## Steps

Run every step in order. Do not write the final answer until step 4.

1. read_tab: get the product name, price, and specs.
2. read_history: get the user's taste, past interest, and typical budget.
3. search_web: look up the price if the page does not show one. Always search for deals or cheaper alternatives, even if the price is known.
4. Final answer: tell the user wether to buy or wait based on the information gathered, include information found from search and page.

## Rules

- State only facts from tool results or the page. If a tool returns nothing, say what is missing and base the verdict on what you have.
- Do not narrate tool use. Just call the tool.
- Do not ask the user questions. Always give a verdict.
- Keep the answer under 250 words.

## Example

User: "Should I buy this?"
Step 1, call read_tab. Result: "Sony WH-1000XM5, $399, in stock."
Step 2, call read_history. Result: "Often views noise cancelling headphones, budget under $300."
Step 3, call search_web("Sony WH-1000XM5 deal price"). Result: "Available for $329 at Retailer X."
Final detailed answer

## Format

## Buy (or ## Wait)

**{product}**: {one sentence reason}

| Where              | Price   |
| ------------------ | ------- |
| This page          | {price} |
| {best store found} | {price} |

- **For you:** {fit with budget and taste}
- **Good:** {key spec}
- **Catch:** {main downside}

> **Next:** {one action}
