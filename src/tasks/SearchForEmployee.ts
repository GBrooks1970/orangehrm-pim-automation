import { Duration, Interaction, Task, Wait } from '@serenity-js/core';
import { isPresent, not } from '@serenity-js/assertions';
import { Click, Enter, Navigate, isVisible } from '@serenity-js/web';
import { BrowseTheWebWithPlaywright, PlaywrightPage } from '@serenity-js/playwright';
import { EmployeeListPage } from '../interactions/EmployeeListPage';

const RENDER = Duration.ofSeconds(15);

// Submit the employee-list search and wait for the filtered GET /api/v2/pim/employees
// response before callers inspect or click rows. Without waiting for the search
// exchange to settle, a newly created/seeded employee already visible in the initial
// unfiltered table can match immediately and detach mid-scroll when Vue replaces
// .oxd-table-body with the filtered results.
const submitSearch = () =>
    Interaction.where('#actor submits the employee search and waits for results to load', async actor => {
        const currentPage = await BrowseTheWebWithPlaywright.as(actor).currentPage();
        const nativePage = await (currentPage as PlaywrightPage).nativePage();
        const searchResponse = nativePage.waitForResponse(
            response =>
                response.request().method() === 'GET' &&
                response.url().includes('/api/v2/pim/employees'),
            { timeout: RENDER.inMilliseconds() },
        );
        await Click.on(EmployeeListPage.searchButton).performAs(actor);
        await searchResponse;
    });

// Filter the employee list by name. The Employee Name field is a debounced async
// autocomplete, so we wait on element state before searching rather than racing
// the debounce (docs/screenplay-guide.md) — never a hard wait.
export const SearchForEmployee = {
    // For an employee that exists: enter the search term (full physical name or
    // partial term), wait for the matching autocomplete suggestion to render,
    // select that exact option (binding the filter to that employee), then search
    // and wait for the filtered table response to settle.
    selecting: (term: string, expectedOption = term) =>
        Task.where(`#actor searches the employee list for "${term}"`,
            Navigate.to(EmployeeListPage.url()),
            Wait.upTo(RENDER).until(EmployeeListPage.nameFilter, isVisible()),
            Enter.theValue(term).into(EmployeeListPage.nameFilter),
            Wait.upTo(RENDER).until(EmployeeListPage.autocompleteOptionMatching(expectedOption), isVisible()),
            Click.on(EmployeeListPage.autocompleteOptionMatching(expectedOption)),
            Wait.upTo(RENDER).until(EmployeeListPage.tableLoader, not(isPresent())),
            submitSearch(),
            Wait.upTo(RENDER).until(EmployeeListPage.tableLoader, not(isPresent())),
        ),

    // For confirming an absence (e.g. after a delete) or querying a term with no
    // expected autocomplete selection: wait for the autocomplete lookup to settle
    // past "Searching....", submit the search on the typed text, and wait for the
    // filtered table response to settle.
    byNameText: (name: string) =>
        Task.where(`#actor searches the employee list for "${name}"`,
            Navigate.to(EmployeeListPage.url()),
            Wait.upTo(RENDER).until(EmployeeListPage.nameFilter, isVisible()),
            Enter.theValue(name).into(EmployeeListPage.nameFilter),
            Wait.upTo(RENDER).until(EmployeeListPage.autocompleteDropdown, isVisible()),
            Wait.upTo(RENDER).until(EmployeeListPage.autocompleteSearching, not(isPresent())),
            Wait.upTo(RENDER).until(EmployeeListPage.tableLoader, not(isPresent())),
            submitSearch(),
            Wait.upTo(RENDER).until(EmployeeListPage.tableLoader, not(isPresent())),
        ),
};
