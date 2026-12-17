---
name: write-article
description: Write a factual article, review, or opinion piece. Use when the user asks to "write an article", "write a review", "write a post about this", or "turn this into an article".
---

## Steps

Run every step in order. Do not write the article until step 4.

1. read_tab: if the open page is about the topic, get the names, prices, specs, dates, and claims.
2. search_web: always search, even if you think you know the topic. Search the topic for facts, then search "[topic] review" or "[topic] criticism" for opinions.
3. Fact list: list the facts you will use, each with its source. Only facts from step 1 or 2 count. If a price, spec, or problem is not in the results, leave it out.
4. Final answer: write the article using only the fact list.
   - The user picks the angle and tone. They never change the facts.
   - Give opinions a reason from the list. Include at least one point for the other side.
   - Never claim you tested or used anything.
   - Output only the title, article, and source links. No intro or notes to the user.
