# Mosh

Discord-style collaboration room with text channels, threaded replies, reactions, pins, edits/deletes, moderator controls, core mtn direct messages, presence, camera-capable media rooms, and screen-share state.

This example has three runtime areas:

1. `src/index.cjs` exports the app pack, host plugin, player pack, player actions, replayable demo scenario, and summary helpers.
2. `src/preview.mjs` exports browser-safe fixture data and preview summaries.
3. `src/` is a package-owned Vite player preview that can run without a relay or E2E environment.

## Notable operations

- `channel.create`, `channel.rename`, `channel.archive`
- `message.send`, `message.reply`, `message.edit`, `message.react`, `message.pin`, `message.delete`
- direct messages are sent through the mtn host bridge, not Mosh app reducer operations
- `media.room.create`, `media.room.join`, `media.room.leave`, `media.room.update`, `media.room.moderate`
- `screenshare.start`, `screenshare.stop`
- `presence.update`

## Run

```bash
pnpm install
pnpm run dev
pnpm run build:frontend:watch
pnpm run test
```

The default development command publishes the encrypted frontend to the mtn.gg relay. The frontend development server uses `http://localhost:42732` when run separately.

Launch uses standard ports through `https://mtn.gg/`. Do not append the local frontend or backend ports to that URL.

```bash
mtn dev --relay-full mtn.gg . friends-chat
```

This app links the local `@mtngg/sdk` from `../matterhorn/packages/mtn-sdk` during development. mtn APIs are imported through `@mtngg/sdk` only.

## Frontend Architecture

`src` uses Feature-Sliced Design:

- `app` for bootstrapping, global styles, and app-level types.
- `pages` for route-level chat composition.
- `widgets` for the chat shell.
- `features` for interactive chat capabilities.
- `entities` for chat state, actions, business types, and mtn client hooks.
- `shared` for reusable UI, shims, and test setup.

Run `pnpm run check` to validate TypeScript and dependency-cruiser FSD boundaries. Lower layers may not import higher layers, and slices inside the same layer are isolated from sibling slices.

## Responsive layout

See [the responsive audit](RESPONSIVE_AUDIT.md) for layout rules, fixes, and validation limits. [Responsive browser checks](e2e/responsive/README.md) run the production UI components against deterministic local fixtures without a relay.
