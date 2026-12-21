import { randomUUID } from 'node:crypto';
import type { EmployeeRecordIdentity } from '../api/OrangeHrmApiPolicy';

export interface ScenarioEmployeeName {
    firstName: string;
    lastName: string;
    fullName: string;
}

export interface ScenarioUserIdentity {
    id: number;
    userName: string;
    employeeEmpNumber: number;
}

const MAX_EMPLOYEE_ID_LENGTH = 10;
const MAX_USERNAME_LENGTH = 40;

const logicalName = (firstName: string, lastName: string): string =>
    `${firstName.trim()} ${lastName.trim()}`;

const employeeNameKey = (firstName: string, lastName: string): string =>
    `${firstName.trim().toLowerCase()}\0${lastName.trim().toLowerCase()}`;

const sanitiseUsernamePart = (value: string, fallback: string): string =>
    value.toLowerCase().replace(/[^a-z0-9]/g, '') || fallback;

/**
 * Scenario-local aliases and exact records owned by the current Cucumber case.
 *
 * Cucumber currently executes this project serially. Hooks begin and end one
 * instance per scenario, so readable Gherkin names can map to collision-resistant
 * SUT identities without leaking those generated values between scenarios.
 */
export class ScenarioOwnership {
    private readonly suffix: string;
    private readonly names = new Map<string, ScenarioEmployeeName>();
    private readonly employeeIds = new Map<string, string>();
    private readonly usernames = new Map<string, string>();
    private readonly pendingEmployees = new Map<string, ScenarioEmployeeName>();
    private readonly employeesByNumber = new Map<number, EmployeeRecordIdentity>();
    private readonly usersById = new Map<number, ScenarioUserIdentity>();

    constructor(token = randomUUID().replace(/-/g, '').toUpperCase()) {
        const normalised = token.replace(/[^A-Z0-9]/gi, '').toUpperCase();
        if (normalised.length < 7) {
            throw new Error('Scenario ownership token must contain at least seven letters or digits.');
        }
        this.suffix = normalised.slice(0, 7);
    }

    employeeName(firstName: string, lastName: string): ScenarioEmployeeName {
        const key = logicalName(firstName, lastName);
        const existing = this.names.get(key);
        if (existing) return existing;

        const suffix = this.suffix.slice(0, 6);
        const physicalLastName = `${lastName.trim().slice(0, 30 - suffix.length)}${suffix}`;
        const allocated = {
            firstName: firstName.trim(),
            lastName: physicalLastName,
            fullName: logicalName(firstName, physicalLastName),
        };
        this.names.set(key, allocated);
        return allocated;
    }

    resolveEmployeeName(name: string): string {
        const normalised = name.trim().replace(/\s+/g, ' ');
        return this.names.get(normalised)?.fullName ?? normalised;
    }

    /**
     * Find a scenario-owned employee whose allocated name matches a partial
     * search term (case-insensitive), or `undefined` when nothing owned matches.
     */
    findOwnedEmployeeMatching(term: string): ScenarioEmployeeName | undefined {
        const needle = term.trim().replace(/\s+/g, ' ').toLowerCase();
        if (!needle) return undefined;

        for (const allocated of this.names.values()) {
            if (
                allocated.firstName.toLowerCase().includes(needle) ||
                allocated.lastName.toLowerCase().includes(needle) ||
                allocated.fullName.toLowerCase().includes(needle)
            ) {
                return allocated;
            }
        }
        return undefined;
    }

    employeeId(logicalId: string): string {
        const existing = this.employeeIds.get(logicalId);
        if (existing) return existing;

        const sequence = this.employeeIds.size + 1;
        if (sequence > 99) {
            throw new Error('Scenario ownership supports at most 99 distinct Employee Ids per scenario.');
        }

        // OrangeHRM's configured Employee Id ceiling is ten characters:
        // "C10" (3) + scenario token slice (5) + two-digit per-key sequence (2).
        const allocated = `C10${this.suffix.slice(0, 5)}${String(sequence).padStart(2, '0')}`;
        if (allocated.length > MAX_EMPLOYEE_ID_LENGTH) {
            throw new Error(`Allocated Employee Id "${allocated}" exceeds ${MAX_EMPLOYEE_ID_LENGTH} characters.`);
        }
        this.employeeIds.set(logicalId, allocated);
        return allocated;
    }

