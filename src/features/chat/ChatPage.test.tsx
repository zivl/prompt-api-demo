import { act, screen, waitFor, within } from '@testing-library/react'
import { installFakeLanguageModel } from '../../test/fakeLanguageModel'
import { renderWithProviders } from '../../test/render'
import { ChatPage } from './ChatPage'

async function startChat(options: Parameters<typeof installFakeLanguageModel>[0] = {}) {
  const fake = installFakeLanguageModel({
    respond: () => 'Hello there friend',
    manualStreaming: true,
    ...options,
  })
  const view = renderWithProviders(<ChatPage />)
  await view.user.click(await screen.findByRole('button', { name: 'Start session' }))
  const input = screen.getByRole('textbox', { name: 'Message' })
  await vi.waitFor(() => expect(input).toBeEnabled())
  return { fake, input, ...view }
}

describe('ChatPage', () => {
  it('renders streamed chunks as they arrive', async () => {
    const { fake, user, input } = await startChat()
    await user.type(input, 'Hi{Enter}')

    const log = screen.getByRole('log', { name: 'Conversation' })
    expect(within(log).getByText('Hi')).toBeInTheDocument()

    act(() => fake.releaseChunks(1))
    expect(await within(log).findByText('Hello')).toBeInTheDocument()
    expect(within(log).getByText(/writing/)).toBeInTheDocument()

    act(() => fake.releaseChunks(2))
    // The streaming bubble is replaced by the committed message once the stream ends.
    await waitFor(() => expect(within(log).queryByText(/writing/)).not.toBeInTheDocument())
    expect(within(log).getByText('Hello there friend')).toBeInTheDocument()
    expect(fake.promptCalls[0]).toMatchObject({ method: 'promptStreaming', input: 'Hi' })
  })

  it('stops a reply with the Stop button', async () => {
    const { fake, user, input } = await startChat()
    await user.type(input, 'Hi{Enter}')
    act(() => fake.releaseChunks(1))
    const log = screen.getByRole('log', { name: 'Conversation' })
    await within(log).findByText('Hello')

    await user.click(screen.getByRole('button', { name: 'Stop' }))
    expect(await within(log).findByText(/stopped/)).toBeInTheDocument()
    expect(fake.promptCalls[0]?.options?.signal?.aborted).toBe(true)

    act(() => fake.releaseChunks(5))
    expect(within(log).queryByText(/friend/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument()
  })

  it('prefills the reply with a prefix assistant message', async () => {
    const { fake, user, input } = await startChat({
      respond: () => ' Be kind.',
      manualStreaming: false,
    })
    await user.click(screen.getByRole('switch', { name: 'Prefill the reply' }))
    const prefill = screen.getByRole('textbox', { name: 'Prefill text' })
    await user.clear(prefill)
    await user.type(prefill, 'Rule one:')

    await user.type(input, 'Give me a rule{Enter}')
    const log = screen.getByRole('log', { name: 'Conversation' })
    expect(await within(log).findByText('Rule one: Be kind.')).toBeInTheDocument()
    expect(fake.promptCalls[0]?.input).toEqual([
      { role: 'user', content: 'Give me a rule' },
      { role: 'assistant', content: 'Rule one:', prefix: true },
    ])
  })

  it('applies an edited system prompt through initialPrompts', async () => {
    const { fake, user } = await startChat()
    const systemPrompt = screen.getByRole('textbox', { name: 'System prompt' })
    await user.clear(systemPrompt)
    await user.type(systemPrompt, 'Answer like a pirate.')
    await user.click(screen.getByRole('button', { name: 'Apply & restart session' }))

    await vi.waitFor(() => expect(fake.createCalls).toHaveLength(2))
    expect(fake.createCalls[1]?.initialPrompts).toEqual([
      { role: 'system', content: 'Answer like a pirate.' },
    ])
    expect(fake.sessions[0]?.destroyed).toBe(true)
  })

  it('shows QuotaExceededError details when a message cannot fit', async () => {
    const { user, input } = await startChat({ contextWindow: 3, manualStreaming: false })
    await user.type(input, 'one two three four five{Enter}')
    expect(await screen.findByText('Prompt too large for the context window')).toBeInTheDocument()
    expect(screen.getByText('5 tokens')).toBeInTheDocument()
    expect(screen.getByText('3 tokens')).toBeInTheDocument()
  })
})
