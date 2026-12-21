import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { verifyReportDataDirectory } from '../../scripts/verify-report-data';

const withTempDir = (run: (dir: string) => void): void => {
    const dir = mkdtempSync(join(tmpdir(), 'orh-report-data-'));
    try {
        run(dir);
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
};

test('verifyReportDataDirectory fails on a missing directory', () => {
    withTempDir(dir => {
        const missing = join(dir, 'does-not-exist');
        assert.throws(
            () => verifyReportDataDirectory(missing),
            /does not exist/,
        );
    });
});

test('verifyReportDataDirectory fails on an empty directory', () => {
    withTempDir(dir => {
        assert.throws(
            () => verifyReportDataDirectory(dir),
            /No valid Serenity scenario-\*\.json files/,
        );
    });
});

test('verifyReportDataDirectory fails when only <=2-byte placeholder or unrelated JSON files exist', () => {
    withTempDir(dir => {
        writeFileSync(join(dir, 'scenario-empty.json'), '', 'utf8');
        writeFileSync(join(dir, 'scenario-placeholder.json'), '{}', 'utf8');
        writeFileSync(join(dir, 'unrelated.json'), '{"name":"not a scenario file"}', 'utf8');

        assert.throws(
            () => verifyReportDataDirectory(dir),
            /No valid Serenity scenario-\*\.json files/,
        );
    });
});

test('verifyReportDataDirectory passes when at least one valid scenario-*.json (>2 bytes) exists', () => {
    withTempDir(dir => {
        const nested = join(dir, 'nested');
        mkdirSync(nested, { recursive: true });
        writeFileSync(join(dir, 'scenario-placeholder.json'), '{}', 'utf8');
        const validFile = join(nested, 'scenario-find-employee.json');
        writeFileSync(validFile, JSON.stringify({ name: 'Find an existing employee by name' }), 'utf8');

        const result = verifyReportDataDirectory(dir);
        assert.equal(result.count, 1);
        assert.deepEqual(result.files, [resolve(validFile)]);
    });
});

test('verify-report-data CLI exits non-zero on empty folder and zero on valid fixture', () => {
    withTempDir(dir => {
        const script = resolve('scripts/verify-report-data.ts');
        const emptyRun = spawnSync(
            process.execPath,
            ['--require', 'ts-node/register', script, dir],
            { encoding: 'utf8' },
        );
        assert.notEqual(emptyRun.status, 0, 'CLI must exit non-zero on an empty report folder');

        writeFileSync(join(dir, 'scenario-valid.json'), '{"id":"smoke"}', 'utf8');
        const validRun = spawnSync(
            process.execPath,
            ['--require', 'ts-node/register', script, dir],
            { encoding: 'utf8' },
        );
        assert.equal(validRun.status, 0, `CLI should pass on valid fixture:\n${validRun.stderr}`);
        assert.match(validRun.stdout, /Serenity scenario JSON files: 1/);
    });
});
