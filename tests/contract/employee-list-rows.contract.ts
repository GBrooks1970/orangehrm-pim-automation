import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Actor, actorCalled, configure, Duration, Wait } from '@serenity-js/core';
import { Ensure, isPresent, not } from '@serenity-js/assertions';
import { BrowseTheWebWithPlaywright } from '@serenity-js/playwright';
import { By, Click, isVisible, PageElement } from '@serenity-js/web';
import { Browser, chromium, Page } from 'playwright';
import { EmployeeListPage } from '../../src/interactions/EmployeeListPage';
import { PersonalDetailsPage } from '../../src/interactions/PersonalDetailsPage';
import { EmployeeListRows } from '../../src/questions/EmployeeListRows';

let browser: Browser;
before(async () => {
    configure({ crew: [] });
    browser = await chromium.launch({ headless: true });
});
after(async () => { await browser?.close(); });

async function withPage(name: string, check: (page: Page, actor: Actor) => Promise<void>) {
    const context = await browser.newContext();
    try {
        const page = await context.newPage();
        page.setDefaultTimeout(3_000);
        const actor = actorCalled(name).whoCan(BrowseTheWebWithPlaywright.usingPage(page));
        await check(page, actor);
    } finally {
        await context.close();
    }
}

test('finds the employee when a populated table is replaced during the assertion', async () => {
    await withPage('Table refresh', async (page, actor) => {
        await page.setContent('<div class="oxd-table-body">' +
            Array.from({ length: 500 }, (_, i) => `<div class="oxd-table-row">Other ${i}</div>`).join('') + '</div>');
        await page.evaluate(() => {
            setTimeout(() => {
                document.querySelector('.oxd-table-body')!.innerHTML =
                    '<div class="oxd-table-row"><div>Aurora</div><div>VegaF911F7</div></div>';
            }, 100);
        });
        await actor.attemptsTo(Wait.upTo(Duration.ofSeconds(1)).until(
            EmployeeListRows.matching('Aurora VegaF911F7'), isPresent(),
        ));
    });
});

test('finds an employee inserted into an initially empty table', async () => {
    await withPage('Delayed employee', async (page, actor) => {
        await page.setContent('<div class="oxd-table-body"></div>');
        await page.evaluate(() => {
            setTimeout(() => {
                document.querySelector('.oxd-table-body')!.innerHTML =
                    '<div class="oxd-table-row">Odis Adalwin04689F</div>';
            }, 100);
        });
        await actor.attemptsTo(Wait.upTo(Duration.ofSeconds(1)).until(
            EmployeeListRows.matching('Odis Adalwin04689F'), isPresent(),
        ));
    });
});

test('requires both name components in the same row and ignores names outside the results', async () => {
    await withPage('Absent employee', async (page, actor) => {
        await page.setContent('<p>Aurora VegaF911F7</p><div class="oxd-table-body">' +
            '<div class="oxd-table-row">Aurora Other</div><div class="oxd-table-row">Other VegaF911F7</div></div>');
        await actor.attemptsTo(Ensure.that(EmployeeListRows.matching('Aurora VegaF911F7'), not(isPresent())));
    });
});

test('matches literal names containing apostrophes and double quotes', async () => {
    await withPage('Quoted employee', async (page, actor) => {
        await page.setContent('<div class="oxd-table-body"><div class="oxd-table-row"></div></div>');
        const name = `D'Arcy O'"Neil`;
        await page.locator('.oxd-table-row').evaluate((row, value) => { row.textContent = value; }, name);
        await actor.attemptsTo(Ensure.that(EmployeeListRows.matching(name), isPresent()));
    });
});

