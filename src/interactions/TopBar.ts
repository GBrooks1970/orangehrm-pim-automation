import { By, PageElement } from '@serenity-js/web';

export const TopBar = {
    // Present on every authenticated page — proof the session took without
    // depending on any one module's content.
    header: PageElement.located(By.css('.oxd-topbar-header'))
        .describedAs('OrangeHRM top bar'),

    userName: PageElement.located(By.css('.oxd-userdropdown-name'))
        .describedAs('signed-in employee name'),
};
