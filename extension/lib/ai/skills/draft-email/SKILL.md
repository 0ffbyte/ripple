---
name: draft-email
description: Write an email or a reply for the user. Use for "draft an email", "reply to this", "write back", "email them about this", "follow up on this".
---

## Answer format

Put the whole email in one <draft> tag. Write nothing before or after the tag. Put the subject in the title attribute, in double quotes, with no double quotes inside the title. Use plain text inside the tag, with no Markdown, no code block, and no Subject line. Leave a blank line after the opening tag and before the closing tag.

<draft title="<short and specific. For a reply, use Re: followed by the original subject>">

Hi <recipient's first name>,

<1 to 3 short sentences: answer or ask, then the next step>

<sign-off>,
<user's name>

</draft>
