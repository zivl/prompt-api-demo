import { fireEvent, screen, within } from '@testing-library/react'
import { installFakeLanguageModel } from '../../test/fakeLanguageModel'
import { restoreMediaStubs, stubCanvasContext } from '../../test/mediaStubs'
import { renderWithProviders } from '../../test/render'
import { ImagePage } from './ImagePage'

const imageFile = (name = 'cat.png') => new File(['fake-png'], name, { type: 'image/png' })

function lastMessageContent(fake: ReturnType<typeof installFakeLanguageModel>) {
  const [message] = fake.promptCalls.at(-1)?.input as LanguageModelMessage[]
  return message?.content
}

describe('ImagePage', () => {
  beforeEach(() => {
    // jsdom has no 2D canvas; the sketch pad draws on mount.
    stubCanvasContext()
  })
  afterEach(restoreMediaStubs)

  it('previews an uploaded image', async () => {
    installFakeLanguageModel()
    const { user } = renderWithProviders(<ImagePage />)
    await user.upload(screen.getByLabelText('Image file'), imageFile())

    const preview = screen.getByRole('img', { name: 'Preview of cat.png' })
    expect(preview.getAttribute('src')).toMatch(/^blob:/)
  })

  it('rejects files that are not images', async () => {
    installFakeLanguageModel()
    const { user } = renderWithProviders(<ImagePage />, {
      userEventOptions: { applyAccept: false },
    })
    await user.upload(
      screen.getByLabelText('Image file'),
      new File(['x'], 'notes.txt', { type: 'text/plain' }),
    )
    expect(screen.getByText(/"notes.txt" is not an image/)).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /Preview/ })).not.toBeInTheDocument()
  })

  it('prompts with text and image parts using matching expectedInputs', async () => {
    const fake = installFakeLanguageModel({ respond: () => 'A cat on a sofa.' })
    const { user } = renderWithProviders(<ImagePage />)
    const card = screen.getByRole('region', { name: 'Describe an image' })
    await user.upload(within(card).getByLabelText('Image file'), imageFile())

    const ask = within(card).getByRole('button', { name: 'Ask about the image' })
    await vi.waitFor(() => expect(ask).toBeEnabled())
    await user.click(ask)

    expect(await within(card).findByText('A cat on a sofa.')).toBeInTheDocument()
    expect(fake.createCalls[0]?.expectedInputs).toEqual([
      { type: 'text', languages: ['en'] },
      { type: 'image' },
    ])
    expect(lastMessageContent(fake)).toEqual([
      { type: 'text', value: 'Describe this image.' },
      { type: 'image', value: expect.any(File) as unknown },
    ])
    // The short-lived session is destroyed after the run.
    expect(fake.sessions[0]?.destroyed).toBe(true)
  })

  it('explains NotSupportedError in plain language', async () => {
    const fake = installFakeLanguageModel()
    fake.failNext('create', new DOMException('no image support', 'NotSupportedError'))
    const { user } = renderWithProviders(<ImagePage />)
    const card = screen.getByRole('region', { name: 'Describe an image' })
    await user.upload(within(card).getByLabelText('Image file'), imageFile())
    const ask = within(card).getByRole('button', { name: 'Ask about the image' })
    await vi.waitFor(() => expect(ask).toBeEnabled())
    await user.click(ask)
    expect(await within(card).findByText('Not supported with these options')).toBeInTheDocument()
  })

  it('accepts an image dropped on the drop zone', () => {
    installFakeLanguageModel()
    renderWithProviders(<ImagePage />)
    const zone = screen.getByRole('group', { name: 'Image file drop zone' })
    fireEvent.dragOver(zone)
    fireEvent.drop(zone, { dataTransfer: { files: [imageFile()] } })
    expect(screen.getByRole('img', { name: 'Preview of cat.png' })).toBeInTheDocument()
  })

  it('sends two labelled images in one message', async () => {
    const fake = installFakeLanguageModel({ respond: () => 'B has a hat.' })
    const { user } = renderWithProviders(<ImagePage />)
    const card = screen.getByRole('region', { name: 'Compare two images' })
    const compare = within(card).getByRole('button', { name: 'Compare the images' })

    await user.upload(within(card).getByLabelText('Image A file'), imageFile('a.png'))
    expect(compare).toBeDisabled()
    await user.upload(within(card).getByLabelText('Image B file'), imageFile('b.png'))
    await vi.waitFor(() => expect(compare).toBeEnabled())
    await user.click(compare)

    expect(await within(card).findByText('B has a hat.')).toBeInTheDocument()
    const content = lastMessageContent(fake) as LanguageModelMessageContent[]
    expect(content.map((part) => part.type)).toEqual(['text', 'text', 'image', 'text', 'image'])
    expect(content[1]).toEqual({ type: 'text', value: 'Image A:' })
    expect((content[2]?.value as File).name).toBe('a.png')
    expect((content[4]?.value as File).name).toBe('b.png')
  })

  it('sends the sketch canvas element itself', async () => {
    const fake = installFakeLanguageModel({ respond: () => 'A house.' })
    const { user } = renderWithProviders(<ImagePage />)
    const card = screen.getByRole('region', { name: 'Guess the sketch' })
    const guess = within(card).getByRole('button', { name: 'Guess the sketch' })
    expect(guess).toBeDisabled()

    await user.click(within(card).getByRole('button', { name: 'Draw an example' }))
    await vi.waitFor(() => expect(guess).toBeEnabled())
    await user.click(guess)

    expect(await within(card).findByText('A house.')).toBeInTheDocument()
    expect(lastMessageContent(fake)).toEqual([
      { type: 'text', value: 'What does this sketch show? Answer in one short sentence.' },
      { type: 'image', value: within(card).getByRole('img', { name: /Sketch canvas/ }) },
    ])

    await user.click(within(card).getByRole('button', { name: 'Clear' }))
    expect(guess).toBeDisabled()
  })

  it('starts a sketch on pointer down', async () => {
    installFakeLanguageModel()
    renderWithProviders(<ImagePage />)
    const card = screen.getByRole('region', { name: 'Guess the sketch' })
    const canvas = within(card).getByRole('img', { name: /Sketch canvas/ })
    fireEvent.pointerDown(canvas, { clientX: 10, clientY: 10 })
    fireEvent.pointerMove(canvas, { clientX: 40, clientY: 30 })
    fireEvent.pointerUp(canvas)
    const guess = within(card).getByRole('button', { name: 'Guess the sketch' })
    await vi.waitFor(() => expect(guess).toBeEnabled())
  })
})
