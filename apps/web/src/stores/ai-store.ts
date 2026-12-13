import { Store } from '@tanstack/react-store'

export const aiStore = new Store<{
  isAssistantOpen: boolean
  sessionId: string | null
}>({
  isAssistantOpen: false,
  sessionId: null,
})

export function openAiAssistant() {
  aiStore.setState((prev) => ({ ...prev, isAssistantOpen: true }))
}

export function closeAiAssistant() {
  aiStore.setState((prev) => ({ ...prev, isAssistantOpen: false }))
}

export function toggleAiAssistant() {
  aiStore.setState((prev) => ({
    ...prev,
    isAssistantOpen: !prev.isAssistantOpen,
  }))
}

export function setAiSessionId(sessionId: string | null) {
  aiStore.setState((prev) => ({ ...prev, sessionId }))
}
