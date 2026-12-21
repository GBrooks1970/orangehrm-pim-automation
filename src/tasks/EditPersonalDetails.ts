import { Duration, Interaction, Task, Wait } from '@serenity-js/core';
import { isPresent, not } from '@serenity-js/assertions';
import { Click, isVisible } from '@serenity-js/web';
import { BrowseTheWebWithPlaywright, PlaywrightPage } from '@serenity-js/playwright';
import { PersonalDetailsPage } from '../interactions/PersonalDetailsPage';

const RENDER = Duration.ofSeconds(15);

// Click Save and wait for OrangeHRM's PUT .../personal-details exchange to finish
// before any caller reloads the page to prove database persistence. This avoids
// racing a fast save against a polling window without treating any HTTP status or
// transient toast as the test oracle.
const savePersonalDetails = () =>
    Interaction.where('#actor saves personal details and waits for the update request to complete', async actor => {
        const currentPage = await BrowseTheWebWithPlaywright.as(actor).currentPage();
        const nativePage = await (currentPage as PlaywrightPage).nativePage();
        const saveResponse = nativePage.waitForResponse(
            response =>
                response.request().method() === 'PUT' &&
                response.url().includes('/personal-details'),
            { timeout: RENDER.inMilliseconds() },
        );
        await Click.on(PersonalDetailsPage.saveButton).performAs(actor);
        await saveResponse;
    });

// Set the nationality on the open Personal Details record and save. Nationality is
// an Oxd dropdown of ~190 options; the chosen one usually renders far down the
// scrollable list, so we wait for it to be present and let Click scroll it into
// view (waiting for visibility would never settle). The caller reloads the page
// and asserts the persisted value, never the transient success toast.
export const EditPersonalDetails = {
    setNationality: (value: string) =>
        Task.where(`#actor sets the nationality to "${value}"`,
            Wait.upTo(RENDER).until(PersonalDetailsPage.formLoader, not(isPresent())),
            Wait.upTo(RENDER).until(PersonalDetailsPage.nationalityDropdown, isVisible()),
            Click.on(PersonalDetailsPage.nationalityDropdown),
            Wait.upTo(RENDER).until(PersonalDetailsPage.optionNamed(value), isPresent()),
            Click.on(PersonalDetailsPage.optionNamed(value)),
            savePersonalDetails(),
            Wait.upTo(RENDER).until(PersonalDetailsPage.formLoader, not(isPresent())),
            Wait.upTo(RENDER).until(PersonalDetailsPage.nationalityDropdown, isVisible()),
        ),
};
