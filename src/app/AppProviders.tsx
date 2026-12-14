import type { ReactNode } from 'react'
import type { ModelConfig } from '../api/promptApi'
import { ApiLogProvider } from '../context/ApiLogProvider'
import { PromptApiProvider } from '../context/PromptApiProvider'
import { AppThemeProvider } from '../theme/AppThemeProvider'

export interface AppProvidersProps {
  children: ReactNode
  initialConfig?: ModelConfig
}

export function AppProviders({ children, initialConfig }: AppProvidersProps) {
  return (
    <AppThemeProvider>
      <ApiLogProvider>
        <PromptApiProvider initialConfig={initialConfig}>{children}</PromptApiProvider>
      </ApiLogProvider>
    </AppThemeProvider>
  )
}
