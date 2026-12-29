declare module 'claude-code' {
  interface PluginState {
    'theme-for-claude': {
      /** The theme shown now: its id, or `off`. */
      current: string
      /** Whether the list of themes is open. */
      isPicking: boolean
      /**
       * A change of theme on screen: `color` is the theme whose colors cover the
       * background, and `leaves` the one being covered, or empty once it is gone.
       */
      change: { color: string; leaves: string }
    }
  }
}
