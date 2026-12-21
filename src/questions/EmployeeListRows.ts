import { By, PageElement } from '@serenity-js/web';
import { employeeRowXpath } from '../interactions/xpath';

// The employee list splits a name across separate first/middle/last cells, so a
// row "matches" a full name when its text contains both the first and last words.
// Returns the first matching row, so the presence assertions read naturally:
// `isPresent()` after an add, `not(isPresent())` after a delete.
export const EmployeeListRows = {
    matching: (name: string) =>
        // Resolve the match in the browser on every poll. Filtering a captured
        // list with per-row Text reads races a refresh that removes those rows:
        // a stale indexed read can consume the entire outer wait budget.
        PageElement.located(By.xpath(employeeRowXpath(name)))
            .describedAs(`employee row matching "${name}"`),
};
