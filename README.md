# Prompt API Playground

An interactive tour of Chrome's built-in **Prompt API** (`LanguageModel`, backed by Gemini Nano
running on the device). Every demo shows the plain JavaScript it runs, and a live log records every
API call with its options, duration and outcome.

Built with React 19, TypeScript (strict), Vite and Material UI. Tests use Vitest and Testing Library.

## What it demonstrates

| Section               | API surface                                                                                                                                                                                                                                                     |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Status & setup**    | `'LanguageModel' in self`, `LanguageModel.availability(options)` (re-run on every option change), `LanguageModel.create()` with a `monitor` for `downloadprogress`, `contextUsage / contextWindow`, `samplingMode`, `destroy()`                                 |
| **Chat**              | `promptStreaming()` with live chunks, Stop through an `AbortController`, system prompt via `initialPrompts`, prefill with a trailing `{ role: 'assistant', prefix: true }` message, `samplingMode` (feature-detected)                                           |
| **Structured output** | `prompt()` with `responseConstraint` (JSON Schema presets you can edit), `omitResponseConstraintInput`, raw and `JSON.parse` result                                                                                                                             |
| **Text tools**        | A spell checker built on `responseConstraint` (corrected text plus a list of corrections, shown as a word diff), and a best-effort explainer for pasted JSON: valid JSON is minified, invalid or oversized JSON is still sent with a note to the model          |
| **Generative UI**     | Upload or paste any JSON and the model designs an HTML/CSS card for it on the fly, with no predefined components (a flight booking becomes a boarding pass, a party an invitation). The preview fills in live while the HTML streams, inside a sandboxed iframe |
| **Image**             | Describe an upload (drag and drop or picker), compare two images in one message with text labels, and guess a sketch by sending the `<canvas>` element itself. `expectedInputs` include `image`; `NotSupportedError` is explained                               |
| **Video**             | Ask about the current frame of a video file or the live camera by sending the `HTMLVideoElement`, and summarize a clip from evenly sampled frames sent in order with timestamps                                                                                 |
| **Voice**             | A spoken, multi-turn assistant: each recording is an `audio` part on one session, and the streamed reply is read aloud sentence by sentence with `speechSynthesis`. Plus transcription of an uploaded or recorded clip                                          |
| **Session lab**       | `append()`, `clone()` with side-by-side independent chats, `measureContextUsage()` before sending, the `contextoverflow` event, `QuotaExceededError` (`requested` vs `contextWindow`), save and restore via `initialPrompts`                                    |
| **API & event log**   | Every call: name, options summary, duration, outcome. Each demo has **Copy equivalent code**                                                                                                                                                                    |

A status banner at the top of every page always shows availability, the session state, context
usage and download progress. If the API is missing, the app explains the requirements and disables
the demos instead of failing.

## Requirements

