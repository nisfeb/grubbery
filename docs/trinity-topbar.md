# Grubbery Trinity Top Bar

Grubbery serves a shared, Shadow DOM-isolated navigation bar component so in-ship apps (such as Lattice and Calendar) can mount the exact same Google Suite-inspired upper-right navigation chrome without duplicating CSS or backend wiring.

## Served Artifacts

Grubbery serves both files from the authenticated shell origin (and mirrors them under `/grubbery/tiles/`):

- Script: `/apps/grubbery/trinity-bar.js`
- Stylesheet (optional host tokens and pre-upgrade sizing): `/apps/grubbery/trinity-bar.css`

## Three Persistent Upper-Right Controls

1. **Ask Jake (AI)**: Sparkle trigger with live Armillary status indicator. Opens a self-contained Ask Jake dialog backed by `/apps/grubbery/helper/status`, `/apps/grubbery/helper/ask`, and Armillary quick top-up, or lets the host intercept `trinity-ai-open`.
2. **3x3 App Matrix**: Nine-dot launcher opening a searchable 3-column grid of installed apps and utilities (Hawk, Terminal, Obelisk, Explorer, Forge, Tools, and third-party desks), with active-app highlighting and Home, Inbox, and Install links.
3. **Profile / Account**: Circular avatar button anchored at the far upper right. Shows ship `@p` (click to copy), edit profile, Keys & Permissions (`/apps/grubbery/permits`, MCP keys, AI keys), Settings (`/apps/grubbery#settings`), Billing & Subscriptions (live Armillary balance and quick top-up), Inbox badge, and a persistent Light/Dark theme toggle.

## Mounting in In-Ship Apps

### Option A: Compact Trinity cluster inside an existing app header (Lattice, Calendar, Permits)

Drop `<grubbery-trinity>` into the upper-right corner of your existing header bar:

```html
<link rel="stylesheet" href="/apps/grubbery/trinity-bar.css">
<script src="/apps/grubbery/trinity-bar.js" defer></script>

<header class="app-header">
  <div class="app-header-left">...</div>
  <div class="app-header-center">...</div>
  <grubbery-trinity active-href="/apps/calendar"></grubbery-trinity>
</header>
```

### Option B: Full shared top bar with named slots

Use `<grubbery-topbar>` when the app wants Grubbery to render the entire top chrome:

```html
<link rel="stylesheet" href="/apps/grubbery/trinity-bar.css">
<script src="/apps/grubbery/trinity-bar.js" defer></script>

<grubbery-topbar app="Lattice" active-href="/apps/lattice" sticky>
  <div slot="center"><!-- optional app search or breadcrumbs --></div>
</grubbery-topbar>
```

## Attributes, Events, and Theme Sync

- `app`: Label shown next to the home brand icon in full-bar mode.
- `app-icon`: Custom icon URL for the left brand slot.
- `home-href`: Destination for Home links (defaults to `/apps/grubbery`).
- `active-href`: Path prefix highlighted in the 3x3 App Matrix (defaults to `location.pathname`).
- `mode`: `"bar"` (default on `<grubbery-topbar>`) or `"controls"` (default on `<grubbery-trinity>`).
- `sticky`: Sticks the full bar to the top of the viewport.
- `theme`: Optional `"light"` or `"dark"` override. By default, the bar follows `html[data-theme]`, `localStorage['grubbery-theme']`, and `/apps/grubbery/launcher.json`.
- `no-document-theme`: Boolean. Prevents the component from toggling `data-theme` on the host document's `<html>` element (useful for light-only or custom-themed host pages).
- `no-host-theme`: Boolean. Opts `<grubbery-topbar>` out of automatic host CSS theme adoption. By default in bar mode, `<grubbery-topbar>` derives matching background, surface, text, border, accent, and font tokens from standard host CSS variables (`--bg`, `--text`, `--muted`, `--border`, `--border-soft`, `--accent`/`--green`, `--font`) whenever the host palette matches the active light/dark polarity. Explicit `--gtb-*` (or `--gtb-light-*` / `--gtb-dark-*`) custom properties always take priority over auto-adopted tokens.
- `trinity-theme-change`: Fired on theme toggle with `detail: { theme }`. Host apps can listen to update app-specific styles immediately.
- `trinity-ai-open`, `trinity-settings`, `trinity-profile`, `trinity-inbox`, `trinity-install`: Cancelable events fired before fallback navigation or standalone modal opening so host apps can wire custom handlers.

## Layout Note

Avoid placing CSS `transform`, `filter`, `backdrop-filter`, or `contain: layout` on ancestors directly wrapping `<grubbery-topbar>` or `<grubbery-trinity>`, so the fixed-position Matrix and Profile popovers anchor accurately to the viewport.
