import { Duration, Task, Wait } from '@serenity-js/core';
import { isPresent, not } from '@serenity-js/assertions';
import { Click, Enter, Navigate, isVisible } from '@serenity-js/web';
import { EmployeeListPage } from '../interactions/EmployeeListPage';

const RENDER = Duration.ofSeconds(15);

// Filter the employee list by name. The Employee Name field is a debounced async
// autocomplete, so we wait on element state before searching rather than racing
// the debounce (docs/screenplay-guide.md) — never a hard wait.
export const SearchForEmployee = {
    // For an employee that exists: enter the search term (full physical name or
    // partial term), wait for the matching autocomplete suggestion to render,
    // select that exact option (binding the filter to that employee), then search.
    selecting: (term: string, expectedOption = term) =>
        Task.where(`#actor searches the employee list for "${term}"`,
            Navigate.to(EmployeeListPage.url()),
            Wait.upTo(RENDER).until(EmployeeListPage.nameFilter, isVisible()),
            Enter.theValue(term).into(EmployeeListPage.nameFilter),
            Wait.upTo(RENDER).until(EmployeeListPage.autocompleteOptionMatching(expectedOption), isVisible()),
            Click.on(EmployeeListPage.autocompleteOptionMatching(expectedOption)),
            Click.on(EmployeeListPage.searchButton),
        ),

    // For confirming an absence (e.g. after a delete) or querying a term with no
    // expected autocomplete selection: wait for the autocomplete lookup to settle
    // past "Searching...." and submit the search on the typed text.
    byNameText: (name: string) =>
        Task.where(`#actor searches the employee list for "${name}"`,
            Navigate.to(EmployeeListPage.url()),
            Wait.upTo(RENDER).until(EmployeeListPage.nameFilter, isVisible()),
            Enter.theValue(name).into(EmployeeListPage.nameFilter),
            Wait.upTo(RENDER).until(EmployeeListPage.autocompleteDropdown, isVisible()),
            Wait.upTo(RENDER).until(EmployeeListPage.autocompleteSearching, not(isPresent())),
            Click.on(EmployeeListPage.searchButton),
        ),
};
