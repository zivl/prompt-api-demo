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

export interface MultimodalSnippetInput {
  kind: 'image' | 'audio'
  options: LanguageModelCoreOptions
  prompt: string
}

export function multimodalSnippet({ kind, options, prompt }: MultimodalSnippetInput): string {
  const source =
    kind === 'image'
      ? 'const media = fileInput.files[0]; // a Blob (File); <img>, <canvas>, ImageBitmap also work'
      : 'const media = recordedBlob; // a Blob or ArrayBuffer (audio needs a GPU)'
  return `${FEATURE_DETECT}

const options = ${json(options)};
if ((await LanguageModel.availability(options)) === 'unavailable') {
  throw new Error('${kind} input is not supported on this device.');
}

${source}
const session = await LanguageModel.create(options);
try {
  const stream = session.promptStreaming([
    {
      role: 'user',
      content: [
        { type: 'text', value: ${quote(prompt)} },
        { type: '${kind}', value: media },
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
