import assert from 'node:assert/strict';
import test from 'node:test';
import { EmployeeFixtureClient } from '../../src/api/OrangeHrmApiClient';
import type { EmployeeRecordIdentity } from '../../src/api/OrangeHrmApiPolicy';

const employee: EmployeeRecordIdentity = {
    empNumber: 42,
    employeeId: '0042',
    firstName: 'Odis',
    lastName: 'Adalwin',
};

const duplicateDetail = {
    error: {
        status: '422',
        message: 'Invalid Parameter',
        data: { invalidParamKeys: ['employeeId'] },
    },
};

const response = (status: number, body: unknown): Response => new Response(
    typeof body === 'string' ? body : JSON.stringify(body),
    { status, headers: { 'Content-Type': 'application/json' } },
);

const queuedClient = (...responses: Response[]) => {
    const calls: Array<{ input: string; init?: RequestInit }> = [];
    const fetchImpl = async (input: string, init?: RequestInit): Promise<Response> => {
        calls.push({ input, init });
        const next = responses.shift();
        if (!next) throw new Error(`Unexpected fetch call to ${input}`);
        return next;
    };
    const client = new EmployeeFixtureClient(
        { name: '_orangehrm', value: 'session' },
        fetchImpl,
        path => `http://localhost:8080/web/index.php/${path}`,
    );
    return { client, calls };
};

test('lookup failure is reported precisely and never falls through to create', async () => {
    const { client, calls } = queuedClient(response(401, { error: 'session expired' }));

    await assert.rejects(
        client.ensureEmployeeExists('Odis', 'Adalwin'),
        /Looking up employee "Odis Adalwin" failed \(HTTP 401\).*session expired/,
    );
    assert.equal(calls.length, 1);
    assert.equal(calls[0].init?.method, undefined);
});

test('successful create is read back by empNumber and returns the exact identity', async () => {
    const { client, calls } = queuedClient(
        response(200, { data: [] }),
        response(200, { data: employee }),
        response(200, { data: [employee] }),
    );

    assert.deepEqual(await client.ensureEmployeeExists('Odis', 'Adalwin'), employee);
    assert.equal(calls.length, 3);
    assert.equal(calls[1].init?.method, 'POST');
    assert.match(calls[2].input, /empNumber=42/);
});

test('UI-created employee lookup returns undefined when absent and never creates a fallback record', async () => {
    const { client, calls } = queuedClient(
        response(200, { data: [] }),
        response(200, { data: [] }),
    );

    assert.equal(await client.findEmployee('Aurora', 'VegaABC123'), undefined);
    await assert.rejects(
        client.requireEmployee('Aurora', 'VegaABC123'),
        /did not find the exact persisted identity/,
    );
    assert.equal(calls.length, 2);
    assert.equal(calls[0].init?.method, undefined);
    assert.equal(calls[1].init?.method, undefined);
});

test('owned cleanup deletes only an exact identity by empNumber and verifies absence', async () => {
    const { client, calls } = queuedClient(
        response(200, { data: [employee] }),
        response(200, { data: [] }),
        response(200, { data: [] }),
    );

    assert.equal(await client.deleteOwnedEmployee(employee), 'deleted');
    assert.equal(calls.length, 3);
    assert.match(calls[0].input, /empNumber=42/);
    assert.equal(calls[1].init?.method, 'DELETE');
    assert.deepEqual(JSON.parse(String(calls[1].init?.body)), { ids: [42] });
    assert.match(calls[2].input, /empNumber=42/);
});

test('owned cleanup refuses an empNumber whose captured identity no longer matches', async () => {
    const { client, calls } = queuedClient(
        response(200, { data: [{ ...employee, firstName: 'Different' }] }),
    );

    await assert.rejects(
        client.deleteOwnedEmployee(employee),
        /refused because the persisted identity no longer matches/,
    );
    assert.equal(calls.length, 1);
});

test('owned cleanup verifies a record already removed by the scenario', async () => {
    const { client, calls } = queuedClient(response(200, { data: [] }));

    assert.equal(await client.deleteOwnedEmployee(employee), 'already-absent');
    assert.equal(calls.length, 1);
});

test('owned cleanup recognises OrangeHRM 5.8.1 422 empNumber-not-found on pre- and post-delete read-back', async () => {
    const empNumberNotFound = {
        error: {
            status: '422',
            message: 'Invalid Parameter',
            data: { invalidParamKeys: ['empNumber'] },
        },
    };

    const alreadyDeleted = queuedClient(response(422, empNumberNotFound));
    assert.equal(await alreadyDeleted.client.deleteOwnedEmployee(employee), 'already-absent');
    assert.equal(alreadyDeleted.calls.length, 1);

    const postDeleteNotFound = queuedClient(
        response(200, { data: [employee] }),
        response(200, { data: [] }),
        response(422, empNumberNotFound),
    );
    assert.equal(await postDeleteNotFound.client.deleteOwnedEmployee(employee), 'deleted');
    assert.equal(postDeleteNotFound.calls.length, 3);
});

test('expected duplicate response succeeds only after exact-id read-back', async () => {
    const { client, calls } = queuedClient(
        response(200, { data: [] }),
        response(422, duplicateDetail),
        response(200, { data: [employee] }),
    );

    assert.deepEqual(await client.ensureEmployeeWithId('0042', 'Odis', 'Adalwin'), employee);
    assert.equal(calls.length, 3);
    assert.equal(calls[1].init?.method, 'POST');
    assert.match(calls[2].input, /employeeId=0042/);
});

test('unrelated HTTP 422 remains a fixture-creation failure', async () => {
    const { client, calls } = queuedClient(
        response(200, { data: [] }),
        response(422, {
            error: {
                status: '422',
                message: 'Invalid Parameter',
                data: { invalidParamKeys: ['firstName'] },
            },
        }),
    );

    await assert.rejects(
        client.ensureEmployeeWithId('0042', 'Odis', 'Adalwin'),
        /Creating Employee Id "0042" failed \(HTTP 422\)/,
    );
    assert.equal(calls.length, 2);
});

test('exact-id verification rejects a duplicate belonging to another record', async () => {
    const other = { ...employee, firstName: 'Different' };
    const { client } = queuedClient(
        response(200, { data: [] }),
        response(422, duplicateDetail),
        response(200, { data: [other] }),
    );

    await assert.rejects(
        client.ensureEmployeeWithId('0042', 'Odis', 'Adalwin'),
        /no existing employee matched the exact requested identity/,
    );
});

test('exact identity verification rejects a mismatched create read-back', async () => {
    const { client } = queuedClient(
        response(200, { data: employee }),
        response(200, { data: [{ ...employee, employeeId: '9999' }] }),
    );

    await assert.rejects(
        client.createEmployee({ firstName: 'Odis', lastName: 'Adalwin', employeeId: '0042' }),
        /did not persist the exact requested employee identity/,
    );
});
