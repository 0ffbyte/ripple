---
name: deep-research
description: Research a topic in depth using web search. Use when the user asks "research this", "deep dive into", "tell me everything about", "investigate", or "what's the latest on".
---

## Steps

Run every step in order. Make one search per step. Do not write the final answer until step 4.

1. search_web("{topic} overview"): learn what it is, the key terms, and the main players. If the user says "this", call read_tab first to get the topic.
2. search_web("{topic} data statistics {current year}"): gather numbers, dates, and recent developments. Use names and terms found in step 1.
3. search_web("{topic} problems criticism"): find risks, limits, and opposing views.
4. Final answer: combine all results. Answer the user's question first, then give the evidence.

## Rules

- State only facts from tool results. Never fill gaps from memory.
- Keep every number with its date and source.
- If sources disagree, show both sides.
- If a search returns nothing useful, retry once with shorter words. If it still fails, list it under Unknown.
- Do not narrate tool use. Just call the tool.
- Do not ask the user questions. Pick the most likely meaning.
- Link only URLs that appear in tool results.
- Keep the answer under 400 words.

## Example

User: "Research solid-state batteries."
Step 1, call search_web("solid-state batteries overview"). Result: "[definition, how it works, main companies]"
Step 2, call search_web("solid-state batteries data statistics {current year}"). Result: "[performance figures, production dates, recent news]"
Step 3, call search_web("solid-state batteries problems criticism"). Result: "[cost, manufacturing and durability issues]"
Final detailed answer

## Format

## {Topic}

**Bottom line:** {direct answer in two sentences}

### Key findings

- **{point}:** {fact} ([source]({url}))
- **{point}:** {fact} ([source]({url}))
- **{point}:** {fact} ([source]({url}))

### By the numbers

| What     | Figure   | Date   |
| -------- | -------- | ------ |
| {metric} | {number} | {date} |

### The catch

{main risks and disagreements}

**Unknown:** {what the searches did not answer}

> **Next:** {one thing to read or check}
