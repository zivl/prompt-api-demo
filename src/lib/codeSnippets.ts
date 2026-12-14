/**
 * Plain JavaScript equivalents of what each demo runs, for the
 * "Copy equivalent code" buttons. Generated from the live options so the
 * snippet matches the last configuration the person used.
 */

function json(value: unknown, indentLevel = 0): string {
  const pad = ' '.repeat(indentLevel)
  return JSON.stringify(value, null, 2).replace(/\n/g, `\n${pad}`)
}

function quote(text: string): string {
  return JSON.stringify(text)
}

const FEATURE_DETECT = `if (!('LanguageModel' in self)) {
  throw new Error('The Prompt API is not available in this browser.');
}`

export function availabilitySnippet(options: LanguageModelCoreOptions): string {
  return `${FEATURE_DETECT}

// Pass the same options you will give to create() and prompt().
const options = ${json(options)};
const availability = await LanguageModel.availability(options);
// 'unavailable' | 'downloadable' | 'downloading' | 'available'
console.log(availability);`
}

export function createSessionSnippet(
  options: LanguageModelCoreOptions,
  systemPrompt: string,
): string {
  return `${availabilitySnippet(options)}

// Call create() from a click handler: the first call downloads the model
// and needs user activation.
button.addEventListener('click', async () => {
  const session = await LanguageModel.create({
    ...options,
    initialPrompts: [{ role: 'system', content: ${quote(systemPrompt)} }],
    monitor(m) {
      m.addEventListener('downloadprogress', (e) => {
        console.log(\`Downloaded \${Math.round(e.loaded * 100)}%\`);
      });
    },
  });
  console.log(\`\${session.contextUsage} / \${session.contextWindow} tokens\`);
});`
}

export interface ChatSnippetInput {
  options: LanguageModelCoreOptions
  systemPrompt: string
  prefill: string | null
}

export function chatSnippet({ options, systemPrompt, prefill }: ChatSnippetInput): string {
  const input =
    prefill === null
      ? 'userText'
      : `[
    { role: 'user', content: userText },
    // The model continues from this text instead of starting fresh.
    { role: 'assistant', content: ${quote(prefill)}, prefix: true },
  ]`
  return `${FEATURE_DETECT}

const session = await LanguageModel.create({
  ...${json(options)},
  initialPrompts: [{ role: 'system', content: ${quote(systemPrompt)} }],
});

const controller = new AbortController();
stopButton.onclick = () => controller.abort();

const stream = session.promptStreaming(
  ${input},
  { signal: controller.signal },
);
let reply = ${prefill === null ? "''" : quote(prefill)};
for await (const chunk of stream) {
  reply += chunk; // each chunk is new text
  output.textContent = reply;
}`
}

export interface StructuredSnippetInput {
  options: LanguageModelCoreOptions
  prompt: string
  schemaText: string
  omitResponseConstraintInput: boolean
}

export function structuredSnippet({
  options,
  prompt,
  schemaText,
  omitResponseConstraintInput,
}: StructuredSnippetInput): string {
  return `${FEATURE_DETECT}

const schema = ${schemaText.trim()};

const session = await LanguageModel.create(${json(options)});
const result = await session.prompt(${quote(prompt)}, {
  responseConstraint: schema,
  omitResponseConstraintInput: ${String(omitResponseConstraintInput)},
});
console.log(JSON.parse(result));
session.destroy();`
}

export interface OneShotStreamSnippetInput {
  options: LanguageModelCoreOptions
  systemPrompt: string
  prompt: string
}

/** A short-lived session with a system prompt that streams one reply. */
export function oneShotStreamSnippet({
  options,
  systemPrompt,
  prompt,
}: OneShotStreamSnippetInput): string {
  return `${FEATURE_DETECT}

const session = await LanguageModel.create({
  ...${json(options)},
  initialPrompts: [{ role: 'system', content: ${quote(systemPrompt)} }],
});
try {
  const stream = session.promptStreaming(${quote(prompt)});
  for await (const chunk of stream) output.textContent += chunk;
} finally {
  session.destroy();
}`
}

export interface GenerativeUiSnippetInput {
  options: LanguageModelCoreOptions
  systemPrompt: string
  prompt: string
  csp: string
}

/** Streams model-written HTML into a sandboxed iframe that cannot run scripts or fetch. */
export function generativeUiSnippet({
  options,
  systemPrompt,
  prompt,
  csp,
}: GenerativeUiSnippetInput): string {
  return `${FEATURE_DETECT}

const session = await LanguageModel.create({
  ...${json(options)},
  initialPrompts: [{ role: 'system', content: ${quote(systemPrompt)} }],
});

// Generated HTML is untrusted: show it only in a sandboxed iframe.
// An empty sandbox blocks scripts, forms, popups and same-origin access,
// and the CSP blocks every network request.
const frame = document.createElement('iframe');
frame.sandbox = '';
frame.title = 'Generated preview';
document.body.append(frame);

const csp = ${quote(csp)};
const render = (html) => {
  frame.srcdoc = \`<meta http-equiv="Content-Security-Policy" content="\${csp}">\` + html;
};

let html = '';
try {
  for await (const chunk of session.promptStreaming(${quote(prompt)})) {
    html += chunk;
    render(html); // throttle this in real apps
  }
} finally {
  session.destroy();
}`
}