    resolveEmployeeId(logicalId: string): string {
        return this.employeeIds.get(logicalId) ?? logicalId;
    }

    /**
     * Allocate a collision-resistant login username strictly bounded to MySQL's
     * `ohrm_user.user_name varchar(40)` ceiling.
     */
    username(firstName: string, lastName: string): string {
        const key = employeeNameKey(firstName, lastName);
        const existing = this.usernames.get(key);
        if (existing) return existing;

        const sequence = this.usernames.size + 1;
        const uniqueSuffix = sequence === 1
            ? this.suffix.toLowerCase()
            : `${this.suffix.toLowerCase()}${sequence}`;
        const maxBaseLength = MAX_USERNAME_LENGTH - 1 - uniqueSuffix.length;
        const firstPart = sanitiseUsernamePart(firstName, 'emp');
        const lastPart = sanitiseUsernamePart(lastName, 'user');
        const rawBase = `${firstPart}.${lastPart}`;
        const boundedBase = rawBase.length <= maxBaseLength
            ? rawBase
            : rawBase.slice(0, maxBaseLength).replace(/\.+$/, '');
        const allocated = `${boundedBase}.${uniqueSuffix}`;

        if (allocated.length > MAX_USERNAME_LENGTH) {
            throw new Error(`Allocated username "${allocated}" exceeds ${MAX_USERNAME_LENGTH} characters.`);
        }
        this.usernames.set(key, allocated);
        return allocated;
    }

    /**
     * Record a UI-created employee before clicking Save so `After` can find and
     * clean up a persisted record even if a post-save UI wait times out.
     */
    expectEmployeeCreation(employee: ScenarioEmployeeName): void {
        const key = employeeNameKey(employee.firstName, employee.lastName);
        if (!this.pendingEmployees.has(key)) {
            this.pendingEmployees.set(key, employee);
        }
    }

    pendingEmployeeNames(): ScenarioEmployeeName[] {
        return [...this.pendingEmployees.values()];
    }

    ownEmployee(employee: EmployeeRecordIdentity): void {
        const existing = this.employeesByNumber.get(employee.empNumber);
        if (existing && (
            existing.employeeId !== employee.employeeId ||
            existing.firstName !== employee.firstName ||
            existing.lastName !== employee.lastName
        )) {
            throw new Error(`Scenario ownership conflict for employee ${employee.empNumber}.`);
        }
        this.employeesByNumber.set(employee.empNumber, employee);
        this.pendingEmployees.delete(employeeNameKey(employee.firstName, employee.lastName));
    }

    ownUser(user: ScenarioUserIdentity): void {
        const existing = this.usersById.get(user.id);
        if (existing && (
            existing.userName !== user.userName ||
            existing.employeeEmpNumber !== user.employeeEmpNumber
        )) {
            throw new Error(`Scenario ownership conflict for system user ${user.id}.`);
        }
        this.usersById.set(user.id, user);
    }

    ownedEmployees(): EmployeeRecordIdentity[] {
        return [...this.employeesByNumber.values()];
    }

    ownedUsers(): ScenarioUserIdentity[] {
        return [...this.usersById.values()];
    }
}

let activeScenario: ScenarioOwnership | undefined;

export const beginScenarioOwnership = (token?: string): ScenarioOwnership => {
    if (activeScenario) {
        throw new Error('The previous scenario ownership registry was not closed.');
    }
    activeScenario = new ScenarioOwnership(token);
    return activeScenario;
};

export const scenarioOwnership = (): ScenarioOwnership => {
    if (!activeScenario) {
        throw new Error('Scenario ownership is unavailable outside an active Cucumber scenario.');
    }
    return activeScenario;
};

export const endScenarioOwnership = (): void => {
    activeScenario = undefined;
};
