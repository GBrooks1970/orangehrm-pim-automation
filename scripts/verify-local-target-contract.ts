import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
    assertLocalExecutionTarget,
    isLocalExecutionTarget,
} from '../src/config/target-safety';

export type CucumberProfiles = Record<string, string>;

const HOOKS_REQUIREMENT = '--require src/hooks/**/*.ts';

const stripTsComments = (source: string): string =>
    source
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/[^\n]*/g, '');

export const verifyLocalTargetContract = (
    profiles: CucumberProfiles,
    hooksSource: string,
): void => {
    assert.deepEqual(
        Object.keys(profiles).sort(),
        [ 'default', 'smoke' ],
        'The target contract must be reviewed when an executable Cucumber profile is added or renamed',
    );

    for (const [ name, profile ] of Object.entries(profiles)) {
        assert.ok(
            profile.includes(HOOKS_REQUIREMENT),
            `Cucumber profile "${name}" must load the hooks that enforce target safety`,
        );
    }

    const activeHooks = stripTsComments(hooksSource);
    const guardCall = activeHooks.indexOf('assertLocalExecutionTarget(BASE_URL);');
    const browserLaunch = activeHooks.indexOf('chromium.launch(');

    assert.ok(guardCall >= 0, 'BeforeAll must call assertLocalExecutionTarget(BASE_URL)');
    assert.ok(browserLaunch >= 0, 'BeforeAll must launch Chromium');
    assert.ok(
        guardCall < browserLaunch,
        'Target safety must be checked before Chromium is launched or API authentication begins',
    );

    for (const target of [
        'http://localhost:8080',
        'http://127.0.0.1:8080',
        'http://[::1]:8080',
    ]) {
        assert.equal(isLocalExecutionTarget(target), true, `${target} should be accepted as loopback`);
        assert.doesNotThrow(() => assertLocalExecutionTarget(target));
    }

    for (const target of [
        'https://opensource-demo.orangehrmlive.com',
        'https://orangehrm.example.test',
        'not-a-url',
    ]) {
        assert.equal(isLocalExecutionTarget(target), false, `${target} should not be accepted as loopback`);
        assert.throws(
            () => assertLocalExecutionTarget(target),
            /All executable profiles, including smoke, are local-only/,
        );
    }
};

if (require.main === module) {
    const profiles = require('../cucumber.js') as CucumberProfiles;
    const hooksSource = readFileSync(resolve('src/hooks/browser.hooks.ts'), 'utf8');
    verifyLocalTargetContract(profiles, hooksSource);
    console.log('Local-only target contract verified for every Cucumber profile.');
}