export interface MediaPromptSnippetInput {
  options: LanguageModelCoreOptions
  prompt: string
  /** Statements that obtain the media. */
  setup: string
  /** JavaScript expressions for the content parts after the text prompt. */
  parts: string[]
}

/** One streamed user message with a text part followed by media parts. */
export function mediaPromptSnippet({
  options,
  prompt,
  setup,
  parts,
}: MediaPromptSnippetInput): string {
  const content = [`{ type: 'text', value: ${quote(prompt)} }`, ...parts]
    .map((part) => `        ${part},`)
    .join('\n')
  return `${FEATURE_DETECT}

const options = ${json(options)};
if ((await LanguageModel.availability(options)) === 'unavailable') {
  throw new Error('These inputs are not supported on this device.');
}

${setup.trim()}
const session = await LanguageModel.create(options);
try {
  const stream = session.promptStreaming([
    {
      role: 'user',
      content: [
${content}
      ],
    },
  ]);
  for await (const chunk of stream) output.textContent += chunk;
} catch (error) {
  if (error.name === 'NotSupportedError') console.warn('Unsupported input on this device');
  else throw error;
} finally {
  session.destroy();
}`
}

export interface MultimodalSnippetInput {
  kind: 'image' | 'audio'
  options: LanguageModelCoreOptions
  prompt: string
}

export function multimodalSnippet({ kind, options, prompt }: MultimodalSnippetInput): string {
  return mediaPromptSnippet({
    options,
    prompt,
    setup:
      kind === 'image'
        ? 'const media = fileInput.files[0]; // a Blob (File); <img>, <canvas>, ImageBitmap also work'
        : 'const media = recordedBlob; // a Blob or ArrayBuffer (audio needs a GPU)',
    parts: [`{ type: '${kind}', value: media }`],
  })
}

export interface VoiceSnippetInput {
  options: LanguageModelCoreOptions
  systemPrompt: string
  lang: string
}

/** Record a voice message, send it as audio, and read the streamed reply aloud. */
export function voiceAssistantSnippet({ options, systemPrompt, lang }: VoiceSnippetInput): string {
  return `${FEATURE_DETECT}

const session = await LanguageModel.create({
  ...${json(options)},
  initialPrompts: [{ role: 'system', content: ${quote(systemPrompt)} }],
});

// Record a voice message (audio input needs a GPU).
const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
const recorder = new MediaRecorder(mic);
const chunks = [];
recorder.ondataavailable = (event) => chunks.push(event.data);
recorder.start();
await new Promise((resolve) => {
  stopButton.onclick = () => {
    recorder.onstop = resolve;
    recorder.stop();
  };
});
mic.getTracks().forEach((track) => track.stop());
const voiceMessage = new Blob(chunks, { type: recorder.mimeType });

// Send it, and speak each finished sentence while the reply streams in.
let reply = '';
let spoken = 0;
const stream = session.promptStreaming([
  {
    role: 'user',
    content: [
      { type: 'text', value: 'Voice message:' },
      { type: 'audio', value: voiceMessage },
    ],
  },
]);
for await (const chunk of stream) {
  reply += chunk;
  const end = Math.max(reply.lastIndexOf('. '), reply.lastIndexOf('? '), reply.lastIndexOf('! '));
  if (end >= spoken) {
    speak(reply.slice(spoken, end + 1));
    spoken = end + 2;
  }
}
speak(reply.slice(spoken));

function speak(text) {
  if (!text.trim()) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = ${quote(lang)};
  speechSynthesis.speak(utterance);
}`
}

export function sessionLabSnippet(options: LanguageModelCoreOptions, systemPrompt: string): string {
  return `${FEATURE_DETECT}

const session = await LanguageModel.create({
  ...${json(options)},
  initialPrompts: [{ role: 'system', content: ${quote(systemPrompt)} }],
});
session.addEventListener('contextoverflow', () => {
  console.log('Older turns were dropped (the system prompt is kept).');
});

// Add context without asking for a response.
await session.append([{ role: 'user', content: 'Context: my name is Ada.' }]);

// Fork the conversation: the clone continues independently.
const clone = await session.clone();

// Check the cost before sending.
const text = 'What is my name?';
const needed = await session.measureContextUsage(text);
console.log(\`Needs \${needed} tokens; \${session.contextUsage} / \${session.contextWindow} used\`);

try {
  console.log(await session.prompt(text));
} catch (error) {
  if (error.name === 'QuotaExceededError') {
    console.log(\`Requested \${error.requested} tokens, window is \${error.contextWindow}\`);
  } else throw error;
}

// Save and restore through initialPrompts.
localStorage.setItem('conversation', JSON.stringify(history));
const restored = await LanguageModel.create({
  initialPrompts: JSON.parse(localStorage.getItem('conversation')),
});`
}
