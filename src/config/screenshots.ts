import type { StageCrewMember } from '@serenity-js/core';
import { Photographer, TakePhotosOfFailures, TakePhotosOfInteractions } from '@serenity-js/web';

// Screenshots in the Serenity BDD report are produced by the Photographer crew
// member, gated by environment so they are rich locally and lean in CI.
//
//   - Locally (interactive, exploratory): `all` by default — an illustrated
//     report is the point. No env var needed.
//   - In CI (publishes the report on every green main push): `failures` by
//     default, so the published GitHub Pages artifact stays lean and the cold
//     OrangeHRM SPA is not slowed by a capture after every passing interaction,
//     while failing steps still capture diagnostic evidence.
//
// A single SCREENSHOTS override beats the environment default in both directions.
// Unrecognised non-empty values fail fast rather than silently falling back.
// See docs/qa-strategy.md §4 and backlog #5.

export type ScreenshotMode = 'off' | 'failures' | 'all';

export function resolveScreenshotMode(
    env: { SCREENSHOTS?: string; CI?: string } = process.env,
): ScreenshotMode {
    const raw = env.SCREENSHOTS;
    if (raw !== undefined && raw.trim() !== '') {
        const explicit = raw.trim().toLowerCase();
        if (explicit === 'off' || explicit === 'failures' || explicit === 'all') {
            return explicit;
        }
        throw new Error(
            `Invalid SCREENSHOTS value "${raw}". Expected one of: off, failures, all.`,
        );
    }
    // No explicit override: default by environment. GitHub Actions sets CI=true.
    const isCI = env.CI === 'true';
    return isCI ? 'failures' : 'all';
}

/**
 * The screenshot crew member for the resolved mode, or `null` when screenshots
 * are off (the caller then adds nothing to the crew — zero overhead, crew
 * identical to the no-screenshots baseline).
 *
 * Default: `all` locally (every interaction), `failures` in CI. Override with
 * `SCREENSHOTS=off|failures|all`.
 */
export function photographer(): StageCrewMember | null {
    switch (resolveScreenshotMode()) {
        case 'all':
            return Photographer.whoWill(TakePhotosOfInteractions);
        case 'failures':
            return Photographer.whoWill(TakePhotosOfFailures);
        case 'off':
            return null;
    }
}
