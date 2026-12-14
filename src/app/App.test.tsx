import { screen, within } from '@testing-library/react'
import { installFakeLanguageModel } from '../test/fakeLanguageModel'
import { renderWithProviders } from '../test/render'
import { App } from './App'

describe('App', () => {
  it('explains the requirements and disables demos when the API is missing', async () => {
    const { user } = renderWithProviders(<App />)

    expect(screen.getByText('The Prompt API is not available in this browser')).toBeInTheDocument()
    expect(screen.getByText('This browser does not expose the Prompt API')).toBeInTheDocument()
    expect(screen.getByText('chrome://on-device-internals')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /start session/i })).toBeDisabled()

    await user.click(screen.getByRole('link', { name: 'Chat' }))
    const chat = await screen.findByRole('region', { name: 'Chat' })
    expect(within(chat).getByText('Demo disabled')).toBeInTheDocument()
    expect(within(chat).getByRole('textbox', { name: 'Message' })).toBeDisabled()
    expect(within(chat).getByRole('button', { name: 'Send' })).toBeDisabled()
  })

  it('toggles between light and dark themes', async () => {
    const { user } = renderWithProviders(<App />)
    const toggle = screen.getByRole('button', { name: 'Switch to dark theme' })

    await user.click(toggle)
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeInTheDocument()
    expect(document.documentElement).toHaveClass('dark')

    await user.click(screen.getByRole('button', { name: 'Switch to light theme' }))
    expect(screen.getByRole('button', { name: 'Switch to dark theme' })).toBeInTheDocument()
    expect(document.documentElement).toHaveClass('light')
  })

  it('navigates between sections and marks the current one', async () => {
    installFakeLanguageModel()
    const { user } = renderWithProviders(<App />)
    expect(screen.getByRole('link', { name: 'Status & setup' })).toHaveAttribute(
      'aria-current',
      'page',
    )

    await user.click(screen.getByRole('link', { name: 'Structured output' }))
    const heading = await screen.findByRole('heading', { name: 'Structured output' })
    expect(heading).toBeVisible()
    await vi.waitFor(() => expect(heading).toHaveFocus())
    expect(screen.getByRole('link', { name: 'Structured output' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.queryByRole('heading', { name: 'Status & setup' })).not.toBeInTheDocument()
  })

  it('groups the media demos under Multimodal and keeps old #multimodal links working', async () => {
    installFakeLanguageModel()
    window.location.hash = '#multimodal'
    renderWithProviders(<App />)
    const nav = screen.getAllByRole('navigation')[0] as HTMLElement
    expect(within(nav).getByText('Multimodal')).toBeInTheDocument()
    for (const name of ['Image', 'Video', 'Voice']) {
      expect(within(nav).getByRole('link', { name })).toHaveAttribute(
        'href',
        `#${name.toLowerCase()}`,
      )
    }
    expect(await screen.findByRole('heading', { name: 'Image', level: 1 })).toBeVisible()
  })

  it('logs API calls in the collapsible API log', async () => {
    installFakeLanguageModel({ availability: 'downloadable' })
    const { user } = renderWithProviders(<App />)
    await screen.findAllByText('Availability: Downloadable')

    await user.click(screen.getByRole('button', { name: /api & event log/i }))
    const table = screen.getByRole('table', { name: 'Prompt API calls' })
    expect(within(table).getAllByText('LanguageModel.availability').length).toBeGreaterThan(0)
    expect(within(table).getAllByText('inputs=text[en] outputs=text[en]').length).toBeGreaterThan(0)

    await user.click(screen.getByRole('button', { name: 'Clear log' }))
    expect(screen.getByText('No calls yet.')).toBeInTheDocument()
  })
})