From the [Prompt API docs](https://developer.chrome.com/docs/ai/prompt-api):

- **Chrome on desktop**: Windows 10 or 11, macOS 13 (Ventura) or later, Linux, or ChromeOS on
  Chromebook Plus. Chrome for Android and iOS is not supported. The docs list the web API from
  Chrome 148 (extensions since Chrome 138).
- **Storage**: at least 22 GB free on the volume that holds your Chrome profile.
- **Hardware**: a GPU with more than 4 GB of VRAM, or a CPU with 16 GB of RAM and 4 or more cores.
  **Audio input needs a GPU.**
- **Network**: an unmetered connection for the first model download.
- **Context**: a top-level window or same-origin iframe. The API is not available in Web Workers.

## Enabling the model

1. Open the app and go to **Status & setup**. The availability chip shows what
   `LanguageModel.availability()` returns for the current options: `available`, `downloadable`,
   `downloading` or `unavailable`.
2. If it says `downloadable`, click **Enable model (download) & start session**. `create()` starts
   the download, and it must run inside a click handler because the download needs user activation.
   The progress bar follows the `downloadprogress` events.
3. To inspect the model, paste `chrome://on-device-internals` into the address bar. Chrome blocks
   links to internal pages, so the app shows it as text with a copy button.

If availability stays `unavailable`, check the hardware requirements above. For audio, also check
that the device has a suitable GPU.

## Running

```bash
npm install
npm run dev        # http://localhost:5173 (localhost is a secure context)
```

| Script                 | What it does                                    |
| ---------------------- | ----------------------------------------------- |
| `npm run dev`          | Vite dev server                                 |
| `npm run build`        | Type-check (`tsc -b`) and production build      |
| `npm run preview`      | Serve the production build                      |
| `npm run lint`         | ESLint (type-aware, React hooks, React refresh) |
| `npm run typecheck`    | `tsc -b`                                        |
| `npm run test`         | Vitest, single run                              |
| `npm run test:watch`   | Vitest in watch mode                            |
| `npm run coverage`     | Vitest with V8 coverage (text and HTML reports) |
| `npm run format`       | Prettier, write                                 |
| `npm run format:check` | Prettier, check                                 |

## Testing

There are no end-to-end tests. Unit and component tests run in jsdom against a **fake
`LanguageModel`** (`src/test/fakeLanguageModel.ts`) installed on `globalThis` for each test. It
supports configurable availability, `create()` with `downloadprogress` (automatic, or step by step
for progress tests), `prompt()`, a real `ReadableStream` from `promptStreaming()` that can release
chunks one at a time, `append()`, `clone()`, `destroy()`, `measureContextUsage()`, context
accounting with `contextoverflow` and `QuotaExceededError`, `AbortSignal` handling, and one-shot
error injection.

- **Unit**: the API wrapper (feature detection, option passing, error mapping), JSON Schema
  validation, context usage formatting, storage, log summaries and code snippets. The snippet tests
  compile each snippet to check that it is valid JavaScript.
- **Hooks** (`renderHook`): `useLanguageModel` (availability, download progress, user activation,
  teardown on option change and unmount, StrictMode), `usePromptStream` (chunks, Stop, errors,
  unmount), `useContextUsage` (updates and `contextoverflow`), `useEphemeralSession`.
- **Components**: unsupported browser, download progress flow, streaming chat with Stop, prefill,
  structured output (invalid schema blocked, parsed result), spell checker (schema, diff, apply,
  wrong-shape response, length limit), JSON explainer (minified payload, invalid JSON), generative UI (sandboxed preview, fences
  stripped, style and instructions, file upload, invalid JSON, no-HTML reply), image upload, drop, comparison and
  sketch, video frame and camera prompts, clip frame sampling, the voice assistant (audio parts on
  one session, sentence-by-sentence speech, interruption, cleanup), transcription and recording,
  session lab clone independence, quota error and save/restore, theme toggle, API log.

## Project structure

```
src/
  api/
    promptApi.ts          typed wrapper: all feature detection, option building, calls
    errors.ts             maps NotSupported/QuotaExceeded/Abort/NotAllowed/InvalidState errors
    apiLog.ts             logger interface used by every call
  types/prompt-api.d.ts   global LanguageModel types (documented members only)
  context/                PromptApiProvider (options, main session, usage), ApiLogProvider
  hooks/                  useLanguageModel, useAvailability, usePromptStream, useContextUsage,
                          useEphemeralSession, useMediaSelection, useBlobUrls, useAudioRecorder,
                          useCamera, useSpeechSynthesis
  components/             presentational building blocks (banner, log panel, code dialog, …)
  features/
    status/               Status & setup page
    chat/                 streaming chat
    structured/           responseConstraint presets and results
    text-tools/           spell checker, JSON explainer
    generative-ui/        JSON to HTML/CSS card, sandboxed live preview
    multimodal/           shared media demo card and short-lived media prompt hook
    image/                describe, compare, sketch pad
    video/                current frame (file or camera), clip summary from sampled frames
    voice/                voice assistant conversation, transcription
    session-lab/          append, clone, measure, overflow, quota, save/restore
  app/                    App, AppShell (AppBar + Drawer), hash routing, providers
  lib/                    pure helpers: JSON Schema, context usage, storage, snippets, ids
  theme/                  MUI theme (light/dark color schemes) and toggle
  test/                   fake LanguageModel, setup, render helper
```

Design notes:

- **Sessions.** The chat uses the main session, which lives in `PromptApiProvider` and is shown in
  the banner. Structured output, the text tools, generative UI and the image, video and transcription demos create a short-lived
  session per run and destroy it afterwards. The voice assistant and the session lab own their own
  sessions. Every session is destroyed, and pending calls aborted, when its options change or its
  owner unmounts. Cameras and microphones are released the same way.
- **StrictMode.** Sessions are created only from clicks, never in effects, so the double
  mount/unmount in development cannot leak one. Availability checks drop stale responses.
- **Navigation.** Hash routes (`#chat`, `#session-lab`, …). Demo sections load lazily on first
  visit and then stay mounted while hidden, so a chat survives switching sections.
- **Generated HTML is untrusted.** The generative UI preview is an `<iframe sandbox="">` with
  `srcdoc`: no scripts, forms, popups or same-origin access. A Content-Security-Policy meta tag
  (`default-src 'none'`, inline styles and `data:` images only) blocks every network request, so
  generated markup cannot load trackers or remote content, and links are inert. The preview
  refreshes a few times a second while streaming rather than on every chunk.
- **Theme.** Follows `prefers-color-scheme` until you pick a mode with the toggle. MUI stores the
  choice.
- **Accessibility.** Labelled controls, `aria-live="polite"` on streaming output, keyboard-operable
  file pickers and drop zones, focus moves to the page heading on navigation, and both themes
  meet text contrast requirements.

## Sampling parameters

- `samplingMode` (`"most-predictable"` … `"most-creative"`, `"balanced"` being typical default
  behavior) needs the **Sampling Parameters origin trial** on the web. The app looks for the
  `samplingMode` attribute on `LanguageModel.prototype`, which Chrome only exposes when the trial is
  active. Without it, the select is disabled with a tooltip explaining why.
- `temperature`, `topK` and `LanguageModel.params()` are **Chrome Extensions only**. The app never
  uses them.

## Deviations and assumptions

Where the brief and the docs or tooling disagreed, the app follows the docs and current tooling:

1. **Linting and TypeScript version.** The current `create-vite` react-ts template ships oxlint and
   TypeScript 7. The brief asks for ESLint with `react-hooks`, and typescript-eslint supports
   TypeScript `<6.1`, so the project uses ESLint 10 + typescript-eslint (type-aware) and pins
   TypeScript 6.0. `eslint-plugin-jsx-a11y` is not included because it does not support ESLint 10
   yet.
2. **`measureContextUsage()`.** The docs name the method and its `responseConstraint` option but do
   not show the full signature. The app calls `measureContextUsage(input, options)` and
   feature-detects the method. Older names (`inputUsage`, `measureInputUsage`, `quotaoverflow`) are
   not used because the docs no longer mention them.
3. **Streaming chunks.** The docs do not say whether chunks are deltas or cumulative. The app
   treats them as deltas, which is what current Chrome emits.
4. **User activation.** The docs say to check user activation before `create()` when the model
   still needs downloading, but do not name an error. The app checks
   `navigator.userActivation.isActive` and reports a `NotAllowedError` if it is false.
5. **Text input** is always included in `expectedInputs`, because every demo sends text. Image and
   audio are optional.
6. **Video.** The API has no video input type. The video demos send an `HTMLVideoElement` (the docs
   list it as an image input, and the model sees the frame at the current position) or a set of
   sampled frames as JPEG images. File playback is paused before sending so the frame matches the
   screen.
7. **Speech output.** The Prompt API returns text only. The voice assistant reads replies aloud with
   the browser's Web Speech API (`speechSynthesis`), splitting the stream at sentence boundaries.

## Verification status

`lint`, `typecheck`, `test` and `build` pass. All Prompt API behavior is tested against the fake
`LanguageModel` described above, **not against a real on-device model**. The real model's download,
output quality, image, video-frame and audio support, sampling modes, context sizes and exact error
shapes have not been exercised. Camera, microphone, frame sampling and speech synthesis run against
stand-ins in jsdom too. Check them in a supported Chrome before relying on them.
