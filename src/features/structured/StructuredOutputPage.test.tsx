import { screen, within } from '@testing-library/react'
import { installFakeLanguageModel } from '../../test/fakeLanguageModel'
import { renderWithProviders } from '../../test/render'
import { DEFAULT_PRESET } from './presets'
import { StructuredOutputPage } from './StructuredOutputPage'

function schemaField() {
  return screen.getByRole('textbox', { name: 'JSON Schema (responseConstraint)' })
}

describe('StructuredOutputPage', () => {
  it('blocks an invalid JSON schema', async () => {
    const fake = installFakeLanguageModel()
    const { user } = renderWithProviders(<StructuredOutputPage />)
    const run = screen.getByRole('button', { name: 'Run' })
    await vi.waitFor(() => expect(run).toBeEnabled())

    await user.clear(schemaField())
    await user.click(schemaField())
    await user.paste('{"type": "object",')
    expect(screen.getByText(/^Invalid JSON/)).toBeInTheDocument()
    expect(schemaField()).toHaveAttribute('aria-invalid', 'true')
    expect(run).toBeDisabled()
    expect(fake.createCalls).toHaveLength(0)
  })

  it('sends the schema as responseConstraint and shows the parsed result', async () => {
    const fake = installFakeLanguageModel({
      respond: () => '{"sentiment":"mixed","confidence":0.8}',
    })
    const { user } = renderWithProviders(<StructuredOutputPage />)
    const run = screen.getByRole('button', { name: 'Run' })
    await vi.waitFor(() => expect(run).toBeEnabled())

    await user.click(screen.getByRole('switch', { name: 'omitResponseConstraintInput' }))
    await user.click(run)

    const parsed = await screen.findByLabelText('Parsed result')
    expect(parsed).toHaveTextContent('"sentiment": "mixed"')
    expect(screen.getByLabelText('Raw response')).toHaveTextContent(
      '{"sentiment":"mixed","confidence":0.8}',
    )
    expect(fake.promptCalls[0]?.options).toMatchObject({
      responseConstraint: DEFAULT_PRESET.schema,
      omitResponseConstraintInput: true,
    })
    // Each run uses a short-lived session.
    expect(fake.sessions[0]?.destroyed).toBe(true)
  })

  it('surfaces responses that are not valid JSON', async () => {
    installFakeLanguageModel({ respond: () => 'definitely not json' })
    const { user } = renderWithProviders(<StructuredOutputPage />)
    const run = screen.getByRole('button', { name: 'Run' })
    await vi.waitFor(() => expect(run).toBeEnabled())
    await user.click(run)
    expect(await screen.findByText('Response is not valid JSON')).toBeInTheDocument()
  })

  it('switches presets and shows the equivalent code', async () => {
    installFakeLanguageModel()
    const { user } = renderWithProviders(<StructuredOutputPage />)

    await user.click(screen.getByRole('combobox', { name: /Preset/ }))
    await user.click(screen.getByRole('option', { name: 'Yes/no check' }))
    expect(schemaField()).toHaveValue('{\n  "type": "boolean"\n}')

    await user.click(screen.getByRole('button', { name: 'Copy equivalent code' }))
    const dialog = screen.getByRole('dialog', { name: 'Equivalent JavaScript' })
    expect(within(dialog).getByLabelText('Equivalent JavaScript')).toHaveTextContent(
      'responseConstraint: schema',
    )
    await user.click(within(dialog).getByRole('button', { name: 'Copy' }))
    expect(await screen.findByText('Code copied to the clipboard')).toBeInTheDocument()
    await expect(navigator.clipboard.readText()).resolves.toContain('session.prompt(')
  })
})
