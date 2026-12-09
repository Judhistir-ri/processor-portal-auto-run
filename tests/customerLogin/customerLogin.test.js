
const { expect } = require("chai");
const getDriver = require("../../utils/driver");
const LoginPage = require("../../pages/CustomerLogin");

describe("Customer Login Module", function () {

    this.timeout(180000);

    let driver;
    let login;

    before(async () => {
        driver = await getDriver();

        login = new LoginPage(driver);

        await login.open();
    });

    after(async () => {
        if (driver) {
            await driver.quit();
        }
    });

    it("Should login successfully with valid email and password", async () => {

        // ==========================================
        // STEP 1 - ENTER EMAIL
        // ==========================================

        await login.enterEmail(process.env.WCS_EMAIL);


        // ==========================================
        // STEP 2 - ENTER PASSWORD
        // ==========================================

        await login.enterPassword(process.env.WCS_PASSWORD);


        // ==========================================
        // STEP 3 - CLICK SIGN IN
        // ==========================================

        await login.clickLogin();

        console.log("✓ Sign In clicked.");


        // ==========================================
        // STEP 4 - WAIT FOR DASHBOARD
        // ==========================================

        await login.waitForDashboard(30000);


        // ==========================================
        // STEP 5 - VERIFY URL
        // ==========================================

        const currentUrl = await driver.getCurrentUrl();

        console.log("Current URL:", currentUrl);

        expect(currentUrl).to.equal(
            "https://wcscustomerportal.azurewebsites.net/"
        );


        // ==========================================
        // STEP 6 - VERIFY DASHBOARD
        // ==========================================

        const dashboardText = await driver
            .findElement(login.dashboardWelcome)
            .getText();

        expect(dashboardText).to.equal(
            "Welcome to WCS Express"
        );


        console.log("");
        console.log("==========================================");
        console.log("✓ EMAIL ENTERED");
        console.log("✓ PASSWORD ENTERED");
        console.log("✓ SIGN IN CLICKED");
        console.log("✓ DASHBOARD LOADED");
        console.log("✓ WELCOME TO WCS EXPRESS DISPLAYED");
        console.log("==========================================");

    });
});