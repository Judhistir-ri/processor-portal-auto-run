
const { By, until } = require("selenium-webdriver");

class LoginPage {
  constructor(driver) {
    this.driver = driver;

    // Login Page Locators
    this.emailInput = By.id("email");
    this.passwordInput = By.id("password");
    this.signInForm = By.id("signIn");

    this.signInButton = By.xpath(
      "//form[@id='signIn']//button[contains(normalize-space(), 'Sign In')]"
    );

    // Security Advisory close button
    this.securityAdvisoryClose = By.id("cacheAdvisoryOk");
  }

  // Open Login Page
  async open() {
    await this.driver.get(process.env.BASE_URL);

    await this.driver.wait(
      until.elementLocated(this.emailInput),
      15000
    );
  }

  // Close Security Advisory if displayed
  async closeSecurityAdvisoryIfDisplayed() {
    try {
      const closeButton = await this.driver.findElement(
        this.securityAdvisoryClose
      );

      if (await closeButton.isDisplayed()) {
        await closeButton.click();
        console.log("Security Advisory closed.");
      }
    } catch (error) {
      console.log("Security Advisory not displayed.");
    }
  }

  // Verify Login Page Elements
  async verifyLoginPage() {
    console.log("\n========== VERIFY LOGIN PAGE ==========");

    const emailField = await this.driver.wait(
      until.elementLocated(this.emailInput),
      15000,
      "Email input was not found."
    );

    const passwordField = await this.driver.wait(
      until.elementLocated(this.passwordInput),
      15000,
      "Password input was not found."
    );

    const signInForm = await this.driver.wait(
      until.elementLocated(this.signInForm),
      15000,
      "Sign In form was not found."
    );

    const signInButton = await this.driver.wait(
      until.elementLocated(this.signInButton),
      15000,
      "Sign In button was not found."
    );

    await this.driver.wait(
      until.elementIsVisible(emailField),
      10000
    );

    await this.driver.wait(
      until.elementIsVisible(passwordField),
      10000
    );

    await this.driver.wait(
      until.elementIsVisible(signInForm),
      10000
    );

    await this.driver.wait(
      until.elementIsVisible(signInButton),
      10000
    );

    console.log("✓ Email field is displayed.");
    console.log("✓ Password field is displayed.");
    console.log("✓ Sign In form is displayed.");
    console.log("✓ Sign In button is displayed.");
    console.log("✓ Login page verification successful.");

    return true;
  }

  // Enter Email
  async enterEmail(email) {
    const emailField = await this.driver.wait(
      until.elementLocated(this.emailInput),
      10000
    );

    await this.driver.wait(
      until.elementIsVisible(emailField),
      10000
    );

    await emailField.clear();
    await emailField.sendKeys(email);

    console.log("Email entered successfully.");
  }

  // Enter Password
  async enterPassword(password) {
    const passwordField = await this.driver.wait(
      until.elementLocated(this.passwordInput),
      10000
    );

    await this.driver.wait(
      until.elementIsVisible(passwordField),
      10000
    );

    await passwordField.clear();
    await passwordField.sendKeys(password);

    console.log("Password entered successfully.");
  }

  // Click Sign In
  async clickSignIn() {
    const button = await this.driver.wait(
      until.elementLocated(this.signInButton),
      10000
    );

    await this.driver.wait(
      until.elementIsVisible(button),
      10000
    );

    await this.driver.wait(
      until.elementIsEnabled(button),
      10000
    );

    await button.click();

    console.log("Sign In button clicked.");
  }

  // Complete Login
  async login(email, password) {
    if (!email || !password) {
      throw new Error("Login failed: email or password is missing.");
    }

    console.log("\n========== LOGIN PROCESS ==========");
    console.log("Login email:", email);

    await this.closeSecurityAdvisoryIfDisplayed();

    await this.enterEmail(email);
    await this.enterPassword(password);
    await this.clickSignIn();

    console.log("Login form submitted successfully.");
  }
}

module.exports = LoginPage;