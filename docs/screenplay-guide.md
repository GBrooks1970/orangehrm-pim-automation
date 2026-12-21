# Screenplay guide

This covers the Serenity/JS Screenplay implementation for the PIM suite over Playwright and
Cucumber. The rationale for Screenplay over Page Objects is ADR-0001; for Serenity/JS over a
hand-rolled pattern, ADR-0001 and the framework choice in the implementation plan.

## Actor lifecycle

**Location:** `src/hooks/browser.hooks.ts`

The actor is created on the first `actorCalled('User')` in a scenario. The browser is
launched once for the whole run in `BeforeAll`. A `Before` hook starts a scenario ownership
registry, resets browser state (cookies and storage), and engages the actor. `After` deletes only
exact records captured by that registry and verifies captured users are inactive; `AfterAll`
closes the browser.

```typescript
// src/hooks/browser.hooks.ts
let browser: Browser;

BeforeAll(async () => {
    assertLocalExecutionTarget(BASE_URL);
    browser = await chromium.launch({ headless: (process.env.HEADLESS ?? 'true') === 'true' });
    await OrangeHrm.authenticate();   // admin session cookie, once per run (ADR-0003)
});

Before(async () => {
    beginScenarioOwnership();
    // reset cookies + storage on the reused context so login and search state
    // do not leak across scenarios
    engage(Cast.where(actor =>
        actor.whoCan(
            BrowseTheWebWithPlaywright.using(browser),
            TakeNotes.usingAnEmptyNotepad<ScenarioNotes>(),
        )
    ));
});

After(async () => {
    try {
        const ownership = scenarioOwnership();
        // Also look up pending UI-created employees so a post-save UI timeout still cleans up.
        for (const employee of ownership.ownedEmployees().reverse()) {
            await OrangeHrm.deleteOwnedEmployee(employee); // exact identity guard
        }
    } finally {
        endScenarioOwnership();
    }
});

AfterAll(async () => { await browser.close(); });
```

**Do not launch the browser per scenario.** Launching in `Before` and closing in `After`
leaves only the first scenario passing; the rest fail at first navigation with a
closed-browser error. Launch once, close once.

**Why hooks, not `configure({ actors })`:** `Cast.where` is synchronous and
`chromium.launch()` is async, so the launch lives in `BeforeAll` and engagement in `Before`.

## Abilities

| Ability | Package | Role |
|---|---|---|
| `BrowseTheWebWithPlaywright` | `@serenity-js/playwright` | Drive the PIM UI |
| `TakeNotes` | `@serenity-js/core` | Retain generated account and employee identity within one scenario |

The actor is given browsing and a fresh typed notepad for each scenario. API setup and cleanup
(authentication, unique creation, exact read-back, and guarded deletion) run
through a dedicated module-level client (`src/api/OrangeHrmApiClient.ts`), deliberately outside
the Screenplay actor model — see [ADR-0003](adr/0003-api-driven-setup.md) for the rationale.
OrangeHRM's REST API v2 authenticates with the logged-in session `Cookie` header only (the CSRF
`_token` is used only during the initial `POST auth/validate` login exchange); the Open Source
edition has no static bearer token. So `OrangeHrm.authenticate()` performs the login exchange once
in `BeforeAll` (requiring a 3xx redirect to a non-login, non-installer `Location`), captures the
session cookie, and reuses it for create, verify, and cleanup calls. The Background step
`Given an employee "X" exists` maps `X` to a unique physical name, POSTs it to the employee
endpoint, and registers the exact returned `empNumber`; `the employee should appear in the employee
list` resolves the same alias and remains a pure read-only UI assertion on the filtered results.

## Interactions, Tasks and Questions

`src/interactions/` holds static `PageElement` target maps, one file per page area (`LoginPage`,
`TopBar`, `AddEmployeePage`, `EmployeeListPage`, `PersonalDetailsPage`), plus shared XPath literal
escaping and row-matching helpers (`xpath.ts`). Keeping selectors here, out of the feature files,
means an OrangeHRM restyle changes one file; small task-specific `Interaction.where(...)`
activities live alongside their owning Tasks (`AddEmployee`, `EditPersonalDetails`,
`IssuedAccount`).