test('row-anchored edit button waits through populated-table replacement instead of clicking stale row 1', async () => {
    await withPage('Row-anchored edit', async (page, actor) => {
        await page.setContent(
            '<div class="oxd-table-body">' +
            '<div class="oxd-table-row"><div>HR</div><div>Admin</div>' +
            '<button data-action="edit-stale"><i class="oxd-icon bi-pencil-fill"></i></button></div>' +
            '</div>',
        );
        await page.evaluate(() => {
            (window as unknown as { clicked: string[] }).clicked = [];
            document.addEventListener('click', event => {
                const button = (event.target as HTMLElement | null)?.closest('button');
                if (button?.dataset.action) {
                    (window as unknown as { clicked: string[] }).clicked.push(button.dataset.action);
                }
            });
            setTimeout(() => {
                document.querySelector('.oxd-table-body')!.innerHTML =
                    '<div class="oxd-table-row"><div>Odis</div><div>Adalwin04689F</div>' +
                    '<button data-action="edit-target"><i class="oxd-icon bi-pencil-fill"></i></button></div>';
            }, 100);
        });

        await actor.attemptsTo(
            Wait.upTo(Duration.ofSeconds(1)).until(EmployeeListPage.editButtonFor('Odis Adalwin04689F'), isPresent()),
            Click.on(EmployeeListPage.editButtonFor('Odis Adalwin04689F')),
        );

        const clicked = await page.evaluate(() => (window as unknown as { clicked: string[] }).clicked);
        assert.deepEqual(clicked, ['edit-target']);
    });
});

test('row-anchored delete button waits through populated-table replacement instead of clicking stale row 1', async () => {
    await withPage('Row-anchored delete', async (page, actor) => {
        await page.setContent(
            '<div class="oxd-table-body">' +
            '<div class="oxd-table-row"><div>HR</div><div>Admin</div>' +
            '<button data-action="delete-stale"><i class="oxd-icon bi-trash"></i></button></div>' +
            '</div>',
        );
        await page.evaluate(() => {
            (window as unknown as { clicked: string[] }).clicked = [];
            document.addEventListener('click', event => {
                const button = (event.target as HTMLElement | null)?.closest('button');
                if (button?.dataset.action) {
                    (window as unknown as { clicked: string[] }).clicked.push(button.dataset.action);
                }
            });
            setTimeout(() => {
                document.querySelector('.oxd-table-body')!.innerHTML =
                    '<div class="oxd-table-row"><div>Odis</div><div>Adalwin04689F</div>' +
                    '<button data-action="delete-target"><i class="oxd-icon bi-trash"></i></button></div>';
            }, 100);
        });

        await actor.attemptsTo(
            Wait.upTo(Duration.ofSeconds(1)).until(EmployeeListPage.deleteButtonFor('Odis Adalwin04689F'), isPresent()),
            Click.on(EmployeeListPage.deleteButtonFor('Odis Adalwin04689F')),
        );

        const clicked = await page.evaluate(() => (window as unknown as { clicked: string[] }).clicked);
        assert.deepEqual(clicked, ['delete-target']);
    });
});

test('autocompleteOptionMatching selects the scenario-owned employee rather than an earlier partial match', async () => {
    await withPage('Partial autocomplete', async (page, actor) => {
        await page.setContent(
            '<div class="oxd-autocomplete-dropdown">' +
            '<div class="oxd-autocomplete-option" data-pick="stale"><span>Odis  AdalwinOLD999</span></div>' +
            '<div class="oxd-autocomplete-option" data-pick="owned"><span>Odis  AdalwinABC123</span></div>' +
            '</div>',
        );
        await page.evaluate(() => {
            (window as unknown as { picked?: string }).picked = undefined;
            document.addEventListener('click', event => {
                const opt = (event.target as HTMLElement | null)?.closest('.oxd-autocomplete-option') as HTMLElement | null;
                if (opt?.dataset.pick) {
                    (window as unknown as { picked?: string }).picked = opt.dataset.pick;
                }
            });
        });

        await actor.attemptsTo(
            Wait.upTo(Duration.ofSeconds(1)).until(
                EmployeeListPage.autocompleteOptionMatching('Odis AdalwinABC123'),
                isVisible(),
            ),
            Click.on(EmployeeListPage.autocompleteOptionMatching('Odis AdalwinABC123')),
        );

        const picked = await page.evaluate(() => (window as unknown as { picked?: string }).picked);
        assert.equal(picked, 'owned');
    });
});

