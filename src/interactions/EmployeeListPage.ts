import { By, PageElement, PageElements } from '@serenity-js/web';
import { webUrl } from '../serenity.config';
import { autocompleteOptionXpath, employeeRowXpath } from './xpath';

// The PIM "Employee List" — the search filters and the results table. The
// Employee Name filter is a debounced autocomplete; SearchForEmployee waits for
// the option to render before selecting (docs/screenplay-guide.md).
export const EmployeeListPage = {
    url: (): string => webUrl('pim/viewEmployeeList'),

    nameFilter: PageElement.located(By.xpath(
        `//label[normalize-space(.)='Employee Name']/ancestor::div[contains(@class,'oxd-input-group')]//input`))
        .describedAs('Employee Name filter'),

    // The debounced autocomplete that drops under the name filter, its loading
    // placeholder, and an option matched by the expected employee's name.
    autocompleteDropdown: PageElement.located(By.css('.oxd-autocomplete-dropdown'))
        .describedAs('employee-name autocomplete dropdown'),
    autocompleteSearching: PageElement.located(By.xpath(
        `//div[contains(concat(' ', normalize-space(@class), ' '), ' oxd-autocomplete-dropdown ')]` +
        `//*[contains(normalize-space(.), 'Searching')]`))
        .describedAs('employee-name autocomplete searching indicator'),
    autocompleteOptionMatching: (name: string) => PageElement.located(By.xpath(autocompleteOptionXpath(name)))
        .describedAs(`employee-name autocomplete option matching "${name}"`),

    searchButton: PageElement.located(By.xpath(`//button[normalize-space(.)='Search']`))
        .describedAs('Search button'),

    // Rows of the results table.
    resultRows: PageElements.located(By.css('.oxd-table-body .oxd-table-row'))
        .describedAs('employee list rows'),

    tableLoader: PageElement.located(By.css('.oxd-table-loader'))
        .describedAs('employee list loading indicator'),

    // Shown in the results-area record-count header when a filter matches nothing —
    // scoped to the paper container so it never matches the autocomplete dropdown.
    noRecordsBanner: PageElement.located(By.xpath(
        `//div[contains(concat(' ', normalize-space(@class), ' '), ' orangehrm-paper-container ')]` +
        `//span[normalize-space(.)='No Records Found']`))
        .describedAs('"No Records Found" banner'),

    // Row-anchored per-employee actions: composed on the same browser-native row
    // predicate as EmployeeListRows.matching so an action cannot click a stale
    // row-1 button while a search refresh is still replacing the table body.
    editButtonFor: (name: string) => PageElement.located(By.xpath(
        `${employeeRowXpath(name)}//button[.//i[contains(@class,'bi-pencil-fill')]]`))
        .describedAs(`edit (open record) button for "${name}"`),
    deleteButtonFor: (name: string) => PageElement.located(By.xpath(
        `${employeeRowXpath(name)}//button[.//i[contains(@class,'bi-trash')]]`))
        .describedAs(`delete button for "${name}"`),

    // The deletion confirmation modal.
    confirmDeleteButton: PageElement.located(By.xpath(`//button[normalize-space(.)='Yes, Delete']`))
        .describedAs('"Yes, Delete" confirmation button'),
};
