import assert from 'node:assert/strict';
import test from 'node:test';
import { OrangeHrmSessionClient, type FetchLike } from '../../src/api/OrangeHrmApiClient';
import { waitForReadiness } from '../../src/config/readiness';

const loginHtml = `<!doctype html><auth-login :token="&quot;csrf-token-123&quot;"></auth-login>`;

const loginPageResponse = (cookie = '_orangehrm=initial-cookie; Path=/web; HttpOnly'): Response =>
    new Response(loginHtml, {
        status: 200,
        headers: {
            'Content-Type': 'text/html',
            'Set-Cookie': cookie,
        },
    });

const queuedSessionClient = (...responses: Response[]) => {
    const calls: Array<{ input: string; init?: RequestInit }> = [];
    const fetchImpl: FetchLike = async (input, init) => {
        calls.push({ input, init });
        const next = responses.shift();
        if (!next) throw new Error(`Unexpected fetch call to ${input}`);
        return next;
    };
    const client = new OrangeHrmSessionClient({
        baseUrl: 'http://localhost:8080',
        username: 'Admin',
        password: 'admin123',
        fetchImpl,
    });
    return { client, calls };
};

test('authenticate accepts a 302 dashboard redirect, adopts rotated cookie, and caches session', async () => {
    const { client, calls } = queuedSessionClient(
        loginPageResponse(),
        new Response('', {
            status: 302,
            headers: {
                Location: '/web/index.php/dashboard/index',
                'Set-Cookie': '_orangehrm=authenticated-cookie; Path=/web; HttpOnly',
            },
        }),
    );

    const cookie = await client.authenticate();
    assert.deepEqual(cookie, { name: '_orangehrm', value: 'authenticated-cookie' });
    assert.equal(client.hasSession(), true);
    assert.deepEqual(client.sessionCookie(), cookie);
    assert.equal(calls.length, 2);

    // Subsequent call uses cached session without extra HTTP requests.
    await client.authenticate();
    assert.equal(calls.length, 2);
});

const authFailureCases: Array<{
    label: string;
    status: number;
    headers: Record<string, string>;
    body: string;
}> = [
    { label: 'HTTP 500', status: 500, headers: {}, body: 'Internal Server Error' },
    { label: 'HTTP 403', status: 403, headers: {}, body: 'Forbidden' },
    { label: 'HTTP 200', status: 200, headers: {}, body: 'Unexpected login page' },
    { label: 'HTTP 302 with missing Location', status: 302, headers: {}, body: '' },
    { label: 'HTTP 302 with blank Location', status: 302, headers: { Location: '   ' }, body: '' },
];

for (const failureCase of authFailureCases) {
    test(`authenticate rejects ${failureCase.label} and does not cache an unauthenticated session`, async () => {
        const { client } = queuedSessionClient(
            loginPageResponse(),
            new Response(failureCase.body, {
                status: failureCase.status,
                headers: failureCase.headers,
            }),
        );

        await assert.rejects(
            client.authenticate(),
            new RegExp(`HTTP ${failureCase.status}`),
        );
        assert.equal(client.hasSession(), false);
        assert.throws(() => client.sessionCookie(), /must run before the session cookie is read/);
    });
}

test('authenticate rejects redirects back to login or installer without caching session', async () => {
    const rejected = queuedSessionClient(
        loginPageResponse(),
        new Response('', {
            status: 302,
            headers: { Location: '/web/index.php/auth/login' },
        }),
    );
    await assert.rejects(rejected.client.authenticate(), /login was rejected/);
    assert.equal(rejected.client.hasSession(), false);

    const installer = queuedSessionClient(
        loginPageResponse(),
        new Response('', {
            status: 302,
            headers: { Location: '/installer/index.php' },
        }),
    );
    await assert.rejects(installer.client.authenticate(), /redirected authentication to its installer/);
    assert.equal(installer.client.hasSession(), false);
});

test('readiness retry clears cached session via resetSession and recovers on the next attempt', async () => {
    const { client, calls } = queuedSessionClient(
        // Attempt 1: authenticate succeeds, but employee API fails transiently with 401
        loginPageResponse('_orangehrm=stale-1; Path=/web'),
        new Response('', {
            status: 302,
            headers: {
                Location: '/web/index.php/dashboard/index',
                'Set-Cookie': '_orangehrm=stale-auth; Path=/web',
            },
        }),
        new Response('{"error":"session invalid"}', { status: 401 }),
        // Attempt 2: after resetSession(), fresh authenticate + employee API succeeds
        loginPageResponse('_orangehrm=fresh-2; Path=/web'),
        new Response('', {
            status: 302,
            headers: {
                Location: '/web/index.php/dashboard/index',
                'Set-Cookie': '_orangehrm=fresh-auth; Path=/web',
            },
        }),
        new Response(
            JSON.stringify({
                data: [{ empNumber: 1, employeeId: '0001', firstName: 'HR', lastName: 'Admin' }],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    );

    let now = 0;
    const result = await waitForReadiness(
        async () => {
            try {
                await client.authenticate();
                return await client.verifyEmployeeApiReady();
            } catch (error) {
                client.resetSession();
                throw error;
            }
        },
        {
            timeoutMs: 100,
            intervalMs: 10,
            now: () => now,
            wait: async ms => { now += ms; },
        },
    );

    assert.equal(result.attempts, 2);
    assert.equal(result.value, 1);
    assert.deepEqual(client.sessionCookie(), { name: '_orangehrm', value: 'fresh-auth' });
    assert.equal(calls.length, 6);
});
