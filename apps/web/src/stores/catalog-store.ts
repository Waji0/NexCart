import { Store } from '@tanstack/react-store'

export type CatalogViewMode = 'grid' | 'list'

export interface CatalogUiState {
  viewMode: CatalogViewMode
}

export const catalogStore = new Store<CatalogUiState>({
  viewMode: 'grid',
})

export function setCatalogViewMode(viewMode: CatalogViewMode) {
  catalogStore.setState((prev) => ({ ...prev, viewMode }))
}
