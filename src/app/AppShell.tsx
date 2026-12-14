import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined'
import MenuRounded from '@mui/icons-material/MenuRounded'
import AppBar from '@mui/material/AppBar'
import Box from '@mui/material/Box'
import Drawer from '@mui/material/Drawer'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import ListSubheader from '@mui/material/ListSubheader'
import Toolbar from '@mui/material/Toolbar'
import Typography from '@mui/material/Typography'
import { Fragment, useState, type ReactNode } from 'react'
import { ThemeToggle } from '../theme/ThemeToggle'
import { SECTIONS, type SectionId } from './sections'

const DRAWER_WIDTH = 248

interface NavListProps {
  current: SectionId
  onNavigate: () => void
}

function NavList({ current, onNavigate }: NavListProps) {
  return (
    <>
      <Toolbar />
      <List>
        {SECTIONS.map(({ id, label, icon: Icon, group }, index) => (
          <Fragment key={id}>
            {group && SECTIONS[index - 1]?.group !== group && (
              <ListSubheader disableSticky sx={{ lineHeight: 2.5, bgcolor: 'transparent' }}>
                {group}
              </ListSubheader>
            )}
            <ListItemButton
              component="a"
              href={`#${id}`}
              selected={id === current}
              aria-current={id === current ? 'page' : undefined}
              onClick={onNavigate}
              sx={group ? { pl: 3 } : undefined}
            >
              <ListItemIcon>
                <Icon />
              </ListItemIcon>
              <ListItemText primary={label} />
            </ListItemButton>
          </Fragment>
        ))}
      </List>
    </>
  )
}

export interface AppShellProps {
  section: SectionId
  children: ReactNode
}

/** AppBar plus a drawer that is permanent on desktop and temporary on mobile. */
export function AppShell({ section, children }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const closeMobile = () => setMobileOpen(false)

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <AppBar position="fixed" sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }}>
        <Toolbar>
          <IconButton
            color="inherit"
            edge="start"
            aria-label="Open navigation"
            onClick={() => setMobileOpen(true)}
            sx={{ mr: 1, display: { md: 'none' } }}
          >
            <MenuRounded />
          </IconButton>
          <AutoAwesomeOutlined sx={{ mr: 1 }} aria-hidden />
          <Typography variant="h6" component="p" noWrap sx={{ flexGrow: 1 }}>
            Prompt API Playground
          </Typography>
          <ThemeToggle />
        </Toolbar>
      </AppBar>

      <Box
        component="nav"
        aria-label="Sections"
        sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={closeMobile}
          sx={{
            display: { xs: 'block', md: 'none' },
            '& .MuiDrawer-paper': { width: DRAWER_WIDTH },
          }}
        >
          <NavList current={section} onNavigate={closeMobile} />
        </Drawer>
        <Drawer
          variant="permanent"
          open
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' },
          }}
        >
          <NavList current={section} onNavigate={closeMobile} />
        </Drawer>
      </Box>

      <Box component="main" sx={{ flexGrow: 1, minWidth: 0, px: { xs: 2, md: 4 }, pb: 4 }}>
        <Toolbar />
        <Box sx={{ maxWidth: 1200, mx: 'auto', pt: 3 }}>{children}</Box>
      </Box>
    </Box>
  )
}
