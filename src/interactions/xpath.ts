/** Encode an arbitrary string as a safe XPath 1.0 string literal (handles apostrophes and quotes). */
export const xpathLiteral = (value: string): string => value.includes("'")
    ? `concat('${value.split("'").join(`', "'", '`)}')`
    : `'${value}'`;

/**
 * Build a browser-native XPath matching the first Employee List table row whose
 * text contains both the first and last words of `name`.
 */
export const employeeRowXpath = (name: string): string => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) {
        throw new Error('Employee row selector requires a non-empty employee name.');
    }
    const first = parts[0];
    const last = parts[parts.length - 1];
    return `(//div[contains(concat(' ', normalize-space(@class), ' '), ' oxd-table-body ')]` +
        `//div[contains(concat(' ', normalize-space(@class), ' '), ' oxd-table-row ')` +
        ` and contains(., ${xpathLiteral(first)}) and contains(., ${xpathLiteral(last)})])[1]`;
};

/**
 * Build a browser-native XPath matching an employee-name autocomplete option
 * whose text contains both the first and last words of `name`.
 */
export const autocompleteOptionXpath = (name: string): string => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) {
        throw new Error('Autocomplete option selector requires a non-empty employee name.');
    }
    const first = parts[0];
    const last = parts[parts.length - 1];
    return `(//div[contains(concat(' ', normalize-space(@class), ' '), ' oxd-autocomplete-dropdown ')]` +
        `//div[contains(concat(' ', normalize-space(@class), ' '), ' oxd-autocomplete-option ')` +
        ` and contains(., ${xpathLiteral(first)}) and contains(., ${xpathLiteral(last)})])[1]`;
};