| Task | Description |
|---|---|
| `LogInAsAdmin.now()` | Inject the authenticated admin session cookie into the browser and open the dashboard (`TopBar.header`); it does not drive the login form |
| `AddEmployee.named(first, last)` | Open Add Employee, fill the name, and save |
| `AddEmployee.withLoginDetails(first, last, username)` | Create the employee and a bounded (`<= 40`-char) scenario-owned enabled account; retain the issued identity in scenario notes and mask its password |
| `IssuedAccount.isEnabledForItsEmployee()` / `.signIn()` | Verify the exact enabled username/employee association via the admin API, then clear the admin session and perform a real employee login |
| `SearchForEmployee.selecting(term, expectedOption)` | Enter the employee-list filter (full physical name or partial term), wait for and select the matching autocomplete suggestion, then search |
| `SearchForEmployee.byNameText(name)` | Enter the filter, wait for the autocomplete `"Searching...."` indicator to settle, and search on the typed text — for confirming an absence or non-matching query |
| `OpenEmployeeRecord.named(name)` | Filter for the employee and click the row-anchored edit button (`EmployeeListPage.editButtonFor(name)`) to open Personal Details |
| `EditPersonalDetails.setNationality(value)` | On the already-open Personal Details record, select the escaped nationality option, click Save, and wait for `PUT .../personal-details` and the form loader to finish before the step reloads the page |
| `DeleteEmployee.named(name)` | Filter for the employee, click the row-anchored delete button (`EmployeeListPage.deleteButtonFor(name)`), and confirm deletion |

| Question | Returns | Assertion pattern |
|---|---|---|
| `EmployeeListRows.matching(name)` | The first matching list row (`PageElement`) | `isPresent()` / `not(isPresent())` |
| `PersonalDetails.name()` | The generated physical name on the record | `equals(scenarioOwnership().resolveEmployeeName("Aurora Vega"))` |
| `PersonalDetails.nationality()` | The persisted nationality after reloading Personal Details | `equals("British")` |
| `ValidationMessage.forField(field)` | The field's error text | `includes("Required")` |
| `CurrentUser.name()` | The signed-in employee's top-bar name | `equals(notes().get("issuedEmployeeName"))` |

Assert on the persisted record and the list row, never on the post-save success toast, which
fades on a timer and races the assertion.

## Vue-specific async patterns

**Wait on state, never on the clock.** Every route or form transition waits for the next
element before proceeding. Never use `page.waitForTimeout`; never rely on Serenity's bare
`Wait.until` default ceiling, which a cold SPA exceeds.

```typescript
Click.on(AddEmployeePage.saveButton),
Wait.upTo(Duration.ofSeconds(15))
    .until(PersonalDetailsPage.nameHeading, isVisible()),  // SPA routes to the record
```

**Debounced autocomplete.** The employee-name filter is a debounced async lookup; wait for
the option to render before asserting or selecting:

```typescript
Enter.theValue(term).into(EmployeeListPage.nameFilter),
Wait.upTo(Duration.ofSeconds(15))
    .until(EmployeeListPage.autocompleteOptionMatching(expectedOption), isVisible()),
```

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Timeout on the add-employee form | `BASE_URL` unreachable, or the SPA still booting | Confirm the stack is up; cold renders need the explicit `Wait.upTo` ceilings |
| Only the first scenario passes | Browser launched/closed per scenario | Launch once in `BeforeAll`, close in `AfterAll` |
| Search returns nothing | Asserting before the debounced lookup rendered | Wait for the result row before asserting |
| Duplicate-id scenario passes wrongly | The unique prerequisite Employee Id was not persisted or the UI reused a different value | Confirm the API read-back and UI step resolve the same scenario-owned Employee Id |
| Assertion races a vanishing toast | Asserting on the success toast | Assert on the list row or the record instead |
