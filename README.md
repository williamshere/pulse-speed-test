# Pulse — Internet Speed Test Suite

A fast, no-install internet speed test that runs entirely in the browser.
It measures real download, upload, ping, and jitter against Cloudflare's
global edge network.

**Live site:** https://lucky-kulfi-dc5fa8.netlify.app

## Features

- **Ping & jitter** — latency measured with repeated tiny requests
- **Download** — parallel streams with a live gauge
- **Upload** — real upload throughput
- **Verdict** — plain-English guidance for 4K streaming, video calls,
  gaming, and large uploads
- **Network Doctor** — a timeline of up to 50 manually started tests, including
  failed tests and any completed measurements, saved in browser local storage
- **Provider report** — copy or share the timeline and its measurement limits
- Copy / share results

## Run locally

```bash
npm start
# then open http://127.0.0.1:3000
```

No build step and no dependencies — `server.js` is a tiny static file
server using only Node's built-in modules.

## Deploy

The app is static (`index.html`, `style.css`, `app.js`), so any static
host works. It is currently deployed on Netlify; `netlify.toml` holds
the publish and header settings. Drag the folder onto
[Netlify Drop](https://app.netlify.com/drop) or connect this repo to
Netlify / Vercel / Cloudflare Pages for automatic deploys.

## How it works

- Ping: times round trips to `speed.cloudflare.com/__down?bytes=0`
- Download: counts bytes from parallel `__down` streams over ~10 seconds
- Upload: posts generated payloads to `__up` over ~10 seconds

Results depend on Wi-Fi, device, and network load.

Network Doctor does not run in the background. Gaps between manual tests are
not monitored, and a failed request is not proof of an outage or its duration.
The app does not measure packet loss or distinguish local, ISP, and remote
problems. Compare tests at different times and, where possible, on another
device or wired connection; these comparisons do not prove the cause.
History remains in this browser unless you choose to share it. Clearing browser
storage also removes it. If storage is unavailable, the page warns you and keeps
new results only until the tab is closed.
