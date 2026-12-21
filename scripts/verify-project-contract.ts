import { verifyReportPublicationContract } from './ci-report-contract';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import {
    verifyPlaywrightSerenityCompatibility,
    type LockfileInput,
    type PackageManifestInput,
} from './playwright-compatibility';

export interface PackageManifest extends PackageManifestInput {
    engines?: { node?: string };
    scripts?: Record<string, string>;
}

/** Strip YAML `#` comment lines so commented-out CI commands cannot satisfy gate checks. */
export const stripYamlComments = (yaml: string): string =>
    yaml
        .replace(/\r\n/g, '\n')
        .split('\n')
        .filter(line => !/^\s*#/.test(line))
        .map(line => line.replace(/\s+#.*$/, ''))
        .join('\n');

export const verifyDeclaredScriptCalls = (
    workflow: string,
    scripts: Record<string, string>,
): string[] => {
    const activeWorkflow = stripYamlComments(workflow);
    assert.ok(activeWorkflow.trim().length > 0, 'CI workflow must not be empty');
    const declaredScriptCalls = [ ...activeWorkflow.matchAll(/\bnpm run ([\w:-]+)/g) ]
        .map(match => match[1]);
    for (const script of declaredScriptCalls) {
        assert.ok(scripts[script], `CI calls undeclared package script "${script}"`);
    }
    assert.ok(scripts.test, 'CI calls npm test, so package.json must declare the test script');
    return declaredScriptCalls;
};

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const verifyCiCommandOrder = (
    workflow: string,
    orderedCommands: string[],
): void => {
    const activeWorkflow = stripYamlComments(workflow);
    assert.ok(activeWorkflow.trim().length > 0, 'CI workflow must not be empty');
    let previousIndex = -1;
    for (const command of orderedCommands) {
        const match = new RegExp(`(^|\\s)${escapeRegex(command)}(?=\\s|$)`, 'm').exec(activeWorkflow);
        const index = match ? match.index + match[1].length : -1;
        assert.ok(index >= 0, `CI must declare "${command}"`);
        assert.ok(index > previousIndex, `CI command "${command}" is out of contract order`);
        previousIndex = index;
    }
};

/** Ensure every external GitHub Action reference in a workflow is pinned to a 40-char commit SHA. */
export const verifyWorkflowActionPinning = (workflow: string, label: string): string[] => {
    const activeWorkflow = stripYamlComments(workflow);
    assert.ok(activeWorkflow.trim().length > 0, `${label} workflow must not be empty`);
    const usesMatches = [ ...activeWorkflow.matchAll(/^\s*(?:-\s*)?uses:\s*([^\s]+)/gm) ]
        .map(match => match[1]);
    assert.ok(usesMatches.length > 0, `${label} workflow must declare at least one action`);
    for (const actionRef of usesMatches) {
        assert.match(
            actionRef,
            /^[^@]+@[0-9a-f]{40}$/,
            `${label} action "${actionRef}" must be pinned to a full 40-character commit SHA`,
        );
    }
    return usesMatches;
};

export const verifyMarkdownRelativeLinks = (files: string[]): void => {
    for (const file of files) {
        const markdown = readFileSync(file, 'utf8');
        for (const match of markdown.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
            const target = match[1].trim().replace(/^<|>$/g, '');
            if (/^(?:[a-z]+:|#)/i.test(target)) continue;
            const pathOnly = target.split('#', 1)[0];
            assert.ok(
                existsSync(resolve(dirname(file), decodeURIComponent(pathOnly))),
                `${file} contains a broken relative link: ${target}`,
            );
        }
    }
};

export const ORDERED_CI_COMMANDS = [
    'npm ci',
    'npm run test:compatibility',
    'npm run typecheck',
    'npm run test:unit',
    'npm audit --audit-level=high',
    'npm run test:target-contract',
    'npm run test:project-contract',
    'npx playwright install --with-deps chromium',
    'npm run test:ui-contract',
    'docker compose up -d --wait',
    'npm run test:readiness',
    'npm run test:api-contract',
    'npm test',
    'npm run test:report-data',
    'npm run test:report',
    'docker compose down -v',
];

const scenarioCountFor = (profile: string): number => {
    const cucumber = resolve('node_modules/@cucumber/cucumber/bin/cucumber.js');
    const result = spawnSync(
        process.execPath,
        [ cucumber, '--profile', profile, '--dry-run', '--format', 'summary' ],
        { encoding: 'utf8' },
    );
    const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`;
    assert.equal(
        result.status,
        0,
        `Cucumber ${profile} dry-run failed:\n${output}`,
    );
    const match = output.match(/^(\d+) scenarios?\b/m);
    assert.ok(match, `Cucumber ${profile} dry-run did not report a scenario count:\n${output}`);
    return Number(match[1]);
};

const markdownFiles = (directory: string): string[] => readdirSync(directory, { withFileTypes: true })
    .flatMap(entry => {
        const path = resolve(directory, entry.name);
        if (entry.isDirectory()) return markdownFiles(path);
        return extname(entry.name).toLowerCase() === '.md' ? [ path ] : [];
    });

export const runProjectContract = (): void => {
    const read = (path: string): string => readFileSync(resolve(path), 'utf8');
    const manifest = JSON.parse(read('package.json')) as PackageManifest;
    const lockfile = JSON.parse(read('package-lock.json')) as LockfileInput;
    const dependabotYaml = read('.github/dependabot.yml');
    const scripts = manifest.scripts ?? {};
    const workflow = read('.github/workflows/ci.yml');
    const auditWorkflow = read('.github/workflows/dependency-audit.yml');

    verifyPlaywrightSerenityCompatibility(manifest, lockfile, dependabotYaml);
    verifyReportPublicationContract(workflow);

    assert.equal(scenarioCountFor('default'), 7, 'The active-suite contract is exactly seven scenarios');
    assert.equal(scenarioCountFor('smoke'), 1, 'The local-smoke contract is exactly one scenario');

    const declaredScriptCalls = verifyDeclaredScriptCalls(workflow, scripts);
    verifyDeclaredScriptCalls(auditWorkflow, scripts);
    assert.equal(
        scripts['test:report'],
        'serenity-bdd run --source ./docs/reports --features ./features',
        'The report command must read the committed report path and feature specifications',
    );

    verifyCiCommandOrder(workflow, ORDERED_CI_COMMANDS);
    verifyWorkflowActionPinning(workflow, '.github/workflows/ci.yml');
    verifyWorkflowActionPinning(auditWorkflow, '.github/workflows/dependency-audit.yml');

    const activeWorkflow = stripYamlComments(workflow);
    const activeAuditWorkflow = stripYamlComments(auditWorkflow);
    assert.match(activeWorkflow, /actions\/setup-node@[0-9a-f]{40}[\s\S]*?node-version:\s*24\.19\.0/);
    assert.match(activeAuditWorkflow, /actions\/setup-node@[0-9a-f]{40}[\s\S]*?node-version:\s*24\.19\.0/);
    assert.match(activeAuditWorkflow, /cron:\s*'0 6 \* \* 1'/);
    assert.match(activeAuditWorkflow, /npm audit --omit=dev/);
    assert.match(activeAuditWorkflow, /npm audit --audit-level=high/);
    assert.equal(read('.nvmrc').trim(), '24.19.0');
    assert.equal(manifest.engines?.node, '>=24.15.0 <25');
    assert.match(activeWorkflow, /npm run test:report-data/);
    assert.match(activeWorkflow, /path:\s*target\/site\/serenity/);

    const compose = read('docker-compose.yml');
    const imageDecision = read('docs/docker-image-decision.md');
    for (const pattern of [
        /mysql:8\.0\.46@(sha256:[a-f0-9]{64})/,
        /orangehrm\/orangehrm:5\.8\.1@(sha256:[a-f0-9]{64})/,
    ]) {
        const match = compose.match(pattern);
        assert.ok(match, `Compose is missing reviewed image pattern ${pattern}`);
        assert.ok(imageDecision.includes(match[1]), `Image decision is missing Compose digest ${match[1]}`);
    }
    assert.match(
        dependabotYaml,
        /dependency-name:\s*typescript[\s\S]*?versions:\s*\n\s*- ">=6\.0\.0"/,
        'Dependabot must hold unsupported TypeScript 6.x and newer releases',
    );
    assert.match(read('docs/dependency-policy.md'), /TS5107:[\s\S]*moduleResolution: "node"/);
    assert.match(read('docs/dependency-policy.md'), /Release the\s+`>=6\.0\.0` Dependabot hold only/);
    assert.match(
        read('docs/implementation-plan.md'),
        /Retained[\s\S]*as a historical record of the original plan, not a description of current state\./,
    );

    const markdownFilesToCheck = readdirSync(resolve('.'), { withFileTypes: true }).flatMap(entry => {
        const path = resolve(entry.name);
        if (entry.isFile() && extname(entry.name).toLowerCase() === '.md') return [ path ];
        if (entry.isDirectory() && [ 'db', 'docs', 'features', 'provisioning', 'src' ].includes(entry.name)) {
            return markdownFiles(path);
        }
        return [];
    });

    verifyMarkdownRelativeLinks(markdownFilesToCheck);

    console.log(
        `Project contract verified: default=7, smoke=1, ${declaredScriptCalls.length} CI script calls, ` +
        `ordered gates, SHA-pinned Actions, Node/images/report paths, historical-plan marker, and ${markdownFilesToCheck.length} Markdown files.`,
    );
};

if (require.main === module) {
    runProjectContract();
}
