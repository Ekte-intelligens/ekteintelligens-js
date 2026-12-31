// Jest setup file
// You can add global mocks here if needed

// Cart capture needs two things since the consent work: the organization's
// confirmation of its privacy policy, and the visitor's agreement (see
// src/tools/cart-consent.ts). The suites written before that are about
// capture itself, so they run as a campaign where both are in place. Suites
// named *consent* test the real thing.
import { CartConsent } from "../src/tools/cart-consent";

beforeEach(() => {
    CartConsent.reset();
    const testPath = expect.getState().testPath ?? "";
    if (/consent/i.test(testPath.split(/[\\/]/).pop() ?? "")) {
        return;
    }
    jest.spyOn(CartConsent, "isPrivacyPolicyConfirmed").mockReturnValue(true);
    jest.spyOn(CartConsent, "isGranted").mockReturnValue(true);
    jest.spyOn(CartConsent, "current").mockReturnValue({
        granted: true,
        source: "external",
        at: "2027-01-01T00:00:00.000Z",
    });
    jest.spyOn(CartConsent, "needsAnswer").mockReturnValue(false);
    jest.spyOn(CartConsent, "showsCheckbox").mockReturnValue(false);
});
