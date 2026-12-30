declare module 'claude-code' {
  interface PluginState {
    'theme-for-claude': {
      /** The theme shown now: its id, or `off`. */
      current: string
      /** Whether the list of themes is open. */
      isPicking: boolean
      /**
       * A change of theme on screen: `leaves` is the theme being covered,
       * `color` the one whose color covers it, and `opened` the one whose color the
       * scene on screen opened from. Each is empty when there is none.
       */
      change: { leaves: string; color: string; opened: string }
    }
  }
}
