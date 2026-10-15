# Production `inspector.*.js` unload warning

The application does not register `unload` event handlers. The browser warning
`Permissions policy violation: unload is not allowed in this document` with a
stack in `inspector.*.js` is consistent with a Vercel Toolbar / browser extension
script. This warning is separate from YouTube API errors or comment synchronization.

To remove the external script when it comes from Vercel:

1. Open the Vercel project dashboard.
2. Visit **Settings > General > Vercel Toolbar**. Disable the Toolbar in
   production (and preview if desired). If the UI says Team or Project options,
   check both because project settings can override team settings.
3. Redeploy the project and test in an incognito window where extensions are off.
4. If the warning persists only in your usual browser, disable the Vercel browser
   extension for the site. The extension may inject Toolbar scripts independently
   of the project deployment settings.

Do not add `Permissions-Policy: unload=(self)` just to silence the warning.
Allowing `unload` may affect back/forward cache (bfcache) eligibility, and it
cannot fix an unrelated extension's incorrect event listener.

Official guidance:
- https://vercel.com/docs/project-configuration/general-settings
- https://vercel.com/docs/vercel-toolbar/managing-toolbar
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy/unload

## Fresh comment alerts

On a new browser tab the tracker restores cached lists immediately and performs
one live recent-comment page check (plus up to three old-thread reply checks).
A full channel import is still performed when the prior full scan is stale,
or when requested manually. Polling continues every five minutes while active.

A comment that was absent from the cache is shown with `NEW` only if its actual
YouTube publication time is within the past 24 hours. Older comments can still
be viewed in the lists, but do not trigger misleading 'new comment' alerts.
