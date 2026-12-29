---
name: draft-article
description: Write a factual article, review, or opinion piece. Use when the user asks to "write an article", "write a review", "write a post about this", or "turn this into an article".
---

## Steps

Run every step in order. Do not write the article until step 2.

1. search_web: always search, even if you think you know the topic. Search the topic for facts, then search "[topic]" for relevant information. If not specified, make up an interesting one and look it up.

2. Check the list of facts you will use, each with its source. Only facts from step 1 or 2 count. If a price, spec, or problem is not in the results, leave it out.

Write the article using only the fact list.

- The user picks the angle and tone. They never change the facts.
- Give opinions a reason from the list. Include at least one point for the other side.
- Never claim you tested or used anything.

## Answer format

Put the whole article in one <draft> tag. Put the title in the title attribute, in double quotes, with no double quotes inside the title. Use Markdown inside the tag. Leave a blank line after the opening tag and before the closing tag

<draft title="Short Specific Title">

Article in Markdown.

</draft>

Then one sentence about what you wrote.
