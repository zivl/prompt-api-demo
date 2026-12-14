import { act, screen, within } from '@testing-library/react'
import { StatusBanner } from '../../components/StatusBanner'
import { installFakeLanguageModel } from '../../test/fakeLanguageModel'
import { renderWithProviders } from '../../test/render'
import { StatusPage } from './StatusPage'

function renderStatus() {
  return renderWithProviders(
    <>
      <StatusBanner />
      <StatusPage />
    </>,
  )
}

async function enabledButton(container: HTMLElement, name: string) {
  const button = await within(container).findByRole('button', { name })
  await vi.waitFor(() => expect(button).toBeEnabled())
  return button
}

function availabilityCard() {
  return screen
    .getByRole('heading', { name: 'Model availability' })
    .closest('.MuiCard-root') as HTMLElement
}

describe('StatusPage', () => {
  it('downloads the model with progress, then shows the session', async () => {
    const fake = installFakeLanguageModel({ availability: 'downloadable', manualDownload: true })
    const { user } = renderStatus()
    const card = availabilityCard()

    const start = await within(card).findByRole('button', {
      name: 'Enable model (download) & start session',
    })
    await user.click(start)
    expect(within(card).getByText('Starting session…')).toBeInTheDocument()

    act(() => fake.emitDownloadProgress(0.42))
    expect(within(card).getByText('Downloading model: 42%')).toBeInTheDocument()
    expect(
      within(card).getByRole('progressbar', { name: 'Model download progress' }),
    ).toHaveAttribute('aria-valuenow', '42')

    act(() => fake.emitDownloadProgress(1))
    expect(within(card).getByText('Download complete. Loading the model…')).toBeInTheDocument()

    await act(async () => {
      fake.completeDownload()
      await Promise.resolve()
    })
    expect(await screen.findByRole('button', { name: 'Destroy session' })).toBeInTheDocument()
    expect(screen.getByText('Session active')).toBeInTheDocument()
    expect(await within(card).findByText('Availability: Available')).toBeInTheDocument()
    expect(screen.getAllByRole('progressbar', { name: 'Context usage' }).length).toBeGreaterThan(0)
  })

  it('destroys the session', async () => {
    const fake = installFakeLanguageModel()
    const { user } = renderStatus()
    await user.click(await enabledButton(availabilityCard(), 'Start session'))
    await user.click(await screen.findByRole('button', { name: 'Destroy session' }))
    expect(fake.sessions[0]?.destroyed).toBe(true)
    expect(screen.getByText(/No active session/)).toBeInTheDocument()
  })

  it('re-runs availability() when the options change', async () => {
    const fake = installFakeLanguageModel({
      availability: (options) =>
        options?.expectedInputs?.some((input) => input.type === 'audio')
          ? 'unavailable'
          : 'available',
    })
    const { user } = renderStatus()
    const card = availabilityCard()
    await within(card).findByText('Availability: Available')

    await user.click(screen.getByRole('checkbox', { name: 'audio' }))
    expect(await within(card).findByText('Availability: Unavailable')).toBeInTheDocument()
    expect(fake.availabilityCalls.at(-1)?.expectedInputs).toEqual([
      { type: 'text', languages: ['en'] },
      { type: 'audio' },
    ])
    expect(within(card).getByRole('button', { name: 'Start session' })).toBeDisabled()

    await user.click(screen.getByRole('combobox', { name: /Language \(inputs and output\)/ }))
    await user.click(screen.getByRole('option', { name: 'Japanese (ja)' }))
    await within(card).findByText('Availability: Unavailable')
    expect(fake.availabilityCalls.at(-1)?.expectedOutputs).toEqual([
      { type: 'text', languages: ['ja'] },
    ])
  })

  it('disables the sampling mode select when the origin trial is off', async () => {
    installFakeLanguageModel({ samplingModeSupported: false })
    renderStatus()
    const select = await screen.findByRole('combobox', { name: /Sampling mode/ })
    expect(select).toHaveAttribute('aria-disabled', 'true')
    expect(
      screen.getByText('Not available: needs the Sampling Parameters origin trial'),
    ).toBeInTheDocument()
  })

  it('passes the chosen sampling mode to create() when supported', async () => {
    const fake = installFakeLanguageModel({ samplingModeSupported: true })
    const { user } = renderStatus()
    await user.click(await screen.findByRole('combobox', { name: /Sampling mode/ }))
    await user.click(screen.getByRole('option', { name: 'most-creative' }))
    await user.click(await enabledButton(availabilityCard(), 'Start session'))
    await screen.findByRole('button', { name: 'Destroy session' })
    expect(fake.createCalls[0]?.samplingMode).toBe('most-creative')
    expect(screen.getAllByText('most-creative').length).toBeGreaterThan(0)
  })

  it('shows a readable error when create() fails', async () => {
    const fake = installFakeLanguageModel()
    fake.failNext('create', new DOMException('unsupported', 'NotSupportedError'))
    const { user } = renderStatus()
    await user.click(await enabledButton(availabilityCard(), 'Start session'))
    expect(await screen.findByText('Not supported with these options')).toBeInTheDocument()
  })
})
