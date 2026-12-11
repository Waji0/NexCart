import { useEffect } from 'react'
import { useStore } from '@tanstack/react-store'
import { Moon, Sun } from 'lucide-react'
import { Button } from '@nexcart/ui'
import { initTheme, toggleTheme, uiStore } from '../../stores/ui-store'

export function ThemeToggle() {
  const theme = useStore(uiStore, (state) => state.theme)

  useEffect(() => {
    initTheme()
  }, [])

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="relative"
      onClick={toggleTheme}
      aria-label={`Switch theme (current: ${theme})`}
      title="Toggle dark mode"
    >
      <Sun className="h-4 w-4 rotate-0 scale-100 transition-transform dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-transform dark:rotate-0 dark:scale-100" />
    </Button>
  )
}
