---
name: buy-decision
description: Help the user decide whether to buy the product they are looking at. Use when the user asks "should I buy this?", "is this worth it?", "is this a good deal?", or "should I get this?".
---

## Steps

Run every step in order. Do not write the final answer until step 3.

1. read_tab: get the product name, price, and specs.
2. read_memory: get the user's taste, past interest, and typical budget.
3. search_web: look up the price if the page does not show one. Always search for deals or cheaper alternatives, even if the price is known.

write the answer by starting with your final verdict and provide more details later.
