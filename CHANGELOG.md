# Changelog

## v0.4.70 (2026-12-13)

- **Token swap with gzip requests:** The MITM now decodes compressed request bodies (gzip, br, deflate) when they arrive. The Antigravity `agy` CLI sends gzip bodies. Before this fix, RTK compression failed with `RTK error: SyntaxError ... is not valid JSON`, the model showed as `unknown`, and the pool account's `project` was not rewritten. The decoded body is forwarded with matching `content-length` and no `content-encoding`.
- **Antigravity account tiers:** The quota refresh now reads the paid tier ahead of the free base tier, and matches tiers by ID as well as by name. It keeps the subscription info when the quota API returns 401/403, and flags accounts that Google requires to be verified.

## v0.4.69 (2026-12-10)

### Upstream merge
- **9router v0.5.131**: Merged upstream v0.5.120 through v0.5.131 (97 commits from upstream master).
- **Antigravity**: Gemini 4 Hydrogen and Neon tiers, a bare `gemini-4-argon` alias, and Claude Sonnet/Opus 5.5 `max` tiers across the registry, quota tracker, MITM aliases, and CLI menu. Client fingerprint bumped to Hub 2.33.0. Requests now mirror the native IDE identity, retry once when a system prompt is rejected, and bound repeated 429 re-sends. Gemini 4 long decode, persisted Gemini tool signatures, and inline text attachments are now supported. Kept the fork's `*-tiered` Gemini 3.8 Flash upstream ids and the daily `fetchAvailableModels` fallback.
- **Claude**: Requests to first-party Anthropic use the Claude Code TLS fingerprint, signed thinking is kept across turns, and prices sync from models.dev.
- **Kiro**: Falls back to `/v1/responses` CreateResponse on `USER_REQUEST_RATE_EXCEEDED`, identifies as Kiro IDE 1.4.154, and sends `TokenType` for API-key and external-IdP catalog refresh. Merged with the fork's 400 → 429 transient-error remap.
- **Models & Providers**: Custom models honor the capabilities you declare and accept an `upstreamModelId`. Thinking levels are published on `/api/models`. Added Desearch web search, xAI speech synthesis and transcription, OpenDesign Go, DeepRelay, Qwen Cloud, GPT 6.2 Sol/Astra, GLM-5.4, Azure deployment pools, and Mistral Vibe routing.
- **RTK**: pytest and go test filters keep failures verbatim, and lossy filters no longer drop content the model needs.
- **Dashboard**: Reconnect refreshes an OAuth connection in place, the dashboard language persists in the browser, and custom models show in typed pickers.

### n9router fixes & preservation
- **Antigravity IDE version**: Kept the v0.4.68 removal of the MITM IDE-version rewrite. The version and user-agent builder now live in `open-sse/providers/shared.js`.
- **lowdb ports of SQLite-only upstream changes**: Custom-model `upstreamModelId` (re-adding a model keeps the fields you omit and returns `added: false`), models.dev catalog pricing ahead of the static tables, and the `reaAllowEnabled` default. The custom-capabilities reader now reads lowdb.
- **OAuth reconnect**: Reconnecting clears the old error, backoff, and model locks on that connection.
- **Fork contracts kept**: lowdb state DB, `node:sqlite` rate limits, Antigravity Token Swap, Antigravity 503 retry count, stream watchdog `[DONE]` sentinel, Usage Reports, Cursor BYOK, MITM `DATA_DIR` propagation, and sudo password whitespace handling.

## v0.4.68 (2026-11-28)

- **Antigravity provider access:** The Antigravity provider now only serves Antigravity clients (app, IDE, `agy` CLI through the MITM). Requests from other tools get 403: OpenAI, Claude, Responses, and Gemini-format API calls, image generation, web search, and the dashboard translator. The guard is always on, and the Profile toggle shows it as on and locked. The email-based bypass is removed.
- **Antigravity IDE version override:** Removed the setting and its MITM request rewrite.
- **Antigravity status:** Fixed AGY-IDE showing "Stopped" on macOS when 9router runs from the IDE's integrated terminal.

## v0.4.67 (2026-11-26)

- **Token swap model fallback:** When an Antigravity account answers 404 for a model it lacks (e.g. a Pro account without `gemini-4-carbon-*`), token swap now tries the next account instead of returning the 404. The account is skipped for that model for 24h, or until a successful request or a quota refresh shows the model. HTML 404s (wrong URL) still pass straight through.
- **Dashboard:** Token-swap account rows show how many models are currently skipped, with details on hover.
- **Token swap errors:** Buffered upstream error bodies are now replayed as raw bytes, so gzip-encoded errors reach the client intact.

## v0.4.66 (2026-11-26)

- **Antigravity status:** Fixed AGYv1, AGYv2, and AGY-IDE showing "Running" after the app quit. On macOS, only the app's main executable now counts as running; leftover helpers such as `chrome_crashpad_handler` are ignored.

## v0.4.65 (2026-11-14)

- **Prompt caching:** Preserved DashScope cache markers during OpenAI translation.
- **Browser login:** Prevented concurrent polls from saving a connection twice or reporting a false failure.
- **Smart routing:** Applied the timeout to credential refresh and response parsing, cancelled upstream work, and prevented late dispatch.

## v0.4.64 (2026-11-14)

- **MITM startup:** Fixed missing `dbFileSafety.js` in npm packages by preserving MITM tracing includes alongside upstream `undici` files and copying the helper to the correct `src/lib` path.
- **Regression coverage:** Added isolated package-loading checks to catch missing MITM runtime dependencies before release.

## v0.4.63 (2026-11-13)

### Upstream merge
- **9router v0.5.119**: Merged upstream through v0.5.119 (138 commits from upstream master).
- **Web-Cookie & Video Providers**: Added browser-captured web-cookie providers (`grok-web`, `muse-web`, `uc-web`, `veoaifree-web`) with persistent Login via Browser capture and shared browser pool.
- **Models & Providers**: Added Smart Router (`System One`), Claude Fable 5.2, Gemini 4 Carbon & Argon quotas, GPT-6.1 Terra, SenseNova, `synthetic.new`, Runcrate, Ollama Local TTS/embeddings, and Codex OAuth STT.

### n9router fixes & preservation
- **Fork Storage & Features**: Rejected upstream SQLite state-DB migration and `better-sqlite3`; preserved `lowdb` (`~/.n9router/db.json`), `node:sqlite` rate limiting, Antigravity Token Swap, Payload Guard, usage reports, Cursor BYOK, MITM `DATA_DIR` propagation, and sudo whitespace support.
- **Lazy Runtime & Data Dir**: Fixed `~/.n9router/runtime` path branding, local `--global=false` npm installs (`n9router-runtime`), and npm v10+ error parsing (`lazyRuntime.js`, `writableDataDir.js`).
- **Grok Web Cloudflare & Auth**: Matched dynamic local Chrome User-Agent / `Sec-Ch-Ua` hints (`grokTlsClient.js`, `grok-web.js`), added live browser session verification and Cloudflare challenge classification (`webIdentity.js`, `webLogin.js`, `web-login/route.js`).
- **Agent Skills**: Updated `skills/9router-video/SKILL.md` for sync web and async video providers and registered Video Generation in Dashboard Skills.

## v0.4.62 (2026-10-18)

