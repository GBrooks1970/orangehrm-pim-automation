import { When, Then } from '@cucumber/cucumber';
import { actorCalled, Duration, notes, Wait } from '@serenity-js/core';
import { Ensure, equals, isPresent } from '@serenity-js/assertions';
import { AddEmployee } from '../tasks/AddEmployee';
import { OpenEmployeeRecord } from '../tasks/OpenEmployeeRecord';
import { EmployeeListRows } from '../questions/EmployeeListRows';
import { PersonalDetails } from '../questions/PersonalDetails';
import { CurrentUser } from '../questions/CurrentUser';
import { IssuedAccount } from '../tasks/IssuedAccount';
import { ScenarioNotes } from '../support/ScenarioNotes';
import { OrangeHrm } from '../api/OrangeHrmApiClient';
import { scenarioOwnership } from '../support/ScenarioOwnership';

const SETTLE = Duration.ofSeconds(15);

When('I add an employee named {string} {string}', async (firstName: string, lastName: string) => {
    const ownership = scenarioOwnership();
    const physical = ownership.employeeName(firstName, lastName);
    ownership.expectEmployeeCreation(physical);
    await actorCalled('User').attemptsTo(
        AddEmployee.named(physical.firstName, physical.lastName),
    );
    ownership.ownEmployee(await OrangeHrm.requireEmployee(physical.firstName, physical.lastName));
});

When('I add an employee named {string} {string} with login details', async (firstName: string, lastName: string) => {
    const ownership = scenarioOwnership();
    const physical = ownership.employeeName(firstName, lastName);
    const username = ownership.username(physical.firstName, physical.lastName);
    ownership.expectEmployeeCreation(physical);
    await actorCalled('User').attemptsTo(
        AddEmployee.withLoginDetails(physical.firstName, physical.lastName, username),
    );
    ownership.ownEmployee(await OrangeHrm.requireEmployee(physical.firstName, physical.lastName));
});

// Pure read-only presence assertion against the currently filtered Employee List
// results (never navigates away or re-searches, so the preceding `When` search is
// genuinely exercised — R-01).
Then('the employee {string} should appear in the employee list', async (name: string) => {
    const physicalName = scenarioOwnership().resolveEmployeeName(name);
    await actorCalled('User').attemptsTo(
        Wait.upTo(SETTLE).until(EmployeeListRows.matching(physicalName), isPresent()),
    );
});

// Assert the persisted name on the record itself, never the success toast: open
// the saved record and read its name heading.
Then('the employee record should show the name {string}', async (name: string) => {
    const physicalName = scenarioOwnership().resolveEmployeeName(name);
    await actorCalled('User').attemptsTo(
        OpenEmployeeRecord.named(physicalName),
        Ensure.that(PersonalDetails.name(), equals(physicalName)),
    );
});

Then('the issued account should be enabled for that employee', async () => {
    await actorCalled('User').attemptsTo(
        IssuedAccount.isEnabledForItsEmployee(),
    );
});

Then('the employee should be able to sign in with the issued account', async () => {
    await actorCalled('User').attemptsTo(
        IssuedAccount.signIn(),
        Ensure.that(
            CurrentUser.name(),
            equals(notes<ScenarioNotes>().get('issuedEmployeeName')),
        ),
    );
});
