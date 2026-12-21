import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import {
    verifyLocalTargetContract,
    type CucumberProfiles,
} from '../../scripts/verify-local-target-contract';

const realProfiles = require('../../cucumber.js') as CucumberProfiles;
const realHooks = readFileSync(resolve('src/hooks/browser.hooks.ts'), 'utf8');

test('real Cucumber profiles and hooks satisfy the local-only target contract', () => {
    verifyLocalTargetContract(realProfiles, realHooks);
});

test('empty or missing Cucumber profiles are rejected', () => {
    assert.throws(
        () => verifyLocalTargetContract({}, realHooks),
        /target contract must be reviewed/,
    );
    assert.throws(
        () => verifyLocalTargetContract({ default: realProfiles.default }, realHooks),
        /target contract must be reviewed/,
    );
});

test('profile missing the hooks safety wiring is rejected', () => {
    assert.throws(
        () => verifyLocalTargetContract({ ...realProfiles, smoke: 'features/**/*.feature' }, realHooks),
        /must load the hooks that enforce target safety/,
    );
});

test('missing, commented-out, or misordered target-safety guard in hooks is rejected', () => {
    const commentedOut = realHooks.replace(
        'assertLocalExecutionTarget(BASE_URL);',
        '// assertLocalExecutionTarget(BASE_URL);',
    );
    assert.notEqual(commentedOut, realHooks);
    assert.throws(
        () => verifyLocalTargetContract(realProfiles, commentedOut),
        /BeforeAll must call assertLocalExecutionTarget\(BASE_URL\)/,
    );

    const misordered = 'chromium.launch({});\nassertLocalExecutionTarget(BASE_URL);\n';
    assert.throws(
        () => verifyLocalTargetContract(realProfiles, misordered),
        /Target safety must be checked before Chromium is launched/,
    );
});

test('phase-a-install.mjs refuses non-loopback BASE_URL before launching Chromium', () => {
    const script = resolve('provisioning/phase-a-install.mjs');
    const result = spawnSync(
        process.execPath,
        [script],
        {
            encoding: 'utf8',
            env: { ...process.env, BASE_URL: 'https://opensource-demo.orangehrmlive.com' },
        },
    );
    assert.notEqual(result.status, 0, 'phase-a-install.mjs must exit non-zero on non-loopback BASE_URL');
    assert.match(result.stderr, /Refusing to run Phase A installer against non-loopback BASE_URL/);
});
