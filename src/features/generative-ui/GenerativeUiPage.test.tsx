import { fireEvent, screen } from '@testing-library/react'
import { installFakeLanguageModel } from '../../test/fakeLanguageModel'
import { renderWithProviders } from '../../test/render'
import { GENERATIVE_UI_SYSTEM_PROMPT } from './generativeUi'
import { GenerativeUiPage } from './GenerativeUiPage'

const CARD = '<style>.card{color:#123}</style><article class="card"><h1>✈️ TLV → LIS</h1></article>'

async function generate(user: ReturnType<typeof renderWithProviders>['user']) {
  const button = screen.getByRole('button', { name: 'Generate UI' })
  await vi.waitFor(() => expect(button).toBeEnabled())
  await user.click(button)
}

function previewFrame() {
  return screen.findByTitle('Generated preview')
}

describe('GenerativeUiPage', () => {
  it('streams the card into a sandboxed iframe', async () => {
    const fake = installFakeLanguageModel({ respond: () => `\`\`\`html\n${CARD}\n\`\`\`` })
    const { user } = renderWithProviders(<GenerativeUiPage />)
    await generate(user)

    const frame = await previewFrame()
    await vi.waitFor(() => expect(frame.getAttribute('srcdoc')).toContain(CARD))
    // An empty sandbox: no scripts, forms, popups or same-origin access.
    expect(frame).toHaveAttribute('sandbox', '')
    expect(frame.getAttribute('srcdoc')).toContain("default-src 'none'")

    expect(fake.createCalls[0]?.initialPrompts).toEqual([
      { role: 'system', content: GENERATIVE_UI_SYSTEM_PROMPT },
    ])
    const input = fake.promptCalls[0]?.input as string
    expect(input).toContain('"bookingReference":"K7Q2ZP"')
    expect(fake.sessions[0]?.destroyed).toBe(true)
  })

  it('shows the generated HTML without fences on the HTML tab', async () => {
    installFakeLanguageModel({ respond: () => `Sure!\n${CARD}` })
    const { user } = renderWithProviders(<GenerativeUiPage />)
    await generate(user)
    await previewFrame()

    await user.click(screen.getByRole('tab', { name: 'HTML' }))
    await vi.waitFor(() =>
      expect(screen.getByLabelText('Generated HTML')).toHaveTextContent(CARD.replace(/\s+/g, ' ')),
    )
    expect(screen.getByLabelText('Generated HTML')).not.toHaveTextContent('Sure!')
  })

  it('passes the chosen style and extra instructions', async () => {
    const fake = installFakeLanguageModel({ respond: () => CARD })
    const { user } = renderWithProviders(<GenerativeUiPage />)
    await user.click(screen.getByRole('button', { name: 'Party' }))
    await user.click(screen.getByRole('combobox', { name: /Visual style/ }))
    await user.click(screen.getByRole('option', { name: 'Dark' }))
    await user.type(
      screen.getByRole('textbox', { name: /Extra instructions/ }),
      'Show the RSVP count',
    )
    await generate(user)
    await previewFrame()

    const input = fake.promptCalls[0]?.input as string
    expect(input).toContain('"event":"Rooftop Summer Party"')
    expect(input).toContain('Visual style: dark background')
    expect(input).toContain('Extra instructions: Show the RSVP count')
  })

  it('loads an uploaded JSON file', async () => {
    installFakeLanguageModel()
    const { user } = renderWithProviders(<GenerativeUiPage />)
    await user.upload(
      screen.getByLabelText('JSON data file'),
      new File(['{"concert":"Jazz night","seats":40}'], 'event.json', {
        type: 'application/json',
      }),
    )
    await vi.waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'JSON data' })).toHaveValue(
        '{"concert":"Jazz night","seats":40}',
      ),
    )
    expect(screen.getByText(/Valid JSON, 35 characters minified/)).toBeInTheDocument()
  })

  it('blocks invalid JSON', async () => {
    installFakeLanguageModel()
    renderWithProviders(<GenerativeUiPage />)
    fireEvent.change(screen.getByRole('textbox', { name: 'JSON data' }), {
      target: { value: '{"broken": ' },
    })
    expect(screen.getByText(/Not valid JSON/)).toBeInTheDocument()
    await vi.waitFor(() =>
      expect(screen.getByRole('button', { name: 'Generate UI' })).toBeDisabled(),
    )
  })

  it('warns when the model replies without HTML', async () => {
    installFakeLanguageModel({ respond: () => 'I cannot do that.' })
    const { user } = renderWithProviders(<GenerativeUiPage />)
    await generate(user)
    expect(await screen.findByText(/replied without HTML/)).toBeInTheDocument()
    expect(screen.queryByTitle('Generated preview')).not.toBeInTheDocument()
  })
})