test('noRecordsBanner matches the settled results header and ignores autocomplete dropdown text', async () => {
    await withPage('Settled empty results', async (page, actor) => {
        await page.setContent(
            '<div class="oxd-autocomplete-dropdown"><span>No Records Found</span></div>' +
            '<div class="orangehrm-paper-container">' +
            '<div class="orangehrm-horizontal-padding"><span class="oxd-text oxd-text--span">(1) Record Found</span></div>' +
            '<div class="oxd-table-body"><div class="oxd-table-row">HR Admin</div></div>' +
            '</div>',
        );

        await actor.attemptsTo(Ensure.that(EmployeeListPage.noRecordsBanner, not(isPresent())));

        await page.evaluate(() => {
            setTimeout(() => {
                const container = document.querySelector('.orangehrm-paper-container')!;
                container.querySelector('.orangehrm-horizontal-padding span')!.textContent = 'No Records Found';
                container.querySelector('.oxd-table-body')!.innerHTML = '';
            }, 100);
        });

        await actor.attemptsTo(
            Wait.upTo(Duration.ofSeconds(1)).until(EmployeeListPage.noRecordsBanner, isVisible()),
            Ensure.that(EmployeeListRows.matching('Odis AdalwinABC123'), not(isPresent())),
        );
    });
});

test('PersonalDetailsPage.optionNamed safely matches nationality labels containing apostrophes', async () => {
    await withPage('Quoted nationality option', async (page, actor) => {
        await page.setContent(
            `<div class="oxd-select-dropdown"><div class="oxd-select-option"><span>Cote d'Ivoire</span></div></div>`,
        );

        await actor.attemptsTo(
            Ensure.that(PersonalDetailsPage.optionNamed(`Cote d'Ivoire`), isPresent()),
        );
    });
});

test('negative control (R-02): unanchored [1] edit button clicks stale row 1 before delayed table refresh', async () => {
    await withPage('Unanchored negative control', async (page, actor) => {
        await page.setContent(
            '<div class="oxd-table-body">' +
            '<div class="oxd-table-row"><div>HR</div><div>Admin</div>' +
            '<button data-action="edit-stale"><i class="oxd-icon bi-pencil-fill"></i></button></div>' +
            '</div>',
        );
        await page.evaluate(() => {
            (window as unknown as { clicked: string[] }).clicked = [];
            document.addEventListener('click', event => {
                const button = (event.target as HTMLElement | null)?.closest('button');
                if (button?.dataset.action) {
                    (window as unknown as { clicked: string[] }).clicked.push(button.dataset.action);
                }
            });
            setTimeout(() => {
                document.querySelector('.oxd-table-body')!.innerHTML =
                    '<div class="oxd-table-row"><div>Odis</div><div>Adalwin04689F</div>' +
                    '<button data-action="edit-target"><i class="oxd-icon bi-pencil-fill"></i></button></div>';
            }, 2000);
        });

        const legacyUnanchoredEdit = PageElement.located(By.xpath(
            `(//div[contains(@class,'oxd-table-body')]//button[.//i[contains(@class,'bi-pencil-fill')]])[1]`,
        )).describedAs('legacy unanchored first-row edit button');

        await actor.attemptsTo(
            Wait.upTo(Duration.ofSeconds(2)).until(legacyUnanchoredEdit, isPresent()),
            Click.on(legacyUnanchoredEdit),
        );

        const clicked = await page.evaluate(() => (window as unknown as { clicked: string[] }).clicked);
        assert.deepEqual(clicked, ['edit-stale']);
        assert.notDeepEqual(clicked, ['edit-target']);
    });
});

test('negative control (R-01): pure presence check fails when a non-matching search leaves target row absent', async () => {
    await withPage('Smoke search negative control', async (page, actor) => {
        await page.setContent(
            '<div class="orangehrm-paper-container">' +
            '<div class="orangehrm-horizontal-padding"><span class="oxd-text oxd-text--span">No Records Found</span></div>' +
            '<div class="oxd-table-body"></div>' +
            '</div>',
        );

        await assert.rejects(
            actor.attemptsTo(
                Wait.upTo(Duration.ofMilliseconds(300)).until(
                    EmployeeListRows.matching('Odis AdalwinABC123'),
                    isPresent(),
                ),
            ),
            /Timeout of 300ms has expired while waiting for employee row matching "Odis AdalwinABC123" to become present/,
        );
    });
});
