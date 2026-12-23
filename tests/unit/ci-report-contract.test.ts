import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { verifyReportPublicationContract } from '../../scripts/ci-report-contract';

const workflow = readFileSync('.github/workflows/ci.yml', 'utf8');

test('real CI workflow preserves failed-test evidence while withholding empty reports', () => {
    verifyReportPublicationContract(workflow);
});

test('rendering after an empty-data guard failure is rejected', () => {
    const broken = workflow.replace("always() && steps.report-data.outcome == 'success'", 'always()');
    assert.notEqual(broken, workflow);
    assert.throws(() => verifyReportPublicationContract(broken), /Rendering must require/);
});

test('uploading after failed rendering is rejected', () => {
    const broken = workflow.replace("always() && steps.render.outcome == 'success'", 'always()');
    assert.notEqual(broken, workflow);
    assert.throws(() => verifyReportPublicationContract(broken));
});

test('a fabricated successful-upload output is rejected', () => {
    const broken = workflow.replace("steps.upload-report.outcome == 'success'", 'true');
    assert.notEqual(broken, workflow);
    assert.throws(() => verifyReportPublicationContract(broken), /output must reflect a successful upload/);
});

test('deploying main without an uploaded report is rejected', () => {
    const broken = workflow.replace(" && needs.e2e.outputs.report-uploaded == 'true'", '');
    assert.notEqual(broken, workflow);
    assert.throws(() => verifyReportPublicationContract(broken), /Pages deployment must require/);
});

test('an empty workflow is rejected', () => {
    assert.throws(() => verifyReportPublicationContract(''), /must not be empty/);
    assert.throws(() => verifyReportPublicationContract('   \n  '), /must not be empty/);
});

test('a workflow missing the report-data or render step is rejected', () => {
    const missingReportData = workflow.replace('- name: Verify report data exists', '- name: Something else');
    assert.notEqual(missingReportData, workflow);
    assert.throws(() => verifyReportPublicationContract(missingReportData), /Missing CI step: Verify report data exists/);

    const missingRender = workflow.replace('- name: Generate living documentation', '- name: Something else');
    assert.notEqual(missingRender, workflow);
    assert.throws(() => verifyReportPublicationContract(missingRender), /Missing CI step: Generate living documentation/);
});

test('removing the scenario-count enforcement from Verify report data exists is rejected', () => {
    const broken = workflow.replace('npm run test:report-data', 'echo "skip count check"');
    assert.notEqual(broken, workflow);
    assert.throws(() => verifyReportPublicationContract(broken), /must invoke npm run test:report-data/);
});

test('missing run-suite step id or unconditional Verify report data exists is rejected', () => {
    const missingId = workflow.replace('        id: run-suite\n', '');
    assert.notEqual(missingId, workflow);
    assert.throws(() => verifyReportPublicationContract(missingId), /must declare id: run-suite/);

    const unconditional = workflow.replace(
        "if: always() && steps.run-suite.outcome != 'skipped'",
        'if: always()',
    );
    assert.notEqual(unconditional, workflow);
    assert.throws(
        () => verifyReportPublicationContract(unconditional),
        /must be skipped when Run suite did not run/,
    );
});