### Upstream merge
- **9router v0.5.104**: Merged upstream v0.5.81 through v0.5.104 (218 commits from upstream master);
- **Per-API-Key Access Control**: Restrict an API key to selected combos and models from the Endpoint page (`KeyAccessControls` inside the fork's `ApiKeyRow`, next to rate limits, rename, and usage reset). Enforced on `/v1/*` chat, media, search, and model-list routes via `src/sse/services/keyAccess.js`, backed by a new lowdb `getApiKeyByKey()`.
- **Models & Providers**: Gemini 4 Argon (Gemini, Vertex, and `gemini-4-argon-high` on Antigravity); Claude Sonnet 5.5 / Opus 5.5 with effort variants on Antigravity; Amazon Bedrock (`bedrock`, `bedrock-xai`) with static keys and AWS SSO profiles; Nous Research OAuth; MiniMax Code; OpenCode Zen; refreshed CommandCode, Codex, Cursor, Qoder, and OpenCode Go catalogs.
- **Antigravity**: Retired the deprecated Gemini 3.5 / `gemini-3-flash` models (MITM remaps legacy 3.5 requests to Gemini 3.8 Flash); `gemini-3.8-flash-medium` is the mandatory MITM default; IDE fingerprint bumped to 2.22.0; quota-reset times parsed from 429/409 errors. Kept the fork's `*-tiered` Gemini 3.7/3.8 upstream ids and the daily `fetchAvailableModels` fallback.
- **CommandCode**: Native `{type:"image", image, mimeType, mediaType}` blocks merged with the fork's image handling (https URLs, bare base64, flat-string `image_url`, `[image omitted]` fallback); `reasoning_effort` forwarded inside params; provider-scoped capabilities that mirror the CommandCode CLI text-only list.
- **Streaming**: Aborts after HTTP 200 now emit an in-band error frame (with the abort reason, e.g. stall timeout) before `[DONE]`, alongside the fork's `streamWatchdogEnabled` toggle.
- **Providers & Dispatch**: Per-provider custom header overrides (`providerOverrides` setting); Kiro AWS EventStream parsing moved to a shared decoder while keeping the fork's Kiro retry/backoff; capability metadata on `/v1/models` and combo capability aggregation.
- **Usage & Dashboard**: "Requests" chart mode and "All" usage period; quota auto-ping schedules; provider labels in the quota tracker next to the fork's Antigravity account-tier badge; centered overview cards keeping the fork's cache-ratio line.
- **CLI**: New `connect` and `show` commands, Pi / Oh My Pi tool support, arm64 tray binaries build.

### n9router preservation & fixes
- **lowdb Ports of SQLite-only Upstream Changes**: Custom-model `transport` persistence (Gemini Live STT), `allowOverwrite` → HTTP 409 `PROVIDER_NAME_CONFLICT` instead of silently replacing a provider key with the same name, pruning a node's custom models on node deletion, the retired `oc/mimo-v2.5-free` vision-adapter fallback migrated to `oc/mimo-v2.6-flash-free`, and per-day `requests` in chart data.
- **Model Catalog Source**: Routes now install the synced catalog reader only when none is installed, instead of replacing it on every request; upstream's `globalThis` slot supersedes the fork's earlier key.
- **Build**: Restored the optional `@aws-sdk/credential-providers` dependency (Bedrock profile/SSO mode) and re-externalized `open` in `next.config.mjs` (Windows `import.meta.url` fix that an earlier merge had dropped).
- **Fork Contracts Kept**: Antigravity Token Swap, Payload Guard project rewrite, `node:sqlite` per-key rate limits, Usage Reports, stream watchdog `[DONE]` sentinel, Cursor BYOK, MITM `DATA_DIR` propagation, and sudo password whitespace handling.

## v0.4.61 (2026-09-22)

### Bug Fixes & Improvements
- **MITM Child Process DATA_DIR Propagation**: Explicitly passed `DATA_DIR` into the child server environment and inline sudo command in `src/mitm/manager.js`, ensuring custom data directory paths persist when starting the MITM server with sudo instead of defaulting to `/root`.
- **DATA_DIR Write Permission Validation**: Added write permission verification (`fs.accessSync(configured, fs.constants.W_OK)`) in `src/lib/dataDir.js` and `src/mitm/paths.js`, gracefully falling back to the default user directory on `EACCES` or `EPERM`.
- **Sudo Password Whitespace Handling**: Removed `.trim()` checks on sudo passwords across CLI cards and jobs (`CursorByokToolCard`, `MitmServerCard`, `tailscale-install/route.js`, `cursorByok/jobs.js`), allowing passwords containing whitespace to authenticate successfully.


## v0.4.60 (2026-09-14)

### Upstream merge
- **9router v0.5.75**: Merged latest upstream capabilities, model catalog additions, provider integrations, and protocol fixes (covering 42 commits from upstream master).
- **Video Generation Adapter Layer**: Added multi-provider video generation on `/v1/videos/*` via an extensible adapter layer (`open-sse/handlers/videoProviders/`), introducing Google Cloud Vertex AI (Veo 3.1, Veo 3, Veo 2 with Service Account OAuth, `:predictLongRunning` payload translation, and `:fetchPredictOperation` polling) and OpenRouter video generation with path sanitization guards.
- **Xiaomi MiMo Dual-Auth & Desktop Integration**: Merged MiMo Desktop support into `xiaomi-mimo` with dual authentication (`sk-` API keys for cloud API + OAuth/Desktop session for Preview models), custom encrypted ECDH flow (`X25519` → `SHA-256` → `AES-256-GCM`) with loopback callback proxy, 1-click local desktop `auth.json` auto-import, and account session weekly quota tracking.
- **Claude Code CLI & Anthropic Protocol**: Added a 1M-context toggle (`[1m]`) and `CLAUDE_CODE_AUTO_COMPACT_WINDOW` (100K–1M threshold) in the Claude CLI tool card; capped re-anchored `cache_control` breakpoints at the 4-marker Anthropic limit to avoid 400 errors causing cascading combo failovers; normalized adaptive auto effort (`output_config.effort`); forwarded `anthropic-beta` flags to upstream nodes; and scoped Claude tool typing to gateways declaring `requireClaudeToolType`.
- **Antigravity Enhancements & Weekly Quota**: Integrated weekly quota tracking (`gemini_weekly` and `claude_gpt_weekly`) via `retrieveUserQuotaSummary` with 3-minute TTL caching and in-flight request deduplication; added anti-abuse jitter on multi-account OAuth refreshes; and normalized intermediate tool response handling.
- **Gemini Thought Signature Persistence**: Added `thoughtSignatureStore` to persist and replay Gemini `thoughtSignature` keyed by `sessionId:tool_call_id`, eliminating multi-turn tool call collisions across processes.
- **Codex & OpenAI Models**: Added GPT-6.0 Astra (`gpt-6-astra`) with vision, thinking, and search capabilities; added GPT Image 2.5, Flare, and Sunburst image models with multi-image support; added GPT-5.6 Sol, Terra, and Luna image aliases; and stripped Unicode-property patterns from tool schemas.
- **Qoder Overhaul**: Added direct image uploading via `/api/v2/image/upload`, context tier auto-escalation, and stubbing oversized file blocks.
- **OpenCode Go & Cline/Airforce**: Added newly published OpenCode Go models (`deepseek-v4.1-flash` catalog priority, `glm-5.3`, `kimi-k3`, `longcat-2.0`, `hy4-preview`, `hy3`, `muse-spark-1.2`, and `muse-spark-1.3-contributor`) with parallel tool call fixes on `/responses`; unwrapped `{success, data}` JSON envelopes on non-stream Cline chat completions; refreshed Airforce free catalog (`gpt-oss-120b`, `gpt-oss-20b`, `kimi-k2.7-code`).
- **CLI & Dashboard UX**: CLI model selector grouped by provider with full-text search and manual custom model ID entry; 24h `maxAge` session cookie; re-validation connection health state cleanup; and VS Code extension setup guide.


## v0.4.59 (2026-09-11)

### Features & Improvements
- **Custom Models Capability Persistence**: Fixed `addCustomModel()` in `src/lib/localDb.js` to persist capability flags (`caps`) in DB and allow updating existing custom models, ensuring manual toggles (like Vision and Reasoning) are preserved.
- **DeepSeek V4.1 Vision Support**: Added native pattern matching for `deepseek-v4.1` with multimodal vision and reasoning capabilities in `open-sse/providers/capabilities.js`.
- **Dynamic Model Catalog Sync Across Webpack Bundles**: Stored `catalogSource` on `globalThis.__9r_catalogSource` so that Next.js API route handlers (`/api/models`, `/v1/models`) share the dynamically synced `models.dev` catalog with `instrumentation.js`.
- **AgentKit Integration**: Added AgentKit promo component to sidebar and updated documentation.

## v0.4.58 (2026-09-05)

### Upstream merge
- **9router v0.5.65**: Merged latest upstream capabilities, model catalog refresh, and protocol improvements.
- **Web Search & Fetch**: Added Ollama Cloud remote web fetch (`/v1/fetch`), Google Search grounded via Antigravity OAuth (`/v1/search`), native Xquik X/Twitter search provider with cursor pagination, and credential fallback for Ollama/ZAI/GLM search.
- **Dynamic Model Catalog**: Integrated daily background sync of model capabilities, modalities, and context limits from `models.dev` (with ETag/mtime caching and `MODEL_CATALOG_SYNC=off` toggle). Added custom model capability switches for vision/reasoning with live refresh. Converted `/v1/models/[kind]` to catch-all `/v1/models/[...model]` for single-model inspection with provider-prefixed IDs.
- **Catalog Refreshes**: Added Claude Fable 5.1 with adaptive thinking (`output_config.effort`) and updated Claude Code fingerprint (2.1.258); GLM-5.3 & GLM-5.3-Flash with 1M context, vision/multimodal, and reasoning effort; DeepSeek V4 Vision and Grok 4.5/4.6 (500k context); CodeBuddy-CN preview models; streamlined TokenRouter seed models; added provider icons for alims-intl, alitp-intl, fish-audio, selfhosted-*, and xquik.
- **Antigravity Quota Routing**: Added 429 strike-breaker circuit breaker (blocks connection/model in RAM for 15m after 3 strikes within 60s, clears on success); reset-aware fallback returning earliest upstream `resetAt` when exhausted; automatic `-WxH` aspect-ratio suffix mapping for image models; and competitive branding prompt sanitization (stripping Zed Claude prompt and rewriting OpenCode references). Bumped default Antigravity IDE version to 2.11.0 with dual-signature override support.
- **CLI Tools & Dashboard**: Added Bulk Grok CLI account batch import modal; centralized unified CLI endpoint and API key presets across all tool cards; provider status filter (`All`, `Active`, `Inactive`, `No connection`); connection list scrollable UX; and flash-of-unstyled-theme fix on first paint.
- **Quota Tracking & Observability**: Added Groq rate-limit headers tracking (`x-ratelimit-*`), Zed plan quotas (edit predictions, hosted requests, billing cycle reset), GPT-5.3-Codex-Spark quota windows (`spark_session` and `spark_weekly`), GLM multi-interval quotas (`CREDIT_LIMIT` and 5h/7d intervals), and captured `cached_tokens` on non-streaming OpenAI Responses/Codex requests.
- **Security & Protocols**: SSRF guard hardening against alternate IPv6 encodings, trailing dots, and DNS rebinding; protected `/responses` in dashboard guard; stripped Claude Code `[1m]` context markers; dropped foreign `server_tool_use` IDs; prevented caching on `defer_loading` tools; tool name decloaking in same-format streaming; CommandCode in-stream error frame translation; Kiro MITM AWS EventStream binary and inline image forwarding; and consolidated stream disconnect handling.

### n9router preservation
- **State DB**: Preserved lowdb (`db.json`) storage with atomic writes and corruption recovery, rejecting upstream SQLite migration.
- **Runtime**: Retained native `node:sqlite` for usage limiting and CLI hooks, rejecting `better-sqlite3` and `sql.js`.
- **Fork capabilities**: Preserved Antigravity Token Swap with 503 backoff retries, account health monitor (`healthStore.js`), Gemini 3.8 Flash tiered models (`gemini-3.8-flash-high|medium|low`), stream watchdog, Cursor BYOK catalog, ApiKeyUsageReport, UsageFlexReport, and EndpointPresetControl.

## v0.4.57 (2026-09-04)

### Improvements
- **SQLite Engine (`node:sqlite`)**: Replaced third-party `better-sqlite3` native C++ dependency with Node.js built-in `node:sqlite` (`DatabaseSync`). Eliminates `node-gyp` compilation requirements, C++ build tools (`python3`, `make`, `g++`, `linux-headers`) in Docker, and over 400 lines of brittle prebuild-install and runtime self-healing hooks.
- **Cursor Auto-Import**: Migrated local Cursor SQLite database (`state.vscdb`) token extraction to `node:sqlite` in read-only mode (`{ readOnly: true }`).
- **Dependencies & Build**: Removed `better-sqlite3` from dependencies and Next.js external packages, added Node engine requirement `>=22.13.0`, and cleaned up standalone build and publish scripts.

## v0.4.56 (2026-09-04)

### Features
- **Antigravity Gemini 3.8 Flash**: Added `gemini-3.8-flash-high|medium|low`, Gemini direct API `gemini-3.8-flash`, MITM proxy extraction/synonyms, quota tracking, and capabilities.

### Fixes
- **Antigravity MITM (Windows)**: Added platform capability flags (`isWin`, `needsSudoPassword: !isWin`) to the Antigravity MITM status endpoint to avoid triggering sudo password prompts on Windows hosts.
- **CommandCode vision (#7)**: Preserved image inputs for vision-capable CommandCode models by correcting capability detection, translating OpenAI/Claude image blocks to the upstream AI SDK format, and prefetching remote images as base64 before dispatch.

## v0.4.55 (2026-08-27)

### Improvements
- **MITM status feedback**: Improved error reporting and diagnostics on the CLI tools dashboard card (`MitmServerCard`), gracefully surfacing HTTP 401/403 auth hints and network error details when connecting to the Antigravity MITM status endpoint.

## v0.4.54 (2026-08-25)

### Upstream merge
- **9router v0.5.55**: Adopted refreshed provider catalog, authentication, translation, streaming, and CLI packaging improvements.
- **SAML 2.0 SSO**: Added native SAML 2.0 Single Sign-On integration, IdP metadata XML & certificate uploaders, SSO protocol switcher, dynamic SAML sign-in button, and SAML user badges.
- **Providers and models**: Added Alibaba Token Plan (`token-plan.ap-southeast-1`), Kimchi dual auth (OAuth + API key), Fish Audio text-to-speech provider, `glm-5.3` for GLM Coding and GLM (China) registries, Opencode-Go transport format routing with per-model guards, and `llm7` test support.
- **Routing and translation**: Added Kiro multi-surface auth-aware endpoint routing, integrity-gate streaming, header-based interception (`x-amz-target`), `auto` model slot, and accurate output token accounting. Added early billing error detection in Qoder SSE for failover. Fixed OpenAI Responses empty `tool_calls` array premature termination (#3234) and preserved `prompt_cache_key` when converting chat to responses (#3216).
- **Quota and client handling**: Strip competitive system prompts in Antigravity to prevent 429 quota errors from Zed IDE. Forward official client headers for free-tier Opencode requests. Added 120s TTL caching and promise dedup for Claude quota calls with `?force=1` bypass for manual refresh. Re-anchored Claude passthrough cache breakpoints with 1h TTL.
- **Combos and adapters**: Vision adapter image detection from Hermes and attachment payloads; stripped `stream_options` from Fusion panel fan-out; added `api_key` parameter in Hermes YAML config.
- **Documentation and i18n**: Added Spanish (`README.es.md`), French (`README.fr.md`), and Brazilian Portuguese (`README.pt-BR.md`) documentation translations.

### Security
- **Socket peer validation**: Require proof that `x-9r-real-ip` originates from trusted local socket connections (GHSA-pjm4-8fpg-f9p6).
- **SSRF guard**: Validate and reject non-public base URLs on web/search endpoints.
- **Authentication**: Block fresh-install remote login using default password (returns 403 without issuing JWT).
- **Privacy**: Redacted sensitive payload contents on `/api/usage/request-details`.

### n9router preservation
- **State DB**: Retained lowdb (`db.json`) as the sole state persistence layer, rejecting upstream SQLite migration.
- **Fork capabilities**: Preserved MITM token pool swapping, retry classification, token cooldowns, stream watchdog controls, API-key limits, token-swap usage observer, Antigravity account-type badges, cached-token tracking, ApiKeyUsageReport, UsageFlexReport, Cursor BYOK installer, and fork branding.

## v0.4.53 (2026-08-15)

### Features
- **Antigravity Gemini 3.7 Flash**: Added `ag/gemini-3.7-flash-high|medium|low`, Gemini API `gemini-3.7-flash`, MITM aliases/slots, pricing, and capabilities.

### Fixes
- **Quota Tracker**: Antigravity now fingerprints as IDE **2.5.5**, the first client version whose `fetchAvailableModels` response includes Gemini 3.7 Flash quotas.
- **Quota parsing**: Keep the live `gemini-3.7-flash-tiered` bucket as a fallback when Google has not split high/medium/low keys.

## v0.4.52 (2026-08-08)

### Fixes
- **Cursor BYOK**: Restored the dashboard installer card and updated the installer to resolve the latest upstream `main` commit before downloading its immutable source tarball.
- **macOS Cursor BYOK**: Avoid unnecessary sudo when Cursor’s atomic-write targets are user-writable, preventing the `EPERM` install failure.

## v0.4.51 (2026-08-07)

### Upstream merge
- **9router v0.5.50**: Adopted refreshed provider, quota, pricing, OAuth, usage, dashboard, media-provider, and CLI packaging improvements.
- **Routing and translation**: Added Kiro direct Claude routing, conversation/session continuity improvements, native reasoning mapping, custom-tool Responses handling, cache-inclusive token accounting, and stronger terminal-stream handling.
- **Providers**: Added or expanded Devin CLI, Trae, Windsurf, Zed, CodeBuddy International, TokenRouter, and self-hosted embedding/STT/TTS support.

### Fixes
- **Vision Adapter**: Removing the last model now actually clears the pool and disables that adapter; enabling it again explicitly restores its default fallback model.
- **Antigravity project IDs**: Stopped proactive OAuth-refresh onboarding retries. Existing project IDs remain intact; lookup still occurs only for an explicit import/onboarding flow or a request-time cold miss.
- **Merge compatibility**: Restored Kiro session/continuation helpers and the Kiro thinking-field guard; updated background token refresh and usage-provider lookup to use n9router's lowdb persistence.

### n9router preservation
- Retained lowdb (`db.json`) as the sole state store, including MITM token swapping/retry/cooldowns, stream watchdog and `[DONE]` handling, API-key limits, usage reports, Cursor BYOK, selective import, and fork branding.

### Validation
- Added capacity-adapter model-control regression coverage; the focused test suite and production build pass.

## v0.4.50 (2026-07-18)

### Features
- **XAI Grok Imagine video**: Added OpenAI-compatible `/v1/videos/*` proxy routes, account-aware generation/polling, and the `n9router xai video` CLI command.
- **Grok Build**: Added dashboard setup/status integration, live model discovery, subscription-aware billing and quota reporting, token-expiry propagation, and current protocol support.
- **Usage and providers**: Added per-provider quota visibility controls, safer bulk API-key additions, expanded `/v1/models` capability handling, Kiro GPT-5.6 slots, and Alibaba International endpoint compatibility.
- **Token saver control**: Added a per-request bypass header for token-saver features.

### n9router merge policy
- **Preserved fork behavior**: Retained lowdb/db.json persistence, Cursor BYOK, token-pool and stream-watchdog safeguards, usage reporting, and n9router branding.
- **Excluded translation updates**: Did not adopt upstream locale updates or request-format/Kiro session-replay translator changes.

### Tests
- Added upstream coverage for XAI video, Grok Build, quota visibility, bulk API-key naming, provider updates, and Grok CLI usage.

## v0.4.49 (2026-07-11)

### Features
- **New providers**: Added Grok CLI OAuth/device-code routing, Featherless presets, Perplexity Agent API, configurable SearXNG, and updated provider/model catalogs.
- **PXPipe token saver**: Added multimodal prompt compression with dashboard controls and lifecycle, status, log, and statistics APIs.
- **Headroom**: Added extras detection, installation, restart, and app-proxied dashboard support.
- **Routing and translation**: Added per-model thinking levels, stronger OpenAI Responses multi-turn conversion, structured Anthropic token counting, and RTK git-log/Windows parsing.
- **Dashboard and i18n**: Added Farsi, expanded Chinese translations, cached-token display, and provider-model UI refinements.

### Improvements
- **Reliability**: Improved Codex fast-tier/capacity handling, provider refresh and usage tracking, Antigravity IDE fingerprinting/usage headers, and request-detail handling.
- **Coverage**: Added regression tests for Grok CLI, PXPipe, token counting, thinking levels, request details, and translator edge cases.

### n9router preservation
- **Persistence**: Rejected the upstream SQLite migration; n9router continues to use lowdb at `~/.n9router/db.json`.
- **MITM and streaming**: Retained token-swap cooldown/retry behavior, watchdog controls, terminal `[DONE]` handling, and raw-source MITM runtime packaging.
- **Fork capabilities**: Retained Cursor BYOK, selective database import, usage reporting, API-key limits, MoMo donations, and n9router branding.

## v0.4.48 (2026-07-06)

### Fixes
- **MITM lock contention**: Reverted the `.mitm.lock` file introduced by the security-audit patch. A crash or kill during startup could leave a stale lock that permanently blocked both auto-start and manual Start with "MITM server is already starting (lock contention)". Startup now guards on the in-process handle and PID file, as it did before.

## v0.4.47 (2026-07-05)

### Features
- **Cursor BYOK installer**: Added a guided CLI installer for bringing your own API key to Cursor, with step-by-step process cards, step indicators, and a quick-guide reference section.
- **Cursor BYOK Windows support**: Implemented the full BYOK workflow on Windows including UAC elevation handling and restore-state management.
- **Cursor BYOK macOS hardening**: Implemented secure macOS code-signature validation for the BYOK workflow and improved restore-state management.

### Improvements
- **Dashboard navigation**: Added a MITM proxy navigation link to the dashboard sidebar for easier access to proxy settings.
- **Endpoint page**: Updated the endpoint page UI.


## v0.4.46 (2026-07-04)

### Fixes
- **ClinePass connection tests**: Added ClinePass OAuth/API-key validation support so dashboard provider tests no longer report unsupported or invalid credentials when real requests work.
- **ClinePass model tests**: Normalized successful ClinePass `data.choices` response envelopes into standard OpenAI `choices`, fixing false “Provider returned no completion choices” errors in the model test UI.

### Tests
- Added regression coverage for ClinePass provider validation and non-streaming response-envelope normalization.

## v0.4.45 (2026-07-04)

### Features
- **Provider registry**: adopted the unified `open-sse/providers/registry/*` model/capability/pricing/auth registry and moved pricing resolution to `open-sse/providers/pricing.js`.
- **New and expanded providers**: added or updated ClinePass, Kimchi, CodeBuddy CN, MiMo Free, Venice AI, Vercel AI Gateway, Blackbox, and NVIDIA provider support.
- **Media providers**: added image generation, TTS, STT, media-provider dashboard pages, and `/v1/audio/*`, `/v1/images/generations`, `/v1/search`, and `/v1/web/fetch` route support.
- **Headroom and token saver**: added Headroom lifecycle APIs/dashboard support, Docker sidecar support, token-saver dashboard, and safer Responses compression handling.
- **Ponytail**: added the minimalist code-generation RTK feature.
- **Combo routing**: added Fusion strategy, per-combo strategy selection, capacity auto-switching, and improved custom-provider model visibility.
- **Codex**: added bulk account import, reset-credit expiry details, opt-in quota auto-ping, better Responses terminal handling, custom-tool preservation, and reasoning-effort preservation.
- **Kiro**: added headless API-key auth, direct Claude↔Kiro routing, external IdP/Microsoft SSO import, IDC token import, multi-endpoint failover, Claude Sonnet 5 support, and regional IdC routing.
- **Usage and quota**: added cached-token tracking, corrected input/output/cache cost calculation, deduped streaming request-detail logs, and reduced streaming usage double-counting.
- **Security and hardening**: adopted SSRF protections, DB export/import re-auth, remote default-password guard, real client-IP rate limiting, and Kiro region validation.
- **CLI and packaging**: adopted Next.js 16 nested standalone output handling, Docker Compose support, Windows tray DPI improvements, and JSONC-tolerant CLI settings routes.

### Fixes
- Fixed n9router-compatible provider creation after the upstream registry merge by restoring the missing `AI_PROVIDERS` import in `/api/providers`.
- Kept fork Antigravity usage/tier quota behavior, configurable Kiro/Antigravity retry behavior, stream `[DONE]` sentinel behavior, and pricing import compatibility after the upstream pricing move.

## v0.4.44 (2026-07-04)

### Features

- **Selective database import**: Added granular import controls for merging or replacing supported settings and provider data.
- **Upstream v0.4.71 providers and models**: Added Xiaomi MiMo V2.5 Pro routing, Qoder latest-model discovery/import, and MiniMax-M3 model, pricing, and quota support.
- **Caveman and localization**: Added Wenyan classical-Chinese Caveman levels, locale-based visibility, translated endpoint exposure notices, and a Russian README.

### Improvements

- **Release pipeline**: Added native AMD64/ARM64 Docker builds, digest-based manifest publishing, optional npm publishing, and manual release-tag support.
- **Offline builds**: Self-hosted the Inter font to remove the Google Fonts dependency from Docker and CI builds.
- **Dashboard and test coverage**: Reorganized language/menu/profile actions and expanded translator, provider, and real-provider smoke-test coverage.

### Fixes

- **Codex reliability**: Hardened streaming timeouts and terminal events, preventing hanging clients, and improved OAuth token refresh durability.
- **Kiro and Claude compatibility**: Fixed Kiro binary EventStream handling, tool-bearing history, model/TTS filtering, and Claude OAuth `tool_choice` requests.
- **Routing and infrastructure**: Corrected image/STT model tests, MiniMax reasoning follow-ups, Antigravity autocomplete, provider connection guards, tunnel interface detection, and configurable proxy uploads up to 128 MB.

## v0.4.43 (2026-06-05)

### Fixes

- **MITM Antigravity auth refresh**: Token refresh now uses the existing internal CLI token header to call the provider test route, keeping a single refresh path while avoiding `401 Unauthorized` from dashboard auth.
- **Auth refresh retries**: Token-swap auth refresh failures now retry up to 3 times before falling back to cooldown and next-account selection.
- **Refresh diagnostics**: Refresh attempts now log token lifetime in local time and surface the underlying refresh failure details instead of giving a generic failure.

### Improvements

- **Token swap visibility**: Dashboard token pool cards now show cooldown timing next to the active badge for accounts under cooldown.

### Tests

- Added coverage for Antigravity internal refresh calls, auth refresh failure logging, and retry behavior.

## v0.4.42 (2026-06-03)

### Fixes

- **OAuth token refresh reliability**: MITM token-pool refresh now handles connections with a refresh token but no `expiresAt`, and forced auth refreshes bypass still-valid expiry timestamps.
- **Connection test refresh flow**: Provider connection tests can now request a forced refresh and report whether new tokens were applied.
- **Token Rotation account toggles**: Toggling a pool account active/inactive no longer refetches quota data for every account.

### Tests

- Added token-pool coverage for missing-expiry refreshes and forced refresh requests.

## v0.4.41 (2026-06-03)

### Improvements

- **Token-swap toggle behavior**: Token swap now follows the global `tokenSwapEnabled` setting without requiring currently active provider connections.

### Fixes

- **Manual update command**: Corrected the dashboard update instructions to restart with `n9router` instead of `9router`.

### Tests

- Updated token-pool coverage for the global token-swap toggle behavior.

## v0.4.40 (2026-06-02)

### Fixes

- **MITM token swap retries on upstream 500s**: Antigravity token-swap requests now treat HTTP 500 as retryable instead of logging the response as a success, so the pool can move on to the next account after retry exhaustion.

## v0.4.39 (2026-05-30)

### Features

- **Stream Watchdog toggle**: New `streamWatchdogEnabled` setting (default ON) to opt out of SSE stall detection. When OFF, reverts to v0.4.35 legacy streaming (no stall abort, no `[DONE]`-on-abort sentinel, no Kiro keepalive). Addresses reasoning model regressions where Kiro claude-opus-4.8-thinking pauses mid-stream during server-side reasoning and was being killed by the 30s stall watchdog. Toggle available in dashboard Profile settings.

## v0.4.38 (2026-05-30)

### Fixes

- **Streaming requests no longer hang or return truncated results**: Fixed three issues in the SSE path that caused completions (notably Kiro `claude-opus-4.8` with thinking) to never finish.
  - **Kiro stall false-trigger**: The watchdog measured Kiro's transformed output instead of raw upstream activity, so reasoning prefill looked like a stall and aborted healthy streams. Kiro's transform now emits a keepalive on raw-byte activity.
  - **Truncated streams hung clients**: On abort/stall/reset the transform's `flush()` is skipped, so terminal `data: [DONE]` was never sent. `createDisconnectAwareStream` now emits it before closing (guarded against double-emit on graceful EOF).
  - **Kiro connect hang**: `KiroExecutor.execute` skipped `FETCH_CONNECT_TIMEOUT_MS`; a connection that never returned headers hung indefinitely. It now applies the same connect timeout as `base.js`.

### Tests

- Added `tests/unit/streamHandler.test.js` covering the terminal-sentinel safety net (abort/stall/reset injection, no double-emit on EOF, passthrough).

## v0.4.37 (2026-05-30)

### Fixes

- **DATA_DIR permissions**: Entrypoint script now dynamically sets permissions for custom `DATA_DIR` paths so non-default storage locations work in Docker.
- **API key rate-limit UI**: Restored the rate-limit controls in the endpoint settings (`EndpointPageClient.js`) that were orphaned during the upstream 0.4.66 merge.

### Improvements

- **Docker workflow**: Simplified the publish workflow by removing GHCR support and updating the image tagging strategy.

## v0.4.36 (2026-05-29)

### Features

- **Support "Today" period in usage statistics**: Enhanced report query logic in `usageDb.js` to handle local today timezone bucketing and hourly granularity from midnight.
- **OIDC Dashboard Authentication**: Integrated support for OpenID Connect (OIDC) authentication flows (`/api/auth/oidc/*` endpoints) to secure/standardize dashboard access.
- **Cowork MCP Marketplace integration**: Exposes local MCP plugins bridge (`/api/mcp/*` endpoints) and marketplace modal matching upstream Cowork directory.
- **Enhanced tunnel subsystem**: Restructured the cloudflared and tailscale tunnel modules into clean subdirectories (`src/lib/tunnel/cloudflare`, `src/lib/tunnel/tailscale`).
- **Proxy Pool Deployment Tools**: Added proxy deployment support for Cloudflare Workers and Deno Deploy (`/api/proxy-pools/cloudflare-deploy`, `/api/proxy-pools/deno-deploy`).
- **One-by-One Connection Validation**: Enhanced provider key/credential validation with one-by-one verification.
- **Provider OAuth Service**: Added authentication/token refresh services for xAI and Codex.

### Improvements

- **Merge upstream 9router v0.4.66**: Adopted CLI tool card refactoring (`ApiKeySelect`/`BaseUrlSelect`), provider searching, bulk key pasting, and new provider/model metadata, while rejecting the SQLite state database migration (keeping the fork's local lowdb `db.json` structure).
- **Provider Connection sorting**: Default connection listing to sort by provider name, then sub-sort by name/email.
- **Unit test coverage expansion**: Added robust testing for reasoning injectors, minimax TTS/usage, qoder encoding, OIDC auth, and today's usage statistics.

## v0.4.35 (2026-05-28)

### Features

- Display Antigravity account tier badge (Free, Plus, Pro, Ultra) in the Quota Tracker dashboard connection card

### Improvements

- Filter and limit Antigravity model quotas to specifically keep only: `claude-opus-4-6-thinking`, `claude-sonnet-4-6`, `gemini-3.1-pro-*`, and `gemini-3.5-*`
- Add `"restricted"` check to `isTierNormalizeable` helper in the Open-SSE usage service, resolving a pre-existing unit test failure and correctly badge restricted subscription plans

## v0.4.34 (2026-05-25)

### Improvements

- Update Antigravity model IDs and display labels from the latest MITM config response
- Align Antigravity MITM default models, model aliases, and quota ordering with the latest recommended agent models
- Map the Antigravity `gemini-default` MITM synonym to `gemini-3.5-flash-low`

## v0.4.32 (2026-05-23)

### Features

- Add support for Antigravity AGYv2 by introducing path requirement checks and dedicated API routes
- Add separate controls and endpoints to monitor and close Antigravity AGYv2 processes
- Implement path requirement checks in `detectAntigravityInstallation` to accurately distinguish AGYv2 from legacy AGYv1 bundles

### Improvements

- Add comprehensive unit tests for AGYv2 layout detection and path requirements validation

## v0.4.31 (2026-05-23)

### Features

- Add separate controls and endpoints to monitor and close standard Antigravity AGY and Antigravity IDE
- Automatically set and unset the `NODE_EXTRA_CA_CERTS` environment variable on MITM server start/stop (macOS via `launchctl`, Windows via `setx`)

### Improvements

- Comment out verbose token-swap project rewrite logs in the MITM server

## v0.4.30 (2026-05-13)

### Features

- Add **Usage Flex Report** — exportable social-share card for API key usage metrics with configurable presets (1080×1080 canvas, copy-to-clipboard, PNG export)
- Add `UsageFlexCard` and `UsageFlexReport` components with multi-preset support covering tokens, cost, requests, and model breakdown views

### Improvements

- Refactor account toggling and quota refreshing states from booleans to `Set` objects in `TokenSwapPoolCard` to support concurrent per-account operations without race conditions

## v0.4.29 (2026-05-10)

### Features

- Add CommandCode provider support with OpenAI request/response translators, executor registration, provider icon, and unit coverage
- Add Cloudflare Workers AI image generation support with model metadata and provider routing
- Add Cowork MCP registry endpoint and support for custom Cowork host credentials in CLI tool settings
- Add `/v1/audio/voices` and `/v1/models/info` compatibility endpoints
- Add CapRover deployment definition and Chinese README translation

### Improvements

- Refactor connection proxy configuration logic for clearer proxy option handling
- Improve CLI tool endpoint selection with shared `BaseUrlSelect` and cloud endpoint matching helpers
- Update DeepSeek pricing and add DeepSeek V4 Pro model metadata
- Expand combo/model selection UI with model deselection support

### Fixes

- Normalize Ollama Local provider input before validation and provider persistence
- Prevent cached settings API responses so dashboard settings stay current
- Fix localized README links
- Improve compatible provider API key setup validation

## v0.4.28 (2026-05-10)

### Improvements

- Migrate Docker runtime to Node.js for production startup compatibility
- Require the current `HEAD` to be tagged as the matching release version before Docker publishing
- Optimize dashboard usage tab switching and standardize token usage display logic
- Standardize usage tracking stream accounting output

## v0.4.27 (2026-05-09)

### Features

- Add Antigravity Payload Guard to restrict protected provider access and surface safer token-swap errors
- Add multi-arch Docker publishing script with Docker Hub workflow support and `npm run publish:docker` commands
- Add Antigravity MITM token-swap project ID rewrite controls

### Improvements

- Improve Antigravity token-swap pool health indicator behavior
- Make project ID rewriting unconditional for Antigravity token-swap requests
- Add token-swap diagnostics for project ID rewrite handling

### Fixes

- Rewrite Antigravity token-swap project IDs in request bodies to avoid `403 PERMISSION_DENIED`

## v0.4.26 (2026-05-06)

### Features

- Add **Usage Reports tab** with multi-dimensional analytics: period × metric × breakdown × granularity
- Add **All / API Key / Model / Provider** breakdown selector — "All" shows aggregate trend with all three top-contributors charts simultaneously
- Add **Today** period option — uses local midnight-to-now as a custom time range with automatic hourly granularity
- Add **Day / Week / Month** chart granularity control — hidden for Today/24H which always use hourly buckets
- Add monthly chart bucketing in the report aggregator (`interval=month`, labels like "May 2026")
- Add compact usage/quota display in API Keys table with color-coded badges (green/amber/red) showing 5h/24h tokens and cost usage
- Add inline API key name editing with pencil icon on hover (Enter to save, Escape to cancel)
- Add custom time windows for rate limits — configure limits beyond 5h/24h (15min, 1h, 6h, 12h, 24h, 7d, 30d)
- Add CustomWindowsEditor in KeyLimitsEditor for adding/removing custom time windows with token/cost limits
- Show API key names in CLI Tools dropdowns alongside key values (format: `sk-...xxxx (name)`)
- Add API key usage reset feature — admins can reset usage for specific time windows (All time / 5h / 24h / 7d / 30d) with confirmation popup
- Add reset history tracking — logs all usage reset events with tokens/cost cleared and timestamp, viewable in limits editor

### Improvements

- Auto-fetch usage data for keys with limits on dashboard load
- Extended usage data retention to 30 days to support monthly window tracking
- Add `validateWindow()` helper and `PREDEFINED_DURATIONS` export in usageLimiter.js

### Fixes

- Return proper 429 rate limit error with descriptive message when API key exceeds any configured limit (legacy 5h/24h or custom windows)
- Fix "All" breakdown not aggregating series — `_getSeriesLabel` now returns `"total"` for `seriesBy=none`
- Fix Today chart showing no data — chart data now fills all series keys with `0` to avoid recharts skipping undefined stacked areas
- Fix 24H period not using hourly granularity — Today and 24H now automatically force `interval=hour`

## v0.4.25 (2026-05-05)

### Features

- Add STT (Speech-to-Text) support with multiple providers (Edge TTS, ElevenLabs, Google TTS, OpenAI, OpenRouter, Local Device)
- Add Gemini TTS integration and expand usage tracking with additional metrics
- Add Skills feature for reusable AI interaction patterns
- Add browser-local endpoint presets for CLI tools
- Add RTK compression filter in the request path, applied just before provider dispatch
- Add Caveman prompt injection controls for Gemini-compatible requests
- Add OpenCode Go provider support with custom models
- Add Azure OpenAI provider support with built-in model metadata
- Add built-in Volcengine Ark provider support
- Add Grok Web and Perplexity Web providers
- Add Xiaomi MiMo provider support
- Add Hermes tool to CLI tools with updated components
- Add review model quota support for Codex
- Add sticky round-robin support for combo routing

### Improvements

- Refactor global styles and enhance MITM functionality
- Refactor proxyFetch and enhance MediaProviderDetailPage layout
- Refactor token refresh logic and improve MITM server handling
- Enhance mobile layouts and restore Cloudflare provider
- Improve zh-CN translations
- Add API key setup URLs across provider cards and improve responsive dashboard layouts
- Add cached-token usage metrics and richer provider limit/topology displays
- Move RTK compression to the final dispatch body for both translated and native passthrough requests
- Support custom host URL for remote Ollama servers

### Fixes

- Strip stream_options for Qwen non-streaming Claude Code requests
- Preserve reasoning_effort for non-Claude models in GitHub provider
- Update Qwen OAuth URLs from chat.qwen.ai to qwen.ai
- Force Agent mode in Cursor protobuf when User-Agent contains Claude Code
- Prevent SSE listener leak in console-logs stream
- Redirect ~/.9router to DATA_DIR in Docker to persist usage data across updates
- Gate sudo prompts on server platform in MITM
- Fix custom provider prefix conflicts with built-in alias
- Normalize Claude text-only content arrays to OpenAI-safe strings
- Strip unsupported Anthropic output_config for MiniMax Claude-compatible requests
- Merge Antigravity tool declaration groups into a single Gemini-compatible group
- Cap maximum cooldown for rate limit handling in account unavailability

## v0.4.24 (2026-05-02)

### Features

- Add Xiaomi MiMo provider support with built-in model metadata, validation endpoint, and provider icon
- Add Caveman prompt injection controls in the RTK request path, applied just before provider dispatch
- Add sticky round-robin support for combo routing so each combo model can receive multiple requests before rotating

### Improvements

- Move RTK compression to the final dispatch body so it works for both translated and native passthrough requests
- Add API key setup URLs across provider cards and improve responsive dashboard layouts for CLI tools, providers, usage, profile, and endpoint pages
- Add cached-token usage metrics and richer provider limit/topology displays in the usage dashboard

### Fixes

- Normalize Claude text-only content arrays to OpenAI-safe strings and parse raw NDJSON stream lines without requiring an explicit Ollama format
- Strip unsupported Anthropic `output_config` for MiniMax Claude-compatible requests while preserving it for Anthropic
- Merge Antigravity tool declaration groups into a single Gemini-compatible group before token-swap dispatch

## v0.4.23 (2026-05-02)

### Fixes

- Treat Antigravity MITM token-swap `403` IAM permission errors as retryable account fallback events, matching the existing `429`/`503` retry path

## v0.4.21 (2026-04-30)

### Features

- Add Antigravity host rewrite setting to avoid rate limits — toggle in Profile settings rewrites upstream host on each request

### Improvements

- Centralize MITM settings into a dedicated `mitmSettings.js` module for cleaner settings management
- Refactor `MitmToolCard` with a `DnsToggleButton` sub-component, improved DNS toggle UI, and abort signal support in fetch logic
- Refactor Antigravity logging to use consistent terminology and clear forced passthrough model list

### Fixes

- Rewrite Antigravity MITM handler to use direct `fetchRouter`/`pipeSSE` pipeline with proper SSE and non-SSE error responses — prevents SDK from hanging when an error occurs mid-stream

## v0.4.20 (2026-04-29)

### Features

- Add Antigravity MITM token-swap IDE version override with Profile settings toggle and configurable version, defaulting to `1.23.2`

### Improvements

- Rewrite both Antigravity request `metadata.ideVersion` and `user-agent` version when the override is enabled
- Route `/v1internal:loadCodeAssist` through Antigravity MITM token swap so eligibility-check requests can use the override
- Add a Profile settings notice that IDE version spoofing is used at your own risk

## v0.4.16 (2026-04-24)

### Features

- Add hourly `db.json` backups with 3-day retention and a Profile settings toggle enabled by default

### Fixes

- Prevent token-swap DB writes from racing normal local DB writes by using shared locking and atomic JSON updates
- Stop resetting `db.json` to defaults on corrupt JSON; restore from a valid backup or preserve the corrupt file for recovery

## v0.4.15 (2026-04-24)

### Features

- Add Azure OpenAI provider support
- Add built-in Volcengine Ark provider support (#741)
- Add GPT 5.5 model
- Add Hermes CLI tool with settings management and integration
- Add in-app version update mechanism (appUpdater + /api/version/update)

### Improvements

- Strengthen CLI token validation for enhanced security
- Enhance Sidebar layout for CLI tools
- Update executors and runtime config

### Fixes

- Enhance retry logic and configuration for HTTP status codes

## v0.4.14 (2026-04-23)

### Features

- Integrate RTK (Token Killer) compression into the MITM token-swap path — large tool outputs (git-diff, grep, ls, etc.) are now compressed before forwarding to upstream providers, reducing token usage by ~7% on real workloads

## v0.4.12 (2026-04-23)

### Features

- Add RTK — filter context (ls/grep/find/...) before sending to LLM to save tokens
- Add OpenCode Go provider and support for custom models
- Add Text To Image provider
- Support custom host URL for remote Ollama servers

### Fixes

- Fix copy to clipboard issue

## v0.4.11 (2026-04-23)

### Features

- Add per-account request health monitor in MITM Token Swap dashboard — last 100 calls displayed as colored 6×6px squares (green = success, orange gradient = retry success, red = fail) with live summary counts and hover tooltips
- Persist health history to `~/.n9router/account-health.json`; survives server restarts; polled every 10s in the dashboard

### Improvements

- Treat Antigravity 429 and 503 errors identically — both now retry the same account with exponential backoff (shared `_quotaRetryCount` counter, reuses per-account retry count setting)
- Apply cooldown/strike only after **2 consecutive fail** health events; a single 429/503 burst skips the account without penalising it, reducing false-positive cooldowns from Antigravity's random error responses

## v0.4.8 (2026-04-19)

### Features

- Add Kiro AWS Identity Center device flow for provider OAuth (`b1288c5`)
- Add marked package for Markdown rendering and enhance changelog styles (`75c4598`)
- Add TTS (Text-to-Speech) core handler and TTS models config
- Add suggested models API endpoint
- Add proactive token refresh lead times for providers and Codex proxy management (`04cdb75`)
- Add Blackbox AI as a supported provider (#599) (`3badf1c`)
- Add multi-model support for Factory Droid CLI tool (#521) (`1d872ce`)
- Add GLM-5 and MiniMax-M2.5 models to Kiro provider (#580) (`aa67198`)

### Improvements

- Refactor error handling to config-driven approach with centralized error rules (`b669b6f`)
- Refactor localDb and usageDb for cleaner structure (`75ad0be`)
- Update Qwen executor for OAuth handling (`75c4598`)
- Enhance error formatting to include low-level cause details (`3977edc`)
- Refactor HeaderMenu to use MenuItem component for better structure (`3977edc`)
- Improve LanguageSwitcher to support controlled open state (`3977edc`)
- Update backoff configuration and improve CLI detection messages (`6ab9927`)
- Add installation guides for manual configuration in tool cards (Droid, Claude, OpenClaw) (`6ab9927`)
- Enhance Windows Tailscale installation with curl support and well-known Windows path fallback (`6bec1e0`)
- Refactor execSync and spawn calls with windowsHide option for better Windows compatibility (`1fa05eb`)
- Auto-build Docker image on tag push (#547) (`befb2bc`)

### Fixes

- Fix Codex image URL fetches to await before sending upstream (#575) (`d0ace2a`)
- Strip thinking/reasoning_effort for GitHub Copilot chat completions (#623) (`afe09f3`)
- Show quota auth expired message for Kiro social auth accounts (#588) (`2e8784c`)
- Enable Codex Apply/Reset buttons when CLI is installed (#591) (`877b744`)
- Show manual config option when Claude CLI detection fails (#589) (`f27db54`)
- Show manual config option when OpenClaw detection fails (#579) (`63dbf89`)
- Ensure LocalMutex acquire returns release callback correctly (#569) (`dac6c39`)
- Strip enumDescriptions from tool schema in antigravity-to-openai (#566) (`6e8aaab`)
- Strip temperature parameter for gpt-5.4 model (#536) (`554bbfc`)
- Fix noAuth support for providers and adjusted MITM restart settings (`6a6e2fc`)
- Fix usage tracking bug (`75ad0be`)

## v0.4.7 (2026-04-14)

### Features

- Enhance provider models and chat handling with new thinking configurations (`4c28a16`)
- Enhance proxy functionality with Vercel relay support (`89eb26d`)
- Enhance TTS functionality and security settings (`b3feb96`)

### Improvements

- Update GitHub Actions workflow for Docker image (`ee1271b`)
- Parameterize Bun image and improve package management in Dockerfile (`7887f4f`)
- Update Docker build process and documentation (`5d3780c`)
- Add Docker support and improve Dockerfile configuration (`d99f63c`)

### Docs

- Update README with new Antigravity Token Swap tutorial video (`177e8c9`)
- Update star chart link to reflect repository migration (`8996eff`)

## v0.4.5 (2026-04-11)

### Fixes

- Fix: update Tailscale directory paths from `.9router` to `.n9router` (`3d68aeb`)

## v0.4.3 (2026-04-11)

### Features

- Add Tailscale remote access support (`ed17a8f`)
- Add TTS (text-to-speech) endpoint support (`3c96e8d`)
- Multi-model support for OpenCode CLI config with subagent integration (`1a25c6e`)
- CLI: add `--update` and `--version` flags, and startup version announcement (`6fbeef4`)

### Improvements

- Replace sticky round-robin with least-recently-used (LRU) connection selection strategy (`6d11114`)
- Improve Windows Antigravity DNS error handling (`e289908`)

### Fixes

- Add 5s timeout to `fetchCompatibleModelIds` and skip upstream connections (#541) (`838d9a7`)
- Only strip `reasoning_content` when content is non-empty (#542) (`878cdf3`)
- Enable Apply button when models are selected (`f8a2677`)
- Fix OpenRouter custom models not showing after being added (`507a5db`)
- Fix combo modal (`39545cf`)

## v0.3.99 (2026-04-09)

### Features

- Persist model quota status and hard-filter exhausted accounts in token pool (`ce713e4`)
- Implement antigravity account type inference, local quota fallback, and UI badges (`3b5a5b7`)
- Implement immediate cooldown logic for capacity exhaustion and human-readable reset time formatting (`ecc4a4d`)
- Token Swap Pool feature with rotating token support (`737012f`)

### Improvements

- Centralize `formatResetTimeDisplay` utility and update quota reset logic in TokenSwapPoolCard (`df73cd7`)
- NPM release packaging (`81e5101`)

### Fixes

- Simplify sudo password validation in AntigravityToolCard, MitmServerCard, and MitmToolCard (`db85dd2`)

### Docs

- Add Token Swap Pool feature to README (`199940a`)

## v0.3.96 (2026-04-17)

### Features

- Add marked package for Markdown rendering
- Enhance changelog styles

### Improvements

- Refactor error handling to config-driven approach with centralized error rules
- Refactor localDb structure
- Update Qwen executor for OAuth handling
- Enhance error formatting to include low-level cause details
- Refactor HeaderMenu to use MenuItem component
- Improve LanguageSwitcher to support controlled open state
- Update backoff configuration and improve CLI detection messages
- Add installation guides for manual configuration in tool cards (Droid, Claude, OpenClaw)

### Fixes

- Fix Codex image URL fetches to await before sending upstream (#575)
- Strip thinking/reasoning_effort for GitHub Copilot chat completions (#623)
- Enable Codex Apply/Reset buttons when CLI is installed (#591)
- Show manual config option when Claude CLI detection fails (#589)
- Show manual config option when OpenClaw detection fails (#579)
- Ensure LocalMutex acquire returns release callback correctly (#569)
- Strip enumDescriptions from tool schema in antigravity-to-openai (#566)
- Strip temperature parameter for gpt-5.4 model (#536)
- Add Blackbox AI as a supported provider (#599)
- Add multi-model support for Factory Droid CLI tool (#521)
- Add GLM-5 and MiniMax-M2.5 models to Kiro provider (#580)
- Fix usage tracking bug

## v0.3.91 (2026-04-15)

### Features

- Add Kiro AWS Identity Center device flow for provider OAuth
- Add TTS (Text-to-Speech) core handler and TTS models config
- Add media providers dashboard page
- Add suggested models API endpoint

### Improvements

- Refactor error handling to config-driven approach with centralized error rules
- Refactor localDb and usageDb for cleaner structure

### Fixes

- Fix usage tracking bug

## v0.3.90 (2026-04-14)

### Features

- Add proactive token refresh lead times for providers and Codex proxy management
- Enhance CodexExecutor with compact URL support

### Improvements

- Enhance Windows Tailscale installation with curl support and fallback to well-known Windows path
- Refactor execSync and spawn calls with windowsHide option for better Windows compatibility

### Fixes

- Fix noAuth support for providers and adjusted MITM restart settings
- Bug fixes

## v0.3.89 (2026-04-13)

## v0.3.83 (2026-04-08)

### Fixes

- Fix unauthenticated server shutdown endpoint security vulnerability (#519) (`1f3d3a8`)
- Merge consecutive `userInputMessages` in openai-to-kiro translator (#524) (`23abe1a`)
- Update Cursor client version to 3.1.0 for Composer 2 compatibility (#525) (`32a7461`)
- Strip `reasoning_content` from non-streaming responses (#517) (`a53ccf1`)
- Make API key optional for ollama-local provider validation (#493) (`7db4b98`)
- Update `/v1/models` to support OpenAI/Anthropic Compatible providers (#497) (`ebb8d4e`)
- Sync top-level copilotToken after proactive refresh (#507) (`6ec5890`)
- Fix ModelSelectModal (`57cfacc`)
- Updated Anthropic-Beta header (`67e0db7`)
- Strip image bug fixes (`401772c`)

## v0.3.75 (2026-04-05)

### Features

- Translator: lossless passthrough via CLI tool + provider pairing (`666aecf`)
- Embedding support (`5448eed`)
- Add GitLab Duo and CodeBuddy support, update observability settings (`abbf8ec`)
- Add OpenCode provider support (#387) (`fcc8320`)
- Expand OpenAI and Gemini static model lists (#398) (`56be393`)
- Add Google Cloud Vertex AI provider support (`39f651f`)
- Add Kiro MITM support (`03ff351`)
- Add MiniMax M2.7 model support (#357) (`a0500df`)
- Add Basic Chat interface for testing models (`6b0cced`)
- Add per-combo round-robin strategy (`3e694a3`, `96f5e5c`)
- Add multi-language support for UI (`11c6b0c`)
- Fetch free models from Kilo API + Windows build fixes (#455) (`8640503`)
- Claude Code: spoof TLS fingerprint and stabilize headers for Anthropic (`1c160cc`)
- Auto restart after crash (`adae260`)
- Add optional modelID input for custom API Key Providers testing (#315) (`65af432`)

### Improvements

- Enhance passthrough function to support response inspection (`fd4ec9e`)
- Enhance image support in Kiro for Claude models (`8df8b94`, `4496bf9`)
- Refactor error logging to provide clearer context on provider failures (`f264bb9`)
- Update MITM bypass logic and enhance combo name validation (`f1c53a3`)

### Fixes

- Correct thought signatures for AG, Gemini CLI, Vertex; fix missing Vertex response translator (`1973fe5`)
- Fix Qwen provider (`2b1faeb`)
- Pass `isFree` prop to ModelRow for custom models (#480) (`2e740ad`)
- Pass HOME explicitly in sudo inlineCmd so MITM server resolves correct data dir (#482) (`7f4f75a`)
- Skip `function_call` items with empty/missing name to prevent Codex 400 error (#487) (`5fe2c81`)
- Retry `/responses` endpoint when GitHub returns model not supported (#488) (`38eabae`)
- Use `which` instead of `command -v` for openclaw CLI detection (#489) (`006c337`)
- Emit closing `</think>` tag instead of empty `reasoning_content` (#454) (`ffa172c`)
- Preserve `thoughtSignature` via `tool_call` ID smuggling + fix ELOCKED mutex (`054facb`)
- Handle anthropic-compatible providers in BaseExecutor (#428) (`8335488`)
- Add missing `clientId` to GitHub provider config for OAuth token refresh (#442) (`cd1e06b`)
- Correct `finish_reason` for tool calls in OpenAI Responses translator (`11e6004`)
- Use project-scoped Vertex URL for SA JSON auth and add `?alt=sse` for streaming (#388) (`f05d64e`)
- Inject placeholder message when Responses API `input[]` is empty (#419) (`5abf710`)
- Map OpenAI `image_url` data URLs to Ollama `images[]` (#432) (`4e631c4`)
- Strip `functionCall`/`functionResponse` id and synthetic `thoughtSignature` for Vertex AI (#414) (`e3a7733`)
- Use better-sqlite3 for Cursor auto-import, drop sqlite3 CLI requirement (#411) (`a6c764d`)
- Add deprecation warning for Gemini CLI provider (#406) (`2f0fd34`)
- Sanitize Gemini function names to meet API requirements (#403) (`ade3f57`)
- Detect Claude format for `/v1/messages` + sanitize tool descriptions (#397) (`3b4184b`)
- Clamp Responses API `call_id` to 64 chars (#396) (`868eabf`)
- Support HTTP/HTTPS image URLs in Claude and Gemini translators (#344) (`99cb9ed`)
- Inject `stream_options` for usage data in iFlow streaming (`e9ccae4`)
- Verify Cursor installation on Linux before auto-import (`8312af7`)
- Test Codex connection against actual endpoint (#347) (`97f2a00`)
- Prevent duplicate model aliases on import (#340) (`1ed6c4c`)
- Skip disabled providers in combo fallback instead of returning 406 (#336) (`037d013`)
- Normalize `finish_reason` to `tool_calls` when tool calls are present (#379) (`01e4a28`)
- Treat Kiro 400 'improperly formed request' as model-unavailable (#386) (`b8918c0`)
- Pick last non-empty message for Codex Responses SSE (`3d4dbdc`)
- Combo 503 cooldown wait before fallthrough + 406 on disabled creds (#382) (`4774150`)
- Fix MITM for Docker and enhance Dockerfile (#381) (`8c0b4a3`)
- Add missing `type:string` to enum properties in Gemini tool schema translation (#380) (`4d7ddbf`)
- Clean JSON schemas for Gemini function declarations (#371) (`1154244`)
- Remove sql.js dependency from Cursor auto-import route (#368) (`3f85277`)
- Restore provider assets and model availability endpoint (#367) (`9fe4726`)
- Track lifetime request total beyond history cap (#366) (`5fedcad`)
- Fix tunnel issues (`6af8043`, `80583e2`)
- Externalize better-sqlite3 for Next.js standalone builds (`34013b5`)
- Docker: use entrypoint to fix `/app/data` permissions on mounted volumes (`8c51eda`)
- Docker: move data dir chown after COPY to fix EACCES permission error (`9c757ff`)
- Fix abort method in `pipeWithDisconnect` to return a promise (`6b624af`)
- Add proper-lockfile for safe database read/write operations (`8759545`)
