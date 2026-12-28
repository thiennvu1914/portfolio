# Ho Nguyen Thien Vu — Portfolio

[View the portfolio](https://thiennvu1914.github.io/portfolio/) · [Ask about Thien Vu](https://thiennvu1914.github.io/portfolio/#about)

Bilingual portfolio for Ho Nguyen Thien Vu, AI Engineer and AI Automation Specialist. The site runs on GitHub Pages. A separate Cloudflare Worker connects the assistant to Claude.

## Deploy thienvu.assistant

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/thiennvu1914/portfolio/tree/main/assistant)

1. Select the Cloudflare account with the `thiennvu1914.workers.dev` subdomain. Keep the Worker name `thienvu-assistant`. The button copies the self-contained [assistant](assistant/) directory to a new repository and sets up Workers Builds.
2. Enter the Anthropic API key in **ANTHROPIC_API_KEY** on Cloudflare and deploy. If the setup page skips this field, open **Workers & Pages → thienvu-assistant → Settings → Variables and Secrets → Add**. Choose **Secret**, enter the name and value for production, then select **Deploy**. Never paste a key into the chat, frontend code or a Git commit.
3. Open the [configuration check](https://thienvu-assistant.thiennvu1914.workers.dev/health) and look for `"configured":true`. This checks the presence of the key and quota binding without contacting Claude. Reload [the chat](https://thiennvu1914.github.io/portfolio/#about) and ask “What did Vu do at Sharon?” to verify a real request. Check the note below the input for a fallback warning.

The page expects `https://thienvu-assistant.thiennvu1914.workers.dev` in [chat.js](chat.js). To host your own copy, update this address and the permitted origin in [worker.js](assistant/worker.js). Other Workers need no changes.

## How the assistant works

- Claude selects and orders up to four statements from the [public profile](assistant/profile.js). Both the Worker and the browser validate those IDs. Only reviewed Vietnamese or English text and portfolio links can appear in replies. The assistant declines unrelated or private requests and acknowledges missing information.
- A request includes the visitor's current question and up to four public IDs from the last answer. The Worker sends these with the approved profile to Anthropic. The app keeps the transcript in page memory. The Worker does not save conversations.
- By default, the Worker allows six API attempts per minute and 25 per day per IP, with a shared cap of 100 per UTC day. A SQLite Durable Object stores counters using daily IP hashes. These limits count requests. Set a separate spending limit with the API provider to manage costs.
- Before configuration, the **Profile / Hồ sơ** mode searches the local profile. If Claude is unavailable or the quota is exhausted, a note identifies the local fallback. A page view uses no Claude tokens.

## Maintenance

The site is served from the root of `main` without a build step. Keep the portrait at `assets/thien-vu.webp` and the downloadable CV at `Ho_Nguyen_Thien_Vu_Resume.pdf`. Update `LINKS`, `I18N` and the section data in [index.html](index.html).

Keep [assistant/profile.js](assistant/profile.js) in sync with the published CV and website. After deploying with the button, copy Worker changes into the linked Worker repository as well. Preserve existing profile IDs so cached clients can render replies.

Run `node --test assistant/assistant.test.js` with Node.js 22 or newer. Tests use mocked provider responses and require no key. For a deployment check, run `npm install` and `npx wrangler deploy --dry-run` inside `assistant/`.
