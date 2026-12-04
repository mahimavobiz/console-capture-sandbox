---
name: vobiz-docs-standards
description: Use when writing or editing Vobiz docs pages in the docs-maple repo: page templates, diagrams, console clips, logos, images, colours and the standards checks.
---

# Vobiz docs standards

Every Vobiz docs page should look and behave the same. The standards are written down in the
"Visual & Content Standards" tab of the docs audit Google Doc, and they are enforced by scripts in the
docs repo (`vobiz-ai/mintlify-docs`, local folder `~/docs-maple`, working branch `docs/navigation-luma`).
This skill says which tool to use for each job. Run every command from the repo root.

If the repo or a script named here is not present, say so and stop. Do not recreate the tools by hand.

## Safety rules (always)

- Never push to `main` or merge into it. Work on the branch; previews come from a draft PR.
- No page URL changes. Labels can change, paths cannot.
- Soon placeholder pages must never reach `main` while empty.
- Console captures use the test account with fake data only. Never buy, pay, confirm or release anything.
- Never commit `.env` files or real Auth IDs, tokens or customer data. Use `MA_XXXXXXXX`, `YOUR_AUTH_ID`, `YOUR_AUTH_TOKEN`.
- Don't invent APIs, fields or behaviour. Check facts against the Vobiz docs (the Vobiz Documentation MCP) or the OpenAPI specs in `openapi/`.
- The user runs git commands themselves. After a change, give one line: `git add -A && git commit -m "..." && git push`.

## Which tool for which job

| Job | Tool |
|---|---|
| New page | `python3 tools/templates/new_page.py <type> <path> "<Title>" "<description>"` |
| Any diagram | JSON spec in `tools/diagrams/specs/`, then `python3 tools/diagrams/make_diagram.py <spec>` |
| Console walkthrough clip or still | `tools/console-capture` (flows in `flows/`, `still` and `crop` on a step for a still image) |
| Partner logo | SVG into `tools/logos/source/<partner>.svg`, then `python3 tools/logos/make_logos.py` |
| Shrink an image | `node tools/images/compress.mjs [--rewrite] <image>` (one-time: `cd tools/images && npm install`) |
| Shared values | `/snippets/vobiz.jsx` (BASE_URL, CONSOLE_URL, SIP_DOMAIN, Prerequisites, IpTable, IpList), `/snippets/auth-headers.mdx` |
| Colours | `tools/palette.json`, then `python3 tools/palette.py` writes `vz-palette.css` |

## Pages

Start every page from a template, never from scratch:

| Type | Use for | Sections in order |
|---|---|---|
| concept | What something is | definition, diagram, How it works, Key terms, Related pages |
| quickstart | One working result in under 10 minutes | What you will build, Before you start, Steps, Test it, Next steps |
| howto | One task in an existing app | When to use this, Before you start, Steps, Code, Errors you may see |
| console | One console screen | Where to find it, How to use it, Fields, Do the same with the API |
| integration | Connecting a partner | What you get, Before you start, How it connects, Set it up, Make a test call, Troubleshooting |
| troubleshooting | Symptoms to fixes | Symptoms and fixes, Where to look, Still stuck? |

`new_page.py` writes the file but does not touch `docs.json`. Add the page to the sidebar as a separate,
deliberate edit. Replace every placeholder (PAGE TITLE, FIRST ACTION, ONE SENTENCE, `...`) and delete the
guide comments.

## Writing rules the checks enforce

- **Metadata:** every page has a `title` (60 characters or fewer) and a `description` (50-160 characters), unique across pages. Endpoint pages with `openapi:` take both from the spec.
- **Tables:** parameter tables `Field | Type | Required | Description` (responses: `Field | Type | Description`); endpoint lists `Method | Path | Description`; status tables `Status | Meaning` (optionally `| How to handle`); environment variables `Variable | Required | Default | Description`.
- **Callouts:** Note = extra context, Tip = a shortcut, Warning = anything that costs money or breaks calls, Info = limits and plan rules, Check = the result you should see. At most 2 per section.
- **Code:** every block has a language and a title. Language tabs in `<CodeGroup>` go cURL, Python, Node.js (spelled "Node.js"), then others. Placeholders look like `YOUR_AUTH_ID`. The base URL is `https://api.vobiz.ai/api/v1`.
- **Procedures:** use `<Steps>`, one action per step, console paths in bold (**Numbers > Buy Number**).
- **Cards:** navigation only, each with `href` and `icon`, 2 or 3 per row.
- **Sidebar:** headings in Title Case; API endpoint page labels in sentence case.
- **Media:** no GIFs (use a console clip). Raster images WebP, at most 1600 px wide and 200 KB. SVG under 100 KB. Under 2 MB of media per page. Every image has alt text.

## Diagrams

Never draw SVG by hand and never use Mermaid for new diagrams. Write a JSON spec and run the kit.

- Pick the type by the question the reader has: **flow** "what connects to what", **sequence** "in what order", **lifecycle** "what can this end up as", **hierarchy** "what belongs to what". The samples in `tools/diagrams/specs/` show each one; `tools/diagrams/README.md` has every field.
- Colours by role, set with `side` on boxes: `vobiz` orange (default), `yours` blue (the developer's app, PBX or agent), `outside` grey (callers, phone network, third parties). `status: ok` green and `status: failed` red, dashed, only for call results. At most 3 colours per diagram.
- At most 5 boxes in a row, labels of 2-4 words, the same words as the console and API. Detail goes in the spec's `steps`, which become the numbered list under the picture.
- Paste `tools/diagrams/out/<name>.mdx` into the page (light/dark image pair plus steps). `out/` is not committed.

## Console clips and stills

Anything that shows where to click is a short silent looping clip, not a GIF or a series of screenshots.
Use a still only for a screen a field table explains, or where video can't play (READMEs, PDFs).
Show a clip with `import { ConsoleClip } from "/snippets/console-clip.jsx";` and
`<ConsoleClip flow="<flow-id>" caption="..." />`. Flows block risky words; never mark a step that buys or
confirms anything as `allowRisky`.

## Colours in interactive tools and CSS

Use `var(--vz-vobiz)`, `var(--vz-yours)`, `var(--vz-outside)`, `var(--vz-ok)`, `var(--vz-failed)` and the
surface variables (`--vz-panel`, `--vz-border`, `--vz-node`, `--vz-node-line`, `--vz-text`, `--vz-muted`).
Never type hex, rgb() or Tailwind colour classes. A partner brand colour that truly isn't in the palette
can stay if its line has the comment `vz-ok-to-hardcode`.

## Before every commit

Run these and fix every error. Fix warnings on any page you touched.

```bash
python3 tools/templates/check_pages.py --changed
python3 tools/templates/check_nav.py
python3 tools/images/check_images.py --changed
python3 tools/check_colors.py --changed
```

If you changed a diagram spec or `tools/palette.json`, rerun `make_diagram.py` or `palette.py` and commit
the output. The same checks run on every pull request; a PR into `main` also fails while any Soon page is
in the sidebar (`check_nav.py --for-main`).

## Out of scope for now

- `changelog.mdx` is the API/product changelog. Its format will be decided later, so don't restructure it.
- GitHub README template and long narrated tutorial videos have no standard yet. Say so if asked.
- Clean-up of existing pages (old tables, callouts, GIFs, Mermaid diagrams) belongs to the content phase. Don't mass-edit pages unless the user asks.
