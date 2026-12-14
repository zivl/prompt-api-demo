import { render, type RenderResult } from '@testing-library/react'
import userEvent, { type Options as UserEventOptions } from '@testing-library/user-event'
import type { ReactElement } from 'react'
import type { ModelConfig } from '../api/promptApi'
import { AppProviders } from '../app/AppProviders'

export interface RenderWithProvidersOptions {
  initialConfig?: ModelConfig
  userEventOptions?: UserEventOptions
}

/** Renders `ui` inside the theme, API log and Prompt API providers. */
export function renderWithProviders(
  ui: ReactElement,
  { initialConfig, userEventOptions }: RenderWithProvidersOptions = {},
): RenderResult & { user: ReturnType<typeof userEvent.setup> } {
  const user = userEvent.setup(userEventOptions)
  const result = render(<AppProviders initialConfig={initialConfig}>{ui}</AppProviders>)
  return { user, ...result }
}
