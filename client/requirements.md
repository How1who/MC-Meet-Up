## Packages
(none needed)

## Notes
Tailwind Config - extend fontFamily:
fontFamily: {
  display: ["'Press Start 2P'", "cursive"],
  body: ["'VT323'", "monospace"],
}

WebSocket connects to /ws path.
Messages are wrapped in JSON: { type: string, data: any }
