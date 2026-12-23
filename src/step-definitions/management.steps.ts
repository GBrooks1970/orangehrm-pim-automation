import { When, Then } from '@cucumber/cucumber';
import { actorCalled, Duration, Wait } from '@serenity-js/core';
import { Ensure, equals, isPresent, not } from '@serenity-js/assertions';
import { isVisible, Page } from '@serenity-js/web';
import { SearchForEmployee } from '../tasks/SearchForEmployee';
import { OpenEmployeeRecord } from '../tasks/OpenEmployeeRecord';
import { EditPersonalDetails } from '../tasks/EditPersonalDetails';
import { DeleteEmployee } from '../tasks/DeleteEmployee';
import { EmployeeListPage } from '../interactions/EmployeeListPage';
import { PersonalDetailsPage } from '../interactions/PersonalDetailsPage';
import { EmployeeListRows } from '../questions/EmployeeListRows';
import { PersonalDetails } from '../questions/PersonalDetails';
import { scenarioOwnership } from '../support/ScenarioOwnership';

const SETTLE = Duration.ofSeconds(15);

When('I search the employee list for {string}', async (term: string) => {
    const ownership = scenarioOwnership();
    const normalised = term.trim().replace(/\s+/g, ' ');
    const physicalExact = ownership.resolveEmployeeName(term);
    if (physicalExact !== normalised) {
        await actorCalled('User').attemptsTo(
            SearchForEmployee.selecting(physicalExact),
        );
        return;
    }

    const matchingOwned = ownership.findOwnedEmployeeMatching(term);
    if (matchingOwned) {
        await actorCalled('User').attemptsTo(
            SearchForEmployee.selecting(term, matchingOwned.fullName),
        );
        return;
    }

    await actorCalled('User').attemptsTo(
        SearchForEmployee.byNameText(term),
    );
});

When('I open the record for {string}', async (name: string) => {
    const physicalName = scenarioOwnership().resolveEmployeeName(name);
    await actorCalled('User').attemptsTo(
        OpenEmployeeRecord.named(physicalName),
    );
});

When('I set the nationality to {string}', async (value: string) => {
    await actorCalled('User').attemptsTo(
        EditPersonalDetails.setNationality(value),
    );
});

// Reload Personal Details before asserting so the test proves database persistence
// rather than passing on unsaved client-side dropdown text (R-03).
Then('the employee record should show the nationality {string}', async (value: string) => {
    await actorCalled('User').attemptsTo(
        Page.current().reload(),
        Wait.upTo(SETTLE).until(PersonalDetailsPage.nameHeading, isVisible()),
        Wait.upTo(SETTLE).until(PersonalDetailsPage.formLoader, not(isPresent())),
        Wait.upTo(SETTLE).until(PersonalDetailsPage.nationalityDropdown, isVisible()),
        Wait.upTo(SETTLE).until(PersonalDetails.nationality(), equals(value)),
    );
});

When('I delete the employee {string}', async (name: string) => {
    const physicalName = scenarioOwnership().resolveEmployeeName(name);
    await actorCalled('User').attemptsTo(
        DeleteEmployee.named(physicalName),
    );
});

// Assert the settled, post-delete state: re-search, wait for the table loader to
// finish and the results-area "No Records Found" banner to appear (never a vacuous
// poll while the table is still loading), then confirm the row is absent (R-02).
Then('the employee {string} should not appear in the employee list', async (name: string) => {
    const physicalName = scenarioOwnership().resolveEmployeeName(name);
    await actorCalled('User').attemptsTo(
        SearchForEmployee.byNameText(physicalName),
        Wait.upTo(SETTLE).until(EmployeeListPage.tableLoader, not(isPresent())),
        Wait.upTo(SETTLE).until(EmployeeListPage.noRecordsBanner, isVisible()),
        Ensure.that(EmployeeListRows.matching(physicalName), not(isPresent())),
    );
});
