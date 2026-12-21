import { existsSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

export interface ReportDataVerification {
    directory: string;
    count: number;
    files: string[];
}

const SCENARIO_JSON_PATTERN = /^scenario-.*\.json$/;
const MIN_SCENARIO_JSON_BYTES = 3; // strictly > 2 bytes (rejects empty "{}" placeholders)

const collectValidScenarioFiles = (directory: string): string[] => {
    const matches: string[] = [];
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
        const fullPath = resolve(directory, entry.name);
        if (entry.isDirectory()) {
            matches.push(...collectValidScenarioFiles(fullPath));
        } else if (
            entry.isFile() &&
            SCENARIO_JSON_PATTERN.test(entry.name) &&
            statSync(fullPath).size >= MIN_SCENARIO_JSON_BYTES
        ) {
            matches.push(fullPath);
        }
    }
    return matches.sort();
};

/**
 * Verify that Serenity ArtifactArchiver produced at least one non-empty
 * `scenario-*.json` file (> 2 bytes) before rendering or publishing a report.
 */
export const verifyReportDataDirectory = (directory: string): ReportDataVerification => {
    const resolvedDir = resolve(directory);
    if (!existsSync(resolvedDir)) {
        throw new Error(`Serenity report data directory does not exist: ${resolvedDir}`);
    }
    if (!statSync(resolvedDir).isDirectory()) {
        throw new Error(`Serenity report data path is not a directory: ${resolvedDir}`);
    }

    const files = collectValidScenarioFiles(resolvedDir);
    if (files.length === 0) {
        throw new Error(
            `No valid Serenity scenario-*.json files (>2 bytes) found in ${resolvedDir}. ` +
            `Refusing to render or publish an empty report.`,
        );
    }

    return {
        directory: resolvedDir,
        count: files.length,
        files,
    };
};

if (require.main === module) {
    const targetDir = process.argv[2] ?? 'docs/reports';
    try {
        const result = verifyReportDataDirectory(targetDir);
        console.log(`Serenity scenario JSON files: ${result.count} (${result.directory})`);
    } catch (error) {
        console.error(error instanceof Error ? error.message : String(error));
        process.exitCode = 1;
    }
}
