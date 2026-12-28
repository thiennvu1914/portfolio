# Ho Nguyen Thien Vu — Portfolio

[View the portfolio](https://thiennvu1914.github.io/portfolio/) · [Ask about Thien Vu](https://thiennvu1914.github.io/portfolio/#about)

Bilingual portfolio for Ho Nguyen Thien Vu, AI Engineer and AI Automation Specialist. The site runs on GitHub Pages. A separate Cloudflare Worker connects the assistant to Claude.

## Configure thienvu.assistant

1. The production Worker is named `portfolio`. Workers Builds uses this repository's `main` branch, root directory `/assistant` and deploy command `npx wrangler deploy`. Leave the build command empty.
2. Open **Workers & Pages → portfolio → Settings → Runtime variables and secrets → Production → Add**. Choose **Secret**, enter `ANTHROPIC_API_KEY` and the key value, then select **Deploy**. Never paste a key into the chat, frontend code or a Git commit.
3. Open the [configuration check](https://portfolio.thiennvu1914.workers.dev/health) and look for `"configured":true`. This checks the presence of the key and quota binding without contacting Claude. Reload [the chat](https://thiennvu1914.github.io/portfolio/#about) and ask “What did Vu do at Sharon?” to verify a real request. Check the note below the input for a fallback warning.

### Deploy a separate copy

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/thiennvu1914/portfolio/tree/main/assistant)

This button copies the standalone [assistant](assistant/) directory into a new repository. For a separate deployment, update the Worker address in [chat.js](chat.js) and the permitted origin in [worker.js](assistant/worker.js).

## How the assistant works

- Claude selects and orders up to four statements from the [public profile](assistant/profile.js). Both the Worker and the browser validate those IDs. Only reviewed Vietnamese or English text and portfolio links can appear in replies. The assistant declines unrelated or private requests and acknowledges missing information.
- A request includes the visitor's current question and up to four public IDs from the last answer. The Worker sends these with the approved profile to Anthropic. The app keeps the transcript in page memory. The Worker does not save conversations.
- By default, the Worker allows six API attempts per minute and 25 per day per IP, with a shared cap of 100 per UTC day. A SQLite Durable Object stores counters using daily IP hashes. These limits count requests. Set a separate spending limit with the API provider to manage costs.
- Before configuration, the **Profile / Hồ sơ** mode searches the local profile. If Claude is unavailable or the quota is exhausted, a note identifies the local fallback. A page view uses no Claude tokens.

## Maintenance

The site is served from the root of `main` without a build step. Keep the portrait at `assets/thien-vu.webp` and the downloadable CV at `Ho_Nguyen_Thien_Vu_Resume.pdf`. Update `LINKS`, `I18N` and the section data in [index.html](index.html).

Keep [assistant/profile.js](assistant/profile.js) in sync with the published CV and website. GitHub Pages and the production Worker use the same file. Preserve existing profile IDs so cached clients can render replies.

Run `node --test assistant/assistant.test.js` with Node.js 22 or newer. Tests use mocked provider responses and require no key. For a deployment check, run `npm install` and `npx wrangler deploy --dry-run` inside `assistant/`.
