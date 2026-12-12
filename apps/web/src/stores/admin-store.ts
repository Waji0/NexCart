import { Store } from '@tanstack/react-store'

export const adminStore = new Store<{ commandPaletteOpen: boolean }>({
  commandPaletteOpen: false,
})

export function setCommandPaletteOpen(open: boolean) {
  adminStore.setState(() => ({ commandPaletteOpen: open }))
}

export function toggleCommandPalette() {
  adminStore.setState((prev) => ({
    commandPaletteOpen: !prev.commandPaletteOpen,
  }))
}
