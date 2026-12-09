
const { By, until } = require("selenium-webdriver");

class LoginPage {
    constructor(driver) {
        this.driver = driver;

        // Login fields
        this.email = By.css("input[placeholder='Email Address']");
        this.password = By.css("input[placeholder='Password']");

        this.loginButton = By.xpath(
            "//button[normalize-space()='Sign In']"
        );

        // Dashboard elements
        this.dashboardWelcome = By.xpath(
            "//*[normalize-space()='Welcome to WCS Express']"
        );

        this.forgotPassword = By.xpath(
            "//p[contains(text(),'Forgot password')]"
        );

        this.errorToast = By.xpath(
            "//*[contains(text(),'Invalid email or password')]"
        );
    }

    // ==========================================
    // OPEN LOGIN PAGE
    // ==========================================
    async open() {
        await this.driver.get(
            "https://wcscustomerportal.azurewebsites.net/login?RCS"
        );

        await this.driver.wait(
            async () => {
                const state = await this.driver.executeScript(
                    "return document.readyState;"
                );
                return state === "complete";
            },
            30000
        );

        await this.driver.wait(
            until.elementLocated(this.email),
            20000
        );

        await this.driver.sleep(1000);
    }

    // ==========================================
    // FIND VISIBLE + ENABLED ELEMENT
    // ==========================================
    async findInteractable(locator, timeout = 20000) {
        return await this.driver.wait(
            async () => {
                const elements = await this.driver.findElements(locator);

                for (const element of elements) {
                    try {
                        const displayed = await element.isDisplayed();
                        const enabled = await element.isEnabled();

                        if (displayed && enabled) {
                            return element;
                        }
                    } catch (error) {
                        // Element may have been replaced by React.
                    }
                }

                return false;
            },
            timeout
        );
    }

    // ==========================================
    // ENTER EMAIL
    // ==========================================
    async enterEmail(email) {
        console.log("Entering Email...");

        const textbox = await this.findInteractable(this.email);

        await this.driver.executeScript(
            "arguments[0].scrollIntoView({block:'center'});",
            textbox
        );

        try {
            await textbox.click();
            await textbox.clear();
            await textbox.sendKeys(email);
        } catch (error) {
            console.log("Using JavaScript input for email...");

            await this.driver.executeScript(
                `
                const input = arguments[0];
                const value = arguments[1];

                const setter = Object.getOwnPropertyDescriptor(
                    HTMLInputElement.prototype,
                    "value"
                ).set;

                setter.call(input, value);

                input.dispatchEvent(
                    new Event("input", { bubbles: true })
                );

                input.dispatchEvent(
                    new Event("change", { bubbles: true })
                );
                `,
                textbox,
                email
            );
        }

        await this.driver.wait(
            async () => {
                try {
                    return await textbox.getAttribute("value") === email;
                } catch (error) {
                    return false;
                }
            },
            10000,
            "Email was not entered successfully."
        );

        console.log("✓ Email entered");
    }

    // ==========================================
    // ENTER PASSWORD
    // ==========================================
    async enterPassword(password) {
        console.log("Entering Password...");

        const textbox = await this.findInteractable(this.password);

        await this.driver.executeScript(
            "arguments[0].scrollIntoView({block:'center'});",
            textbox
        );

        try {
            await textbox.click();
            await textbox.clear();
            await textbox.sendKeys(password);
        } catch (error) {
            console.log("Using JavaScript input for password...");

            await this.driver.executeScript(
                `
                const input = arguments[0];
                const value = arguments[1];

                const setter = Object.getOwnPropertyDescriptor(
                    HTMLInputElement.prototype,
                    "value"
                ).set;

                setter.call(input, value);

                input.dispatchEvent(
                    new Event("input", { bubbles: true })
                );

                input.dispatchEvent(
                    new Event("change", { bubbles: true })
                );
                `,
                textbox,
                password
            );
        }

        await this.driver.wait(
            async () => {
                try {
                    return await textbox.getAttribute("value") === password;
                } catch (error) {
                    return false;
                }
            },
            10000,
            "Password was not entered successfully."
        );

        console.log("✓ Password entered");
    }

    // ==========================================
    // CLICK SIGN IN
    // ==========================================
    async clickLogin() {
        console.log("Clicking Sign In...");

        const button = await this.findInteractable(this.loginButton);

        await this.driver.executeScript(
            "arguments[0].scrollIntoView({block:'center'});",
            button
        );

        try {
            await button.click();
        } catch (error) {
            console.log("Using JavaScript click...");

            await this.driver.executeScript(
                "arguments[0].click();",
                button
            );
        }

        console.log("✓ Sign In button clicked");
    }

    // ==========================================
    // LOGIN - WITHOUT CAPTCHA
    // ==========================================
    async login(email, password) {
        if (!email || !password) {
            throw new Error(
                "Login failed: email or password is missing."
            );
        }

        console.log("Starting login process...");
        console.log("Login email:", email);

        // Step 1: Enter email
        await this.enterEmail(email);

        // Step 2: Enter password
        await this.enterPassword(password);

        // Step 3: Click Sign In directly
        await this.clickLogin();

        // Step 4: Wait for dashboard
        await this.waitForDashboard(30000);

        console.log("✓ Login Successful");
    }

    // ==========================================
    // VERIFY DASHBOARD
    // ==========================================
    async waitForDashboard(timeout = 30000) {
        console.log("Waiting for WCS Express dashboard...");

        await this.driver.wait(
            until.urlIs(
                "https://wcscustomerportal.azurewebsites.net/"
            ),
            timeout,
            "Dashboard URL did not load."
        );

        console.log("✓ Dashboard URL detected.");

        const dashboardElement = await this.driver.wait(
            until.elementLocated(this.dashboardWelcome),
            timeout,
            "Dashboard welcome message was not found."
        );

        await this.driver.wait(
            until.elementIsVisible(dashboardElement),
            timeout
        );

        console.log("✓ WCS Express dashboard is displayed.");

        return dashboardElement;
    }

    // ==========================================
    // ERROR MESSAGE
    // ==========================================
    async getErrorMessage() {
        const error = await this.driver.wait(
            until.elementLocated(this.errorToast),
            10000
        );

        return await error.getText();
    }
}

module.exports = LoginPage;