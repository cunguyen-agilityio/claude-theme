declare module 'claude-code' {
  interface PluginState {
    'theme-for-claude': {
      /** The theme shown now: its id, or `off`. */
      current: string
      /** Whether the list of themes is open. */
      isPicking: boolean
    }
  }
}
