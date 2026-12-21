import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveScreenshotMode } from '../../src/config/screenshots';

test('screenshot mode defaults to all locally and failures in CI', () => {
    assert.equal(resolveScreenshotMode({}), 'all');
    assert.equal(resolveScreenshotMode({ CI: 'false' }), 'all');
    assert.equal(resolveScreenshotMode({ CI: 'true' }), 'failures');
    assert.equal(resolveScreenshotMode({ SCREENSHOTS: '   ', CI: 'true' }), 'failures');
});

test('explicit SCREENSHOTS override beats environment defaults in both directions', () => {
    assert.equal(resolveScreenshotMode({ SCREENSHOTS: 'off', CI: 'false' }), 'off');
    assert.equal(resolveScreenshotMode({ SCREENSHOTS: 'FAILURES', CI: 'false' }), 'failures');
    assert.equal(resolveScreenshotMode({ SCREENSHOTS: ' all ', CI: 'true' }), 'all');
});

test('invalid non-empty SCREENSHOTS value fails fast (R-07 negative control)', () => {
    assert.throws(
        () => resolveScreenshotMode({ SCREENSHOTS: 'failure' }),
        /Invalid SCREENSHOTS value "failure"\. Expected one of: off, failures, all\./,
    );
    assert.throws(
        () => resolveScreenshotMode({ SCREENSHOTS: 'verbose', CI: 'true' }),
        /Invalid SCREENSHOTS value "verbose"/,
    );
});
