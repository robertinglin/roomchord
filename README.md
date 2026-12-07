# Mosh

Discord-style collaboration room with text channels, threaded replies, reactions, pins, edits/deletes, moderator controls, core mtn direct messages, presence, camera-capable media rooms, and screen-share state.

`mosh.cjs` defines the app: its model, operations, plugins, views, and frontend. `src/` is the React frontend.

## Notable operations

- `channel.create`, `channel.rename`, `channel.archive`
- `message.send`, `message.reply`, `message.edit`, `message.react`, `message.pin`, `message.delete`
- direct messages are sent through the mtn host bridge, not Mosh app reducer operations
- `media.room.create`, `media.room.join`, `media.room.leave`, `media.room.update`, `media.room.moderate`
- `screenshare.start`, `screenshare.stop`
- `presence.update`

## Develop

```bash
pnpm install
pnpm dev
```

`pnpm dev` runs `mtn dev --watch --relay-full mtn.gg . friends-chat`. It:

1. Checks the app (`mtn app doctor`) and writes `gg.mtn.mosh.json`, `app.schema.json` and `types/mtn.types.d.ts`.
2. Starts Vite on `http://127.0.0.1:42732` (`pnpm run dev:frontend`).
3. Publishes the encrypted frontend to the mtn.gg relay and prints a `https://mtn.gg/` link to the `friends-chat` room.

Open that link. Do not add the local port to it. Because of `--watch`, edits in `src/` rebuild and reload in the open room. Stop it with Ctrl+C. Edits in `mosh.cjs` need a restart of `pnpm dev`.

To start with a new room, use a different slug, for example `mtn dev --watch --relay-full mtn.gg . friends-chat-2`. To forget all local dev rooms, delete `.mtn/dev/`.

Other commands:

| Command | Purpose |
| --- | --- |
| `pnpm run check` | TypeScript and FSD boundary checks |
| `pnpm test` | App descriptor tests (`test/`) |
| `pnpm run test:frontend` | Frontend unit tests (Vitest) |
| `pnpm run test:e2e` | Browser tests (Playwright, see `e2e/README.md`) |
| `pnpm run coverage` | Coverage with 80% thresholds |
| `pnpm run build` | Production frontend in `dist/` |
| `mtn app doctor .` | Full app check with every passed item |

This app links the local `@mtngg/sdk` from `../matterhorn/packages/mtn-sdk`. Import mtn APIs only through `@mtngg/sdk`.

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

See [the responsive audit](docs/responsive-audit.md) for layout rules, fixes, and validation limits. [Responsive browser checks](e2e/responsive/README.md) run the production UI components against deterministic local fixtures without a relay.
