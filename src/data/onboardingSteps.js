// Streamlined, interactive-first guided tour shown from the welcome dialog
// ("I'm New Here") and the settings menu's Replay Tutorial button.
export const ONBOARDING_TUTORIAL_STEPS = [
  {
    title: "Click Any Whale Bubble",
    detail:
      "Start directly on the map: click any bubble to inspect its supply share, USD value, and 30-day activity. Double-click any bubble to focus on its wallet connections.",
    tip: "Hot warm-toned bubbles are dominant whales; cooler bubbles are smaller holders.",
    target: "map",
  },
  {
    title: "Inspect Wallet & Connections",
    detail:
      "From a selected wallet card, star it to your Watchlist, save a personal nickname, open its full transaction history, or trace its network connections.",
    tip: "Use 'Trace from Wallet' to pre-fill a path search starting from that address.",
    target: "selected-node",
  },
  {
    title: "Search & Switch Tokens",
    detail:
      "Use the top search bar for instant autocomplete by holder name or address, or click the active token pill in the bar below to switch between SOUL, KCAL, and other tokens.",
    tip: "Shortcut: press / to focus search or Ctrl+K for the Command Palette.",
    target: "search",
  },
  {
    title: "Trace, Compare & Watchlist",
    detail:
      "Open Trace Path to map transfers between two wallets, Compare to check concentration across tokens, or open Settings (gear icon) for themes and Focus Mode (F).",
    tip: "You can replay this 4-step guide anytime from Settings.",
    target: "trace",
  },
];
