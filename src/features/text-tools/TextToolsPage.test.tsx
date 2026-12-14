import { screen, within } from '@testing-library/react'
import { installFakeLanguageModel } from '../../test/fakeLanguageModel'
import { renderWithProviders } from '../../test/render'
import { JSON_EXPLAIN_SYSTEM_PROMPT } from './jsonExplain'
import { SPELLCHECK_SAMPLE, SPELLCHECK_SCHEMA } from './spellCheck'
import { TextToolsPage } from './TextToolsPage'

const CORRECTED = SPELLCHECK_SAMPLE.replace('Teh', 'The').replace('jumpd', 'jumped')

const spellResponse = (corrected = CORRECTED) =>
  JSON.stringify({
    corrected,
    corrections: [
      { original: 'Teh', suggestion: 'The', reason: 'Swapped letters' },
      { original: 'jumpd', suggestion: 'jumped', reason: 'Missing letter' },
    ],
  })

describe('TextToolsPage', () => {
  describe('spell checker', () => {
    async function check(user: ReturnType<typeof renderWithProviders>['user']) {
      const card = screen.getByRole('region', { name: 'Spell checker' })
      const button = within(card).getByRole('button', { name: 'Check spelling' })
      await vi.waitFor(() => expect(button).toBeEnabled())
      await user.click(button)
      return card
    }

    it('sends the schema as responseConstraint and shows the diff and corrections', async () => {
      const fake = installFakeLanguageModel({ respond: () => spellResponse() })
      const { user } = renderWithProviders(<TextToolsPage />)
      const card = await check(user)

      const diff = await within(card).findByRole('region', { name: 'Corrected text with changes' })
      expect(within(diff).getByText('Teh').tagName).toBe('DEL')
      expect(within(diff).getByText('The').tagName).toBe('INS')
      const list = within(card).getByRole('list', { name: 'Corrections' })
      expect(within(list).getByText('jumpd → jumped')).toBeInTheDocument()
      expect(within(list).getByText('Missing letter')).toBeInTheDocument()

      const call = fake.promptCalls[0]
      expect(call?.method).toBe('prompt')
      expect(call?.options?.responseConstraint).toEqual(SPELLCHECK_SCHEMA)
      expect(call?.input).toContain('English text')
      expect(fake.sessions[0]?.destroyed).toBe(true)

      await user.click(within(card).getByRole('button', { name: 'Apply corrections' }))
      expect(within(card).getByRole('textbox', { name: 'Text to check' })).toHaveValue(CORRECTED)
    })

    it('says so when nothing needs fixing', async () => {
      installFakeLanguageModel({
        respond: () => JSON.stringify({ corrected: SPELLCHECK_SAMPLE, corrections: [] }),
      })
      const { user } = renderWithProviders(<TextToolsPage />)
      const card = await check(user)
      expect(await within(card).findByText('No spelling mistakes found.')).toBeInTheDocument()
    })

    it('shows the raw response when it has the wrong shape', async () => {
      installFakeLanguageModel({ respond: () => '{"fixed": true}' })
      const { user } = renderWithProviders(<TextToolsPage />)
      const card = await check(user)
      expect(await within(card).findByText(/did not have the expected shape/)).toBeInTheDocument()
      expect(within(card).getByText('{"fixed": true}')).toBeInTheDocument()
    })

    it('blocks text over the length limit', async () => {
      installFakeLanguageModel()
      const { user } = renderWithProviders(<TextToolsPage />)
      const card = screen.getByRole('region', { name: 'Spell checker' })
      const field = within(card).getByRole('textbox', { name: 'Text to check' })
      await user.clear(field)
      await user.click(field)
      await user.paste('a'.repeat(4001))
      expect(within(card).getByText(/Too long/)).toBeInTheDocument()
      expect(within(card).getByRole('button', { name: 'Check spelling' })).toBeDisabled()
    })
  })

  describe('JSON explainer', () => {
    async function explain(user: ReturnType<typeof renderWithProviders>['user']) {
      const card = screen.getByRole('region', { name: 'What is this JSON?' })
      const button = within(card).getByRole('button', { name: 'Explain this JSON' })
      await vi.waitFor(() => expect(button).toBeEnabled())
      await user.click(button)
      return card
    }

    it('streams an explanation of minified JSON with a system prompt', async () => {
      const fake = installFakeLanguageModel({
        respond: () => 'Best guess: a GeoJSON Feature describing a point on a map.',
      })
      const { user } = renderWithProviders(<TextToolsPage />)
      const card = screen.getByRole('region', { name: 'What is this JSON?' })
      expect(within(card).getByText(/Valid JSON: an object with 3 keys/)).toBeInTheDocument()

      await explain(user)
      const output = within(card).getByRole('region', { name: 'Explanation' })
      expect(await within(output).findByText(/Best guess: a GeoJSON Feature/)).toBeInTheDocument()

      expect(fake.createCalls[0]?.initialPrompts).toEqual([
        { role: 'system', content: JSON_EXPLAIN_SYSTEM_PROMPT },
      ])
      const input = fake.promptCalls[0]?.input as string
      expect(input).toContain('{"type":"Feature","geometry":{"type":"Point"')
      expect(fake.promptCalls[0]?.method).toBe('promptStreaming')
    })

    it('loads samples', async () => {
      installFakeLanguageModel()
      const { user } = renderWithProviders(<TextToolsPage />)
      const card = screen.getByRole('region', { name: 'What is this JSON?' })
      await user.click(within(card).getByRole('button', { name: 'Project manifest' }))
      const field = within(card).getByRole<HTMLTextAreaElement>('textbox', { name: 'JSON' })
      expect(field.value).toContain('"devDependencies"')
    })

    it('still explains invalid JSON, best effort, with a warning', async () => {
      const fake = installFakeLanguageModel({ respond: () => 'Best guess: a partial user record.' })
      const { user } = renderWithProviders(<TextToolsPage />)
      const card = screen.getByRole('region', { name: 'What is this JSON?' })
      const field = within(card).getByRole('textbox', { name: 'JSON' })
      await user.clear(field)
      await user.click(field)
      await user.paste('{"name": "Ada", "email": ')
      expect(within(card).getByText(/Not valid JSON/)).toBeInTheDocument()

      await explain(user)
      expect(await within(card).findByText(/a partial user record/)).toBeInTheDocument()
      expect(fake.promptCalls[0]?.input).toContain('not valid JSON')
    })
  })
})
