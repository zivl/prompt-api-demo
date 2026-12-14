import { screen, within } from '@testing-library/react'
import { installFakeLanguageModel } from '../../test/fakeLanguageModel'
import {
  fakeStream,
  restoreMediaStubs,
  stubMicrophone,
  stubSpeechSynthesis,
} from '../../test/mediaStubs'
import { renderWithProviders } from '../../test/render'
import { VOICE_SYSTEM_PROMPT, VOICE_TURN_TEXT } from './useVoiceConversation'
import { VoicePage } from './VoicePage'

const audioOnlyUnavailable = (options?: LanguageModelCoreOptions) =>
  options?.expectedInputs?.some((input) => input.type === 'audio') ? 'unavailable' : 'available'

describe('VoicePage', () => {
  afterEach(restoreMediaStubs)

  describe('voice assistant', () => {
    async function startConversation(user: ReturnType<typeof renderWithProviders>['user']) {
      const card = screen.getByRole('region', { name: 'Voice assistant' })
      const start = within(card).getByRole('button', { name: 'Start conversation' })
      await vi.waitFor(() => expect(start).toBeEnabled())
      await user.click(start)
      await within(card).findByRole('button', { name: 'End conversation' })
      return card
    }

    async function speakTurn(
      user: ReturnType<typeof renderWithProviders>['user'],
      card: HTMLElement,
    ) {
      await user.click(within(card).getByRole('button', { name: 'Record a message' }))
      await user.click(await within(card).findByRole('button', { name: 'Stop and send' }))
    }

    it('sends recordings as audio on one session and reads the reply aloud', async () => {
      stubMicrophone(() => Promise.resolve(fakeStream()))
      const speech = stubSpeechSynthesis()
      const replies = ['Hello there. How can I help?', 'Sure, it is sunny.']
      const fake = installFakeLanguageModel({ respond: () => replies.shift() ?? '' })
      const { user } = renderWithProviders(<VoicePage />)
      const card = await startConversation(user)

      expect(fake.createCalls[0]?.expectedInputs).toContainEqual({ type: 'audio' })
      expect(fake.createCalls[0]?.initialPrompts).toEqual([
        { role: 'system', content: VOICE_SYSTEM_PROMPT },
      ])

      await speakTurn(user, card)
      const log = within(card).getByRole('log', { name: 'Voice conversation' })
      expect(await within(log).findByText('Hello there. How can I help?')).toBeInTheDocument()
      expect(within(log).getByText(/Voice message, \d+ s/)).toBeInTheDocument()
      // The first sentence is spoken while streaming, the rest when the stream ends.
      expect(speech.spoken).toEqual(['Hello there.', 'How can I help?'])
      const [message] = fake.promptCalls[0]?.input as LanguageModelMessage[]
      expect(message?.content).toEqual([
        { type: 'text', value: VOICE_TURN_TEXT },
        { type: 'audio', value: expect.any(Blob) as unknown },
      ])

      // Recording again interrupts speech and continues the same session.
      await speakTurn(user, card)
      expect(await within(log).findByText('Sure, it is sunny.')).toBeInTheDocument()
      expect(speech.synth.cancel).toHaveBeenCalled()
      expect(fake.createCalls).toHaveLength(1)
      expect(fake.promptCalls.map((call) => call.session)).toEqual([
        fake.sessions[0],
        fake.sessions[0],
      ])

      await user.click(within(card).getByRole('button', { name: 'End conversation' }))
      expect(fake.sessions[0]?.destroyed).toBe(true)
      expect(within(log).queryByText('Sure, it is sunny.')).not.toBeInTheDocument()
    })

    it('stays silent when reading aloud is switched off', async () => {
      stubMicrophone(() => Promise.resolve(fakeStream()))
      const speech = stubSpeechSynthesis()
      installFakeLanguageModel({ respond: () => 'Quiet reply.' })
      const { user } = renderWithProviders(<VoicePage />)
      const card = await startConversation(user)

      await user.click(within(card).getByRole('switch', { name: 'Read replies aloud' }))
      await speakTurn(user, card)
      expect(await within(card).findByText('Quiet reply.')).toBeInTheDocument()
      expect(speech.spoken).toEqual([])
    })

    it('shows text only when the browser cannot speak', () => {
      stubMicrophone(() => Promise.resolve(fakeStream()))
      installFakeLanguageModel()
      renderWithProviders(<VoicePage />)
      const card = screen.getByRole('region', { name: 'Voice assistant' })
      expect(within(card).getByRole('switch', { name: 'Read replies aloud' })).toBeDisabled()
      expect(within(card).getByText(/no speech synthesis/)).toBeInTheDocument()
    })

    it('destroys the session when the page unmounts', async () => {
      stubMicrophone(() => Promise.resolve(fakeStream()))
      stubSpeechSynthesis()
      const fake = installFakeLanguageModel()
      const { user, unmount } = renderWithProviders(<VoicePage />)
      await startConversation(user)
      unmount()
      expect(fake.sessions[0]?.destroyed).toBe(true)
    })

    it('cannot start without audio support', async () => {
      stubSpeechSynthesis()
      installFakeLanguageModel({ availability: audioOnlyUnavailable })
      renderWithProviders(<VoicePage />)
      const card = screen.getByRole('region', { name: 'Voice assistant' })
      expect(await within(card).findByText('Availability: Unavailable')).toBeInTheDocument()
      expect(within(card).getByRole('button', { name: 'Start conversation' })).toBeDisabled()
      expect(screen.getByText(/Audio input requires a GPU/)).toBeInTheDocument()
    })
  })

  describe('transcription', () => {
    it('reports audio as unavailable without a GPU and keeps its run button disabled', async () => {
      installFakeLanguageModel({ availability: audioOnlyUnavailable })
      const { user } = renderWithProviders(<VoicePage />)
      const card = screen.getByRole('region', { name: 'Transcribe audio' })
      expect(await within(card).findByText('Availability: Unavailable')).toBeInTheDocument()

      await user.upload(
        within(card).getByLabelText('Audio file'),
        new File(['wav'], 'clip.wav', { type: 'audio/wav' }),
      )
      expect(within(card).getByLabelText('Preview of clip.wav')).toBeInTheDocument()
      expect(within(card).getByRole('button', { name: 'Ask about the audio' })).toBeDisabled()
    })

    it('sends an uploaded clip as an audio part', async () => {
      const fake = installFakeLanguageModel({ respond: () => 'Hello world.' })
      const { user } = renderWithProviders(<VoicePage />)
      const card = screen.getByRole('region', { name: 'Transcribe audio' })
      await user.upload(
        within(card).getByLabelText('Audio file'),
        new File(['wav'], 'clip.wav', { type: 'audio/wav' }),
      )
      const ask = within(card).getByRole('button', { name: 'Ask about the audio' })
      await vi.waitFor(() => expect(ask).toBeEnabled())
      await user.click(ask)
      expect(await within(card).findByText('Hello world.')).toBeInTheDocument()
      expect(fake.createCalls[0]?.expectedInputs).toContainEqual({ type: 'audio' })
    })

    it('records a clip, previews it and releases the microphone', async () => {
      const stopTrack = vi.fn()
      stubMicrophone(() => Promise.resolve(fakeStream(stopTrack)))
      installFakeLanguageModel()
      const { user } = renderWithProviders(<VoicePage />)
      const card = screen.getByRole('region', { name: 'Transcribe audio' })

      await user.click(within(card).getByRole('button', { name: 'Record from microphone' }))
      expect(await within(card).findByText('Recording…')).toBeInTheDocument()
      await user.click(within(card).getByRole('button', { name: 'Stop recording' }))

      expect(within(card).getByLabelText('Preview of microphone recording')).toBeInTheDocument()
      expect(stopTrack).toHaveBeenCalled()
    })

    it('explains a denied microphone permission', async () => {
      stubMicrophone(() => Promise.reject(new DOMException('denied', 'NotAllowedError')))
      installFakeLanguageModel()
      const { user } = renderWithProviders(<VoicePage />)
      const card = screen.getByRole('region', { name: 'Transcribe audio' })
      await user.click(within(card).getByRole('button', { name: 'Record from microphone' }))
      expect(await within(card).findByText(/Microphone access was denied/)).toBeInTheDocument()
    })
  })
})
