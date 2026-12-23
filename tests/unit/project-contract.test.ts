import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
    ORDERED_CI_COMMANDS,
    stripYamlComments,
    verifyCiCommandOrder,
    verifyDeclaredScriptCalls,
    verifyMarkdownRelativeLinks,
    verifyWorkflowActionPinning,
} from '../../scripts/verify-project-contract';

const realWorkflow = readFileSync('.github/workflows/ci.yml', 'utf8');
const realScripts = (JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> }).scripts;

test('stripYamlComments removes full-line and inline YAML comments', () => {
    const stripped = stripYamlComments([
        '# npm run test:unit',
        '  # indented comment',
        '      - run: npm run typecheck # inline note',
    ].join('\n'));

    assert.equal(stripped.includes('test:unit'), false);
    assert.equal(stripped.includes('inline note'), false);
    assert.equal(stripped.includes('npm run typecheck'), true);
});

test('commented-out CI command fails command-order verification (ORH-CAND-02 negative control)', () => {
    const commentedOut = realWorkflow.replace('run: npm run test:unit', '# run: npm run test:unit');
    assert.notEqual(commentedOut, realWorkflow);

    assert.throws(
        () => verifyCiCommandOrder(commentedOut, ORDERED_CI_COMMANDS),
        /CI must declare "npm run test:unit"/,
    );
});

test('empty workflow or reordered commands fail verifyCiCommandOrder', () => {
    assert.throws(
        () => verifyCiCommandOrder('', ORDERED_CI_COMMANDS),
        /CI workflow must not be empty/,
    );
    assert.throws(
        () => verifyCiCommandOrder('run: npm test\nrun: npm ci\n', ['npm ci', 'npm test']),
        /CI command "npm test" is out of contract order/,
    );
    assert.throws(
        () => verifyCiCommandOrder('run: npm run test:report-data\n', ['npm run test:report-data', 'npm run test:report']),
        /CI must declare "npm run test:report"/,
    );
});

test('undeclared npm script in CI workflow fails verifyDeclaredScriptCalls', () => {
    const broken = `${realWorkflow}\n      - run: npm run does-not-exist\n`;
    assert.throws(
        () => verifyDeclaredScriptCalls(broken, realScripts),
        /CI calls undeclared package script "does-not-exist"/,
    );
});

test('broken relative Markdown link fails verifyMarkdownRelativeLinks', () => {
    const dir = mkdtempSync(join(tmpdir(), 'orh-md-links-'));
    try {
        const mdFile = join(dir, 'broken.md');
        writeFileSync(mdFile, 'See [missing](does-not-exist.md).\n', 'utf8');
        assert.throws(
            () => verifyMarkdownRelativeLinks([mdFile]),
            /contains a broken relative link: does-not-exist\.md/,
        );
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});

test('workflow action pinning accepts 40-char SHAs and rejects floating major tags', () => {
    const auditWorkflow = readFileSync('.github/workflows/dependency-audit.yml', 'utf8');
    assert.ok(verifyWorkflowActionPinning(realWorkflow, 'ci.yml').length >= 4);
    assert.ok(verifyWorkflowActionPinning(auditWorkflow, 'dependency-audit.yml').length >= 3);

    const floating = 'steps:\n  - uses: actions/checkout@v7\n';
    assert.throws(
        () => verifyWorkflowActionPinning(floating, 'floating.yml'),
        /must be pinned to a full 40-character commit SHA/,
    );
});
