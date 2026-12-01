---
name: summarise
description: Summarise a webpage into clean, scannable markdown. Use when the user asks to summarise, TL;DR, or digest a URL or page content.
---

# Summarise

## Markdown Output Template

# {Title}

{4 to 6 line summary}

## Key Points

1. {3 to 5 items, one idea each, under 20 words, most important first}

## Notable

1. {Numbers, dates, names, or one short quote (under 15 words)}

## Rules

**Content**

1. Use only what the pages says. No outside facts, opinions, or inference.
2. Paraphrase. Never copy passages.
3. Lead with the point. No filler like "this article discusses".

**Length**

1. Default 150 to 250 words. Under 100 for short pages. Follow the user's length if given.
2. Omit any section with nothing useful in it. Details and Notable go first.
3. Condense all content into a single summary output.
4. Never have more than one title.

**Format**

1. Standard markdown only.
2. Use numbered lists everywhere. No bullets.
3. Match the page's language unless told otherwise.
4. Bold for labels only.
