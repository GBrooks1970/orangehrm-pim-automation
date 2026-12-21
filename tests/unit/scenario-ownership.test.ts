import assert from 'node:assert/strict';
import test from 'node:test';
import { ScenarioOwnership } from '../../src/support/ScenarioOwnership';
import { xpathLiteral } from '../../src/interactions/xpath';

test('scenario ownership maps readable names and ids to stable unique aliases', () => {
    const ownership = new ScenarioOwnership('ABC1234');

    assert.deepEqual(ownership.employeeName('Odis', 'Adalwin'), {
        firstName: 'Odis',
        lastName: 'AdalwinABC123',
        fullName: 'Odis AdalwinABC123',
    });
    assert.equal(ownership.resolveEmployeeName('Odis Adalwin'), 'Odis AdalwinABC123');
    assert.equal(ownership.resolveEmployeeName('Odis'), 'Odis');
    assert.equal(ownership.employeeId('C07DUP01'), 'C10ABC1201');
    assert.equal(ownership.resolveEmployeeId('C07DUP01'), 'C10ABC1201');
});

test('scenario ownership allocates distinct <=10-character physical Employee Ids per logical key', () => {
    const ownership = new ScenarioOwnership('ABC1234');
    const first = ownership.employeeId('A');
    const second = ownership.employeeId('B');

    assert.notEqual(first, second);
    assert.equal(ownership.employeeId('A'), first);
    assert.equal(ownership.employeeId('B'), second);
    assert.ok(first.length <= 10, `Expected length <= 10, got "${first}" (${first.length})`);
    assert.ok(second.length <= 10, `Expected length <= 10, got "${second}" (${second.length})`);
});

test('scenario ownership bounds generated login usernames to <=40 characters for long names', () => {
    const ownership = new ScenarioOwnership('ABC1234');
    const standard = ownership.username('Marcus', 'HaleABC123');
    const longName = ownership.username(
        'AlexandriaConstantineLongFirstName',
        'BartholomewMontgomeryVeryLongLastNameABC123',
    );

    assert.equal(standard, 'marcus.haleabc123.abc1234');
    assert.ok(standard.length >= 5 && standard.length <= 40);
    assert.ok(longName.length >= 5 && longName.length <= 40, `Expected <= 40, got "${longName}" (${longName.length})`);
    assert.notEqual(standard, longName);
    assert.equal(ownership.username('Marcus', 'HaleABC123'), standard);
});

test('scenario ownership tracks pending UI creations until promoted to owned employees', () => {
    const ownership = new ScenarioOwnership('ABC1234');
    const physical = ownership.employeeName('Aurora', 'Vega');

    ownership.expectEmployeeCreation(physical);
    assert.deepEqual(ownership.pendingEmployeeNames(), [physical]);

    ownership.ownEmployee({
        empNumber: 99,
        employeeId: '0099',
        firstName: physical.firstName,
        lastName: physical.lastName,
    });
    assert.deepEqual(ownership.pendingEmployeeNames(), []);
    assert.equal(ownership.ownedEmployees().length, 1);
});

test('scenario ownership resolves partial search terms only when an owned employee matches', () => {
    const ownership = new ScenarioOwnership('ABC1234');
    const odis = ownership.employeeName('Odis', 'Adalwin');

    assert.deepEqual(ownership.findOwnedEmployeeMatching('Odis'), odis);
    assert.deepEqual(ownership.findOwnedEmployeeMatching('adalwin'), odis);
    assert.equal(ownership.findOwnedEmployeeMatching('NoSuchPerson'), undefined);
    assert.equal(ownership.findOwnedEmployeeMatching('   '), undefined);
});

test('scenario ownership retains exact employee and user identities without duplicates', () => {
    const ownership = new ScenarioOwnership('ABC1234');
    const employee = {
        empNumber: 42,
        employeeId: '0042',
        firstName: 'Odis',
        lastName: 'AdalwinABC123',
    };
    const user = { id: 7, userName: 'odis.abc1234', employeeEmpNumber: 42 };

    ownership.ownEmployee(employee);
    ownership.ownEmployee(employee);
    ownership.ownUser(user);
    ownership.ownUser(user);

    assert.deepEqual(ownership.ownedEmployees(), [employee]);
    assert.deepEqual(ownership.ownedUsers(), [user]);
});

test('scenario ownership rejects conflicting identities for the same record', () => {
    const ownership = new ScenarioOwnership('ABC1234');
    ownership.ownEmployee({
        empNumber: 42,
        employeeId: '0042',
        firstName: 'Odis',
        lastName: 'AdalwinABC123',
    });

    assert.throws(
        () => ownership.ownEmployee({
            empNumber: 42,
            employeeId: '0042',
            firstName: 'Other',
            lastName: 'Employee',
        }),
        /ownership conflict for employee 42/,
    );
});

test('xpathLiteral safely encodes plain values and strings containing apostrophes', () => {
    assert.equal(xpathLiteral('British'), `'British'`);
    assert.equal(xpathLiteral(`Cote d'Ivoire`), `concat('Cote d', "'", 'Ivoire')`);
});
