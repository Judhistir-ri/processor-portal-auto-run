const { until, By } = require("selenium-webdriver");
const { expect } = require("chai");
const fs = require("fs");
const path = require("path");
const os = require("os");

const getDriver = require("../../utils/driver");
const LoginPage = require("../../pages/Login");
const NewPage = require("../../pages/NewPage");
const DropOffDetail = require("../../pages/DropOffDetail");

require("dotenv").config({ override: true });

describe("DropOff Page - Queue and Courier Functional Tests", function () {
  this.timeout(300000);

  let driver;
  let loginPage;
  let newPage;
  let dropOffDetail;

  const downloadsDirectory = path.join(os.homedir(), "Downloads");

  function getExistingFiles() {
    const snapshot = new Map();

    if (!fs.existsSync(downloadsDirectory)) {
      fs.mkdirSync(downloadsDirectory, { recursive: true });
    }

    for (const file of fs.readdirSync(downloadsDirectory)) {
      const fullPath = path.join(downloadsDirectory, file);

      try {
        const stat = fs.statSync(fullPath);

        snapshot.set(file, {
          size: stat.size,
          mtimeMs: stat.mtimeMs,
        });
      } catch (error) {
        // Ignore files that are being changed or removed.
      }
    }

    return snapshot;
  }

  // ==================== Login and navigation ====================

  async function waitForExcelDownload(existingFiles, timeout = 90000) {
    const startTime = Date.now();
    const stableCounts = new Map();

    while (Date.now() - startTime < timeout) {
      const files = fs.existsSync(downloadsDirectory)
        ? fs.readdirSync(downloadsDirectory)
        : [];

      for (const file of files) {
        const extension = path.extname(file).toLowerCase();

        if (![".xls", ".xlsx"].includes(extension)) {
          continue;
        }

        const fullPath = path.join(downloadsDirectory, file);

        try {
          const stat = fs.statSync(fullPath);
          const previous = existingFiles.get(file);

          const isNewOrUpdated =
            !previous ||
            previous.size !== stat.size ||
            previous.mtimeMs !== stat.mtimeMs;

          if (!isNewOrUpdated || stat.size === 0) {
            stableCounts.delete(file);
            continue;
          }

          const last = stableCounts.get(file);

          if (
            last &&
            last.size === stat.size &&
            last.mtimeMs === stat.mtimeMs
          ) {
            last.count++;

            if (last.count >= 2) {
              return fullPath;
            }
          } else {
            stableCounts.set(file, {
              size: stat.size,
              mtimeMs: stat.mtimeMs,
              count: 0,
            });
          }
        } catch (error) {
          // The file may still be downloading.
        }
      }

      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    throw new Error(
      `No new or updated Excel file was detected in ${downloadsDirectory} within ${timeout / 1000} seconds.`,
    );
  }
    before(async function () {
    driver = await getDriver();

    loginPage = new LoginPage(driver);
    newPage = new NewPage(driver);
    dropOffDetail = new DropOffDetail(driver);

    await loginPage.open();
    await loginPage.login(
        process.env.EMAIL,
        process.env.PASSWORD
    );

    await newPage.waitForPage();

    // open() now waits for DropOff to finish loading.
    await dropOffDetail.open();

    console.log(
        "✓ DropOff page loaded and ready. Starting test cases."
    );
    });
    
  after(async function () {
    if (driver) {
      await driver.quit();
    }
  });

  // =========================================================
  // TC_DROPOFF_001 - Export DropOff Queue to Excel
  // =========================================================

  it("TC_DROPOFF_001 - Verify Export downloads the DropOff Queue Excel file", async function () {
    // Ensure the Queue Export button is ready before taking the snapshot.
    const exportButton = await driver.wait(
      until.elementLocated(dropOffDetail.exportDropOffQueueButton),
      60000,
    );

    await driver.wait(until.elementIsVisible(exportButton), 30000);
    await driver.wait(until.elementIsEnabled(exportButton), 30000);

    const existingFiles = getExistingFiles();

    console.log("Clicking DropOff Queue Export button...");

    await dropOffDetail.clickExportDropOffQueue();

    const filePath = await waitForExcelDownload(existingFiles, 90000);

    expect(fs.existsSync(filePath)).to.equal(true);
    expect(fs.statSync(filePath).size).to.be.greaterThan(0);

    expect([".xls", ".xlsx"]).to.include(path.extname(filePath).toLowerCase());

    console.log(`✓ DropOff Queue Excel downloaded: ${filePath}`);
  });
  // =========================================================
  // TC_DROPOFF_002 - Print Docs for DropOff Queue
  // =========================================================

  it("TC_DROPOFF_002 - Verify Print Docs opens the DropOff Queue print view", async function () {
    await verifyPrintOpensNewTab(
      driver,
      async () => {
        await dropOffDetail.clickPrintDropOffQueueDocs();
      },
      "DropOff Queue Print Docs",
    );
  });

  // =========================================================
  // TC_DROPOFF_003 - Export Courier to Excel
  // =========================================================

  it("TC_DROPOFF_003 - Verify Export downloads the Courier Excel file", async function () {
    const existingFiles = getExistingFiles();

    await dropOffDetail.clickExportCourier();

    const filePath = await waitForExcelDownload(existingFiles, 90000);

    expect(fs.existsSync(filePath)).to.equal(true);
    expect(fs.statSync(filePath).size).to.be.greaterThan(0);

    expect([".xls", ".xlsx"]).to.include(path.extname(filePath).toLowerCase());

    console.log(`✓ Courier Excel downloaded: ${filePath}`);
  });

  // =========================================================
  // Helper - Verify a print option opens a new tab
  // =========================================================

  async function verifyPrintOpensNewTab(driver, triggerPrint, description) {
    const handlesBefore = await driver.getAllWindowHandles();
    const originalHandle = await driver.getWindowHandle();

    try {
      await triggerPrint();

      await driver.wait(
        async () => {
          const handlesNow = await driver.getAllWindowHandles();

          return handlesNow.some((handle) => !handlesBefore.includes(handle));
        },
        60000,
        `${description} did not open a new tab/window.`,
      );

      const handlesAfter = await driver.getAllWindowHandles();

      const newHandle = handlesAfter.find(
        (handle) => !handlesBefore.includes(handle),
      );

      expect(newHandle, "A new print tab should open").to.exist;

      await driver.switchTo().window(newHandle);

      await driver.wait(
        async () => {
          const handlesNow = await driver.getAllWindowHandles();

          if (!handlesNow.includes(newHandle)) return false;

          const url = await driver.getCurrentUrl().catch(() => "");
          const title = await driver.getTitle().catch(() => "");

          // Blob URLs are common for generated PDF print views.
          return Boolean(url || title);
        },
        30000,
        `${description} tab did not load.`,
      );

      const printUrl = await driver.getCurrentUrl();
      const printTitle = await driver.getTitle().catch(() => "");

      expect(printUrl).to.be.a("string").that.is.not.empty;

      console.log(`✓ ${description} opened.`);
      console.log(`  URL: ${printUrl}`);
      console.log(`  Title: ${printTitle}`);
    } finally {
      const handlesNow = await driver.getAllWindowHandles();

      // Close only the new tab created by this test.
      for (const handle of handlesNow) {
        if (!handlesBefore.includes(handle)) {
          await driver.switchTo().window(handle);
          await driver.close();
        }
      }

      const remainingHandles = await driver.getAllWindowHandles();

      if (remainingHandles.includes(originalHandle)) {
        await driver.switchTo().window(originalHandle);
      }
    }
  }

  // =========================================================
  // Courier print dropdown tests
  // =========================================================

  it("TC_DROPOFF_004 - Verify Courier print dropdown opens Cheques print tab", async function () {
    await verifyPrintOpensNewTab(
      driver,
      async () => {
        await dropOffDetail.selectCourierPrintOption("Cheques");
      },
      "Courier - Cheques",
    );
  });

  it("TC_DROPOFF_005 - Verify Courier print dropdown opens Shipping print tab", async function () {
    await verifyPrintOpensNewTab(
      driver,
      async () => {
        await dropOffDetail.selectCourierPrintOption("Shipping");
      },
      "Courier - Shipping",
    );
  });

  it("TC_DROPOFF_006 - Verify Courier print dropdown opens Docs print tab", async function () {
    await verifyPrintOpensNewTab(
      driver,
      async () => {
        await dropOffDetail.selectCourierPrintOption("Docs");
      },
      "Courier - Docs",
    );
  });

 
it("TC_DROPOFF_007 - Verify Completed Export based on document availability", async function () {
  const completedCount = await dropOffDetail.getCompletedDocumentCount();

  console.log(`Completed document count: ${completedCount}`);

  if (completedCount === 0) {
    await dropOffDetail.clickExportCompleted();

    await driver.wait(async () => {
      const message =
        await dropOffDetail.getNoDocumentsMessageIfPresent();
      return message === "No documents found.";
    }, 15000, "No documents found notification was not displayed.");

    expect(
      await dropOffDetail.getNoDocumentsMessageIfPresent()
    ).to.equal("No documents found.");

    console.log("✓ No documents found message displayed for Export.");
    return;
  }

  const existingFiles = getExistingFiles();

  await dropOffDetail.clickExportCompleted();

  const filePath = await waitForExcelDownload(existingFiles, 90000);

  expect(fs.existsSync(filePath)).to.equal(true);
  expect(fs.statSync(filePath).size).to.be.greaterThan(0);

  console.log(`✓ Completed Export downloaded: ${filePath}`);
});


it("TC_DROPOFF_008 - Verify Completed Print Docs based on document availability", async function () {
  const completedCount = await dropOffDetail.getCompletedDocumentCount();

  console.log(`Completed document count: ${completedCount}`);

  const handlesBefore = await driver.getAllWindowHandles();

  if (completedCount === 0) {
    await dropOffDetail.clickPrintCompletedDocs();

    await driver.wait(async () => {
      const message =
        await dropOffDetail.getNoDocumentsMessageIfPresent();
      return message === "No documents found.";
    }, 15000, "No documents found notification was not displayed.");

    expect(
      await dropOffDetail.getNoDocumentsMessageIfPresent()
    ).to.equal("No documents found.");

    expect(await driver.getAllWindowHandles()).to.deep.equal(handlesBefore);

    console.log("✓ No documents found message displayed for Print Docs.");
    return;
  }

  await dropOffDetail.clickPrintCompletedDocs();

  await driver.wait(async () => {
    const handlesNow = await driver.getAllWindowHandles();
    return handlesNow.some(handle => !handlesBefore.includes(handle));
  }, 30000, "Completed Print Docs did not open a new window.");

  const handlesAfter = await driver.getAllWindowHandles();
  const newHandle = handlesAfter.find(
    handle => !handlesBefore.includes(handle)
  );

  expect(newHandle).to.exist;

  await driver.switchTo().window(newHandle);

  await driver.wait(async () => {
    const url = await driver.getCurrentUrl().catch(() => "");
    return url.startsWith("blob:") || url.startsWith("http");
  }, 30000, "Completed print window did not load.");

  console.log("✓ Completed Print Docs opened a new window.");

  // Close the print window and return to DropOff.
  await driver.close();
  await driver.switchTo().window(handlesBefore[0]);
});

    

it("TC_DROPOFF_009 - Verify DropOff Queue, Courier and Completed totals for each document type",
    async function () {
        this.timeout(300000);

        const documentTypes = [
            "All Documents",
            "Rush",
            "Payment Requested",
            "Open Notifications",
            "Response Awaited",
            "On Hold",
            "Not Notorized",
            "Nil Payment",
            "Partial Payment",
            "All Documents"
        ];

        for (const documentType of documentTypes) {
            console.log(
                `\n========== Testing: ${documentType} ==========`
            );

            // Select the filter using the page object.
            await dropOffDetail.selectDocumentFilter(documentType);

            // Read the totals from all three panels.
            const queueTotal =
                await dropOffDetail.getSectionTotal("DropOff Queue");

            const courierTotal =
                await dropOffDetail.getSectionTotal("Courier");

            const completedTotal =
                await dropOffDetail.getSectionTotal("Completed");

            console.log(
                `${documentType} | ` +
                `DropOff Queue: ${queueTotal} | ` +
                `Courier: ${courierTotal} | ` +
                `Completed: ${completedTotal}`
            );

            // Verify that all displayed totals are valid non-negative numbers.
            expect(queueTotal).to.be.a("number");
            expect(queueTotal).to.be.at.least(0);

            expect(courierTotal).to.be.a("number");
            expect(courierTotal).to.be.at.least(0);

            expect(completedTotal).to.be.a("number");
            expect(completedTotal).to.be.at.least(0);
        }

        console.log(
            "\n✓ Verified all document filters and the three section totals."
        );
    }
);

    // ============================================================
// TC_DROPOFF_010 - Verify totals for each Document Category
// ============================================================
 
it("TC_DROPOFF_010 - Verify DropOff Queue, Courier and Completed totals for each document category",
    async function () {
        this.timeout(300000);

        const categories = [
            "All Categories",
            "Shipping",
            "Federal Government",
            "General",
            "International",
            "Visa",
            "Translation",
            "Dispatch",
            "Notary",
            "All Categories"
        ];

        for (const category of categories) {
            console.log(
                `\n========== Document Category: ${category} ==========`
            );

            // Select the category and wait for the page to update.
            await dropOffDetail.selectDocumentCategory(category);

            // Read totals only after the category is selected.
            const queueTotal =
                await dropOffDetail.getSectionTotal("DropOff Queue");

            const courierTotal =
                await dropOffDetail.getSectionTotal("Courier");

            const completedTotal =
                await dropOffDetail.getSectionTotal("Completed");

            console.log(
                `${category} | ` +
                `DropOff Queue: ${queueTotal} | ` +
                `Courier: ${courierTotal} | ` +
                `Completed: ${completedTotal}`
            );

            expect(queueTotal).to.be.a("number");
            expect(queueTotal).to.be.at.least(0);

            expect(courierTotal).to.be.a("number");
            expect(courierTotal).to.be.at.least(0);

            expect(completedTotal).to.be.a("number");
            expect(completedTotal).to.be.at.least(0);
        }
    }
);

// ============================================================
// TC_DROPOFF_011 - Verify totals for each Stop filter
// ============================================================

it("TC_DROPOFF_011 - Verify DropOff Queue, Courier and Completed totals for each Stop",
    async function () {
        this.timeout(600000);

        const stops = [
            "Any Stop",
            "CC",
            "SOS",
            "DOS",
            "EMB1",
            "DC EMB",
            "ARAB CHAMBER",
            "AGSHF",
            "MCCC",
            "USQBC",
            "INT-EMB",
            "DISPATCH",
            "VISA",
            "TRANSLATION",
            "NOTARY",
            "E-APP",
            "Out Of States",
             "Any Stop"
        ];

        for (const stopName of stops) {
            console.log(
                `\n========== Testing Stop: ${stopName} ==========`
            );

            // Select the Stop dropdown option and wait for refresh.
            await dropOffDetail.selectStopFilter(stopName);

            // Read the updated totals from all three panels.
            const queueTotal =
                await dropOffDetail.getSectionTotal("DropOff Queue");

            const courierTotal =
                await dropOffDetail.getSectionTotal("Courier");

            const completedTotal =
                await dropOffDetail.getSectionTotal("Completed");

            console.log(
                `${stopName} | ` +
                `DropOff Queue: ${queueTotal} | ` +
                `Courier: ${courierTotal} | ` +
                `Completed: ${completedTotal}`
            );

            // Verify all three totals are valid non-negative numbers.
            expect(queueTotal).to.be.a("number");
            expect(queueTotal).to.be.at.least(0);

            expect(courierTotal).to.be.a("number");
            expect(courierTotal).to.be.at.least(0);

            expect(completedTotal).to.be.a("number");
            expect(completedTotal).to.be.at.least(0);
        }

        console.log("\n✓ All Stop filters were tested.");
    }
);

it("TC_DROPOFF_012 - Verify Order IDs 263059 and 263061 in DropOff sections",
  async function () {
    this.timeout(180000);

    const orderIds = ["263059", "263061"];

    const searchBoxLocator = By.css(
      "input[placeholder='Filter Anything']"
    );

    const sections = [
      {
        name: "DropOff Queue",
        selector: ".col-md-4:has(#dropTable)"
      },
      {
        name: "Courier",
        selector: ".col-md-4.courier"
      },
      {
        name: "Completed",
        selector: ".col-md-4.completed-docs"
      }
    ];

    await driver.wait(
      until.elementLocated(searchBoxLocator),
      30000,
      "Filter Anything search box was not found."
    );

    // Verify that the DropOff Queue table exists.
    await driver.wait(
      until.elementLocated(By.css("#dropTable")),
      30000,
      "DropOff Queue table was not found."
    );

    for (const orderId of orderIds) {
      console.log(`\n========== Searching Order ID: ${orderId} ==========`);

      const searchBox = await driver.findElement(searchBoxLocator);

      await searchBox.clear();
      await searchBox.sendKeys(orderId);

      // Wait for the filtered results to update.
      await driver.sleep(1500);

      const matchingSections = await driver.wait(
        async () => {
          const matches = [];

          for (const section of sections) {
            const panels = await driver.findElements(
              By.css(section.selector)
            );

            for (const panel of panels) {
              if (!(await panel.isDisplayed())) continue;

              const orderCells = await panel.findElements(
                By.css("td.orderIdCol")
              );

              for (const cell of orderCells) {
                const cellText = (await cell.getText()).trim();
                const title = (await cell.getAttribute("title") || "").trim();

                if (cellText === orderId || title === orderId) {
                  matches.push(section.name);
                  break;
                }
              }

              if (matches.includes(section.name)) break;
            }
          }

          return matches.length > 0 ? matches : null;
        },
        30000,
        `Order ID ${orderId} was not found in DropOff Queue, Courier, or Completed.`
      );

      console.log(
        `✓ Order ID ${orderId} found in: ${matchingSections.join(", ")}`
      );

      // Pass when the Order ID appears in at least one section.
      expect(matchingSections.length).to.be.at.least(1);
    }

    // Clear the filter after both IDs have been tested.
    const searchBox = await driver.findElement(searchBoxLocator);
    await searchBox.clear();

    console.log("\n✓ Both Order IDs were found in at least one section.");
  }
    );


async function getCurrentOrderLocation(orderId) {
  const queuePanel = dropOffDetail.getDropOffPanel();
  const courierPanel = dropOffDetail.getCourierPanel();
  const completedPanel = dropOffDetail.getCompletedPanel();

  await dropOffDetail.waitForLoadingToFinish(60000);

  let location = null;

  const checkLocation = async () => {
      if (await dropOffDetail.isOrderInPanel(queuePanel, orderId)) {
          return "Queue";
      }

      if (await dropOffDetail.isOrderInPanel(courierPanel, orderId)) {
          return "Courier";
      }

      if (await dropOffDetail.isOrderInPanel(completedPanel, orderId)) {
          return "Completed";
      }

      return null;
  };

  location = await checkLocation();

  if (!location) {
      console.log(`Order ${orderId} not visible. Refreshing page...`);

      const refreshButton = await driver.wait(
          until.elementLocated(
              require("selenium-webdriver").By.css(
                  "button[ng-click='refresh()']"
              )
          ),
          15000,
          "Refresh button was not found."
      );

      await refreshButton.click();
      await dropOffDetail.waitForLoadingToFinish(60000);

      await driver.wait(async () => {
          location = await checkLocation();
          return location !== null;
      }, 30000, `Order ${orderId} was not found in any section.`);
  }

  console.log(`✓ Order ${orderId} current location: ${location}`);

  return location;
}


it("TC_DROPOFF_014 - Verify order moves from DropOff Queue to Courier and back", async function () {
  this.timeout(180000);

  const orderId = "263071";

  const queuePanel = dropOffDetail.getDropOffPanel();
  const courierPanel = dropOffDetail.getCourierPanel();

  await dropOffDetail.waitForLoadingToFinish(120000);

  // Search for the order.
  await dropOffDetail.searchOrderId(orderId);

  // Identify the current location.
  let currentLocation = await getCurrentOrderLocation(orderId);

  // If the order is in Queue, move it to Courier.
  if (currentLocation === "Queue") {
      console.log(`Order ${orderId} found in DropOff Queue.`);

      await dropOffDetail.selectOrderCheckbox(queuePanel, orderId);

      await dropOffDetail.clickPanelButton(
          queuePanel,
          "Courier"
      );

      const movedToCourier =
          await dropOffDetail.waitForOrderInPanelWithRefresh(
              courierPanel,
              orderId,
              5
          );

      expect(movedToCourier).to.equal(true);

      console.log(`✓ Order ${orderId} moved from Queue to Courier.`);
  }

  // If already in Courier, continue from Courier.
  else if (currentLocation === "Courier") {
      console.log(
          `✓ Order ${orderId} is already in Courier. Skipping Queue to Courier movement.`
      );
  }

  else {
      throw new Error(
          `Order ${orderId} is in ${currentLocation}. Expected Queue or Courier.`
      );
  }

  // Select the order in Courier.
  await dropOffDetail.selectOrderCheckbox(
      courierPanel,
      orderId
  );

  // Move it back to Queue.
  await dropOffDetail.clickPanelButton(
      courierPanel,
      "Queue"
  );

  const returnedToQueue =
      await dropOffDetail.waitForOrderInPanelWithRefresh(
          queuePanel,
          orderId,
          5
      );

  expect(returnedToQueue).to.equal(true);

  // Verify it has left Courier.
  const leftCourier =
      await dropOffDetail.waitForOrderToLeavePanel(
          courierPanel,
          orderId,
          15000
      );

  expect(leftCourier).to.equal(true);

  console.log(
      `✓ TC_DROPOFF_014 PASSED: Order ${orderId} is back in DropOff Queue.`
  );

  await dropOffDetail.searchOrderId("");
});


it("TC_DROPOFF_015 - Verify order moves from DropOff Queue to Courier, Completed and back", async function () {
  this.timeout(300000);

  const orderId = "263071";

  const queuePanel = dropOffDetail.getDropOffPanel();
  const courierPanel = dropOffDetail.getCourierPanel();
  const completedPanel = dropOffDetail.getCompletedPanel();

  await dropOffDetail.waitForLoadingToFinish(120000);

  // Search for the order.
  await dropOffDetail.searchOrderId(orderId);

  // Identify the current location.
  const currentLocation = await getCurrentOrderLocation(orderId);

  // Step 1: Move Queue to Courier only when necessary.
  if (currentLocation === "Queue") {
      console.log(`Order ${orderId} found in DropOff Queue.`);

      await dropOffDetail.selectOrderCheckbox(
          queuePanel,
          orderId
      );

      await dropOffDetail.clickPanelButton(
          queuePanel,
          "Courier"
      );

      const movedToCourier =
          await dropOffDetail.waitForOrderInPanelWithRefresh(
              courierPanel,
              orderId,
              5
          );

      expect(movedToCourier).to.equal(true);

      console.log(`✓ Order ${orderId} moved to Courier.`);
  }

  // If already in Courier, continue from there.
  else if (currentLocation === "Courier") {
      console.log(
          `✓ Order ${orderId} is already in Courier. Skipping Queue to Courier movement.`
      );
  }

  else {
      throw new Error(
          `Order ${orderId} is in ${currentLocation}. Expected Queue or Courier.`
      );
  }

  // Step 2: Select the order in Courier.
  await dropOffDetail.selectOrderCheckbox(
      courierPanel,
      orderId
  );

  // Step 3: Click Complete.
  await dropOffDetail.clickPanelButton(
      courierPanel,
      "Complete"
  );

  console.log("✓ Complete button clicked.");

  // Step 4: Complete the shipping-label popup.
  await dropOffDetail.completeCourierOrderWithShippingLabels();

  // Step 5: Verify the order appears in Completed.
  const movedToCompleted =
      await dropOffDetail.waitForOrderInPanelWithRefresh(
          completedPanel,
          orderId,
          5
      );

  expect(movedToCompleted).to.equal(true);

  console.log(`✓ Order ${orderId} moved to Completed.`);

  // Step 6: Select the order in Completed.
  await dropOffDetail.selectOrderCheckbox(
      completedPanel,
      orderId
  );

  // Step 7: Return the order to Queue.
  await dropOffDetail.clickPanelButton(
      completedPanel,
      "Return"
  );

  const returnedToQueue =
      await dropOffDetail.waitForOrderInPanelWithRefresh(
          queuePanel,
          orderId,
          5
      );

  expect(returnedToQueue).to.equal(true);

  console.log(
      `✓ TC_DROPOFF_015 PASSED: Order ${orderId} returned to DropOff Queue.`
  );

  // Clear the search.
  await dropOffDetail.searchOrderId("");
});

it("TC_DROPOFF_016 - Verify View Bill PDF opens in a new tab with one retry",
    async function () {
        this.timeout(180000);

        console.log(
            "\n========== TC_DROPOFF_016 - VIEW BILL PDF =========="
        );

        const searchName = "JUDHISTIRBEHERA";

        const searchBoxLocator = By.css(
            "input[placeholder='Filter Anything']"
        );

        const queueTableLocator = By.css("#dropTable");

        const documentModalLocator = By.css(
            "div.modal-dialog.modal-xl"
        );

        const viewBillLocator = By.xpath(
            "//button[contains(@ng-click,'viewBillPDF') and normalize-space()='View Bill']"
        );

        let originalWindow = null;
        let pdfWindow = null;

        // Wait for a new tab to appear after clicking View Bill.
        async function waitForNewPdfTab(handlesBefore, timeout = 12000) {
            try {
                return await driver.wait(
                    async () => {
                        const currentHandles =
                            await driver.getAllWindowHandles();

                        const newHandle = currentHandles.find(
                            handle => !handlesBefore.includes(handle)
                        );

                        return newHandle || false;
                    },
                    timeout,
                    "PDF tab did not open."
                );
            } catch (error) {
                return null;
            }
        }

        try {
            // Step 1: Wait for DropOff page loading.
            await dropOffDetail.waitForLoadingToFinish(60000);

            originalWindow = await driver.getWindowHandle();

            // Step 2: Search customer name.
            const searchBox = await driver.wait(
                until.elementLocated(searchBoxLocator),
                30000,
                "Filter Anything search box was not found."
            );

            await driver.wait(
                until.elementIsVisible(searchBox),
                15000,
                "Search box is not visible."
            );

            await searchBox.clear();
            await searchBox.sendKeys(searchName);

            await driver.wait(
                async () => {
                    const value = await searchBox.getAttribute("value");

                    return value.trim().toUpperCase() === searchName;
                },
                10000,
                "Customer name was not entered correctly."
            );

            console.log(`✓ Searched customer name: ${searchName}`);

            // Step 3: Find matching documents ONLY in DropOff Queue.
            const queueTable = await driver.wait(
                until.elementLocated(queueTableLocator),
                30000,
                "DropOff Queue table was not found."
            );

            const matchingRows = await driver.wait(
                async () => {
                    const rows = await queueTable.findElements(
                        By.css("tbody tr")
                    );

                    const matches = [];

                    for (const row of rows) {
                        if (!(await row.isDisplayed())) {
                            continue;
                        }

                        const rowText = (
                            await row.getText()
                        ).toUpperCase();

                        if (rowText.includes(searchName)) {
                            matches.push(row);
                        }
                    }

                    return matches.length > 0 ? matches : false;
                },
                30000,
                `No ${searchName} document found in DropOff Queue.`
            );

            console.log(
                `✓ ${matchingRows.length} matching document(s) found in DropOff Queue.`
            );

            // Step 4: Select the first matching row.
            const firstRow = matchingRows[0];

            console.log("\n========== FIRST MATCHING DOCUMENT ==========");
            console.log(await firstRow.getText());

            // Read Order ID.
            const orderIdCell = await firstRow.findElement(
                By.css("td.orderIdCol")
            );

            const orderId = (
                await orderIdCell.getText()
            ).trim();

            // Read Doc ID.
            const docIdLink = await firstRow.findElement(
                By.xpath(
                    ".//a[contains(@ng-click,'openDocumentPopup')]"
                )
            );

            const docId = (
                await docIdLink.getText()
            ).trim();

            expect(orderId).to.not.equal("");
            expect(docId).to.not.equal("");

            console.log(`✓ First matching Order ID: ${orderId}`);
            console.log(`✓ First matching Doc ID: ${docId}`);

            // Step 5: Click the first matching Doc ID.
            await driver.executeScript(
                "arguments[0].scrollIntoView({block:'center'});",
                docIdLink
            );

            await driver.wait(
                until.elementIsVisible(docIdLink),
                15000,
                "Doc ID link is not visible."
            );

            await docIdLink.click();

            console.log(`✓ Clicked Doc ID: ${docId}`);

            // Step 6: Wait for Document Details popup.
            const documentModal = await driver.wait(
                until.elementLocated(documentModalLocator),
                30000,
                "Document Details popup did not open."
            );

            await driver.wait(
                async () => {
                    const modalText = await documentModal.getText();
                    return modalText.includes(docId);
                },
                15000,
                `Document Details popup does not contain Doc ID ${docId}.`
            );

            console.log("✓ Document Details popup opened.");

            // Step 7: Wait for View Bill button.
            await driver.wait(
                until.elementLocated(viewBillLocator),
                30000,
                "View Bill button was not found."
            );

            console.log("✓ View Bill button found.");

            // Step 8: First attempt to open the PDF.
            console.log("\nAttempt 1: Clicking View Bill...");

            let handlesBefore = await driver.getAllWindowHandles();

            let viewBillButton = await driver.findElement(
                viewBillLocator
            );

            await driver.wait(
                until.elementIsVisible(viewBillButton),
                15000,
                "View Bill button is not visible."
            );

            await driver.wait(
                until.elementIsEnabled(viewBillButton),
                15000,
                "View Bill button is disabled."
            );

            await driver.executeScript(
                "arguments[0].scrollIntoView({block:'center'});",
                viewBillButton
            );

            await viewBillButton.click();

            pdfWindow = await waitForNewPdfTab(
                handlesBefore,
                12000
            );

            // Step 9: Retry once if the first click did not open a tab.
            if (!pdfWindow) {
                console.log(
                    "⚠ First click did not open the PDF tab."
                );

                console.log(
                    "Waiting briefly before the second attempt..."
                );

                await driver.sleep(2000);

                console.log(
                    "\nAttempt 2: Clicking View Bill again..."
                );

                // Take a fresh window-handle snapshot.
                handlesBefore = await driver.getAllWindowHandles();

                // Re-find the button in case Angular refreshed the popup.
                viewBillButton = await driver.wait(
                    until.elementLocated(viewBillLocator),
                    15000,
                    "View Bill button was not available for retry."
                );

                await driver.wait(
                    until.elementIsVisible(viewBillButton),
                    10000,
                    "View Bill button is not visible during retry."
                );

                await driver.wait(
                    until.elementIsEnabled(viewBillButton),
                    10000,
                    "View Bill button is disabled during retry."
                );

                await viewBillButton.click();

                pdfWindow = await waitForNewPdfTab(
                    handlesBefore,
                    20000
                );
            }

            // Step 10: Fail only if both attempts failed.
            expect(
                pdfWindow,
                "View Bill did not open a PDF tab after two attempts."
            ).to.exist;

            console.log("✓ PDF opened in a new browser tab.");

            // Step 11: Switch to the PDF tab.
            await driver.switchTo().window(pdfWindow);

            await driver.wait(
                async () => {
                    const url = await driver.getCurrentUrl()
                        .catch(() => "");

                    return (
                        url.startsWith("blob:") ||
                        url.toLowerCase().includes(".pdf")
                    );
                },
                30000,
                "Bill PDF URL was not loaded in the new tab."
            );

            const pdfUrl = await driver.getCurrentUrl();

            console.log("\n========== BILL PDF DETAILS ==========");
            console.log(`Order ID: ${orderId}`);
            console.log(`Doc ID: ${docId}`);
            console.log(`PDF URL: ${pdfUrl}`);

            expect(
                pdfUrl.startsWith("blob:") ||
                pdfUrl.toLowerCase().includes(".pdf")
            ).to.equal(true);

            console.log("✓ Bill PDF successfully opened.");
            console.log(
                `✓ TC_DROPOFF_016 PASSED for Order ${orderId}, Doc ID ${docId}.`
            );

        } finally {
            // Step 12: Close only the PDF tab opened by this test.
            const handles = await driver.getAllWindowHandles();

            if (pdfWindow && handles.includes(pdfWindow)) {
                await driver.switchTo().window(pdfWindow);
                await driver.close();

                console.log("✓ PDF tab closed.");
            }

            // Return to the original DropOff page.
            const remainingHandles = await driver.getAllWindowHandles();

            if (
                originalWindow &&
                remainingHandles.includes(originalWindow)
            ) {
                await driver.switchTo().window(originalWindow);
            }

            console.log("✓ Returned to DropOff page.");
        }
    }
);

it("TC_DROPOFF_017 - Verify Send Bill for the first matching document in DropOff Queue",
  async function () {
    this.timeout(300000);

    console.log(
      "\n========== TC_DROPOFF_017 - VERIFY SEND BILL =========="
    );

    const customerName = "JUDHISTIRBEHERA";

    const searchBoxLocator = By.css(
      "input[placeholder='Filter Anything']"
    );

    const queueRowsLocator = By.css(
      "#dropTable tbody tr"
    );

    const docIdLinkLocator = By.css(
      "a[ng-click*='openDocumentPopup']"
    );

    let selectedDocId = "";
    let popupOpened = false;

    try {
      // Step 1: Wait for DropOff page.
      await dropOffDetail.waitForLoadingToFinish(60000);

      // Step 2: Search customer name.
      const searchBox = await driver.wait(
        until.elementLocated(searchBoxLocator),
        30000,
        "Filter Anything search box was not found."
      );

      await driver.wait(
        until.elementIsVisible(searchBox),
        15000
      );

      await searchBox.clear();
      await searchBox.sendKeys(customerName);

      await driver.wait(
        async () => {
          const value = await searchBox.getAttribute("value");

          return (
            value.trim().toUpperCase() === customerName
          );
        },
        10000,
        "Customer name was not entered correctly."
      );

      await dropOffDetail.waitForLoadingToFinish(60000);

      console.log(
        `✓ Searched customer: ${customerName}`
      );

      // Step 3: Find matching documents in DropOff Queue.
      const matchingRows = await driver.wait(
        async () => {
          const rows = await driver.findElements(
            queueRowsLocator
          );

          const matches = [];

          for (const row of rows) {
            try {
              if (!(await row.isDisplayed())) {
                continue;
              }

              const rowText = (
                await row.getText()
              ).toUpperCase();

              if (rowText.includes(customerName)) {
                matches.push(row);
              }
            } catch (error) {
              // Ignore rows refreshed by Angular.
            }
          }

          return matches.length > 0 ? matches : false;
        },
        30000,
        `No ${customerName} document found in DropOff Queue.`
      );

      console.log(
        `✓ Matching documents found: ${matchingRows.length}`
      );

      // Step 4: Select the first matching document.
      const firstRow = matchingRows[0];

      console.log(
        "\n========== FIRST MATCHING DOCUMENT =========="
      );

      console.log(await firstRow.getText());

      const docIdLink = await firstRow.findElement(
        docIdLinkLocator
      );

      selectedDocId = (
        await docIdLink.getText()
      ).trim();

      expect(selectedDocId).to.not.equal("");

      console.log(
        `✓ First matching Doc ID: ${selectedDocId}`
      );

      // Step 5: Open document popup.
      await driver.executeScript(
        "arguments[0].scrollIntoView({block:'center'});",
        docIdLink
      );

      await dropOffDetail.waitForLoadingToFinish(60000);

      // Prevent a previous test's modal from blocking this click.
      const existingModals = await driver.findElements(
        By.css("div.modal.in[role='dialog']")
      );

      for (const existingModal of existingModals) {
        if (await existingModal.isDisplayed()) {
          await dropOffDetail.closeDocumentPopup();
        }
      }

      // Re-find the link after any modal cleanup.
      const currentDocLink = await firstRow.findElement(
        docIdLinkLocator
      );

      await currentDocLink.click();

      console.log(
        `✓ Clicked Doc ID: ${selectedDocId}`
      );

      // Wait for popup and verify its Doc ID.
      await dropOffDetail.waitForDocumentPopup(
        selectedDocId,
        90000
      );

      popupOpened = true;

      // Step 6: Send Bill.
      // Wait for loading before clicking.
      await dropOffDetail.waitForLoadingToFinish(90000);

      await dropOffDetail.clickSendBill(90000);

      console.log("Waiting for bill processing...");

      // Step 7: First attempt to verify notification.
      // If the notification is not shown, wait for loading to finish
      // and click Send Bill once more, as requested.
      let successMessage = null;

      try {
        successMessage =
          await dropOffDetail.waitForBillSentSuccessfully(12000);
      } catch (error) {
        console.log(
          "⚠ Success notification not displayed after first attempt."
        );

        console.log(
          "Waiting for bill processing before retry..."
        );

        await dropOffDetail.waitForLoadingToFinish(90000);

        // Check once more before retrying, in case the toast
        // appeared while the loading overlay was disappearing.
        try {
          successMessage =
            await dropOffDetail.waitForBillSentSuccessfully(5000);
        } catch (notificationError) {
          console.log(
            "⚠ Notification still not displayed. Retrying Send Bill once."
          );

          await dropOffDetail.clickSendBill(90000);

          successMessage =
            await dropOffDetail.waitForBillSentSuccessfully(60000);
        }
      }

      expect(successMessage).to.include(
        "Bill sent successfully"
      );

      console.log(
        `✓ Bill sent successfully for Doc ID: ${selectedDocId}`
      );

      // Step 8: Close popup.
      await dropOffDetail.waitForLoadingToFinish(60000);

      await dropOffDetail.closeDocumentPopup();

      popupOpened = false;

      // Step 9: Clear search.
      const currentSearchBox = await driver.findElement(
        searchBoxLocator
      );

      await currentSearchBox.clear();

      console.log("✓ Search filter cleared.");

      console.log(
        `\n✓ TC_DROPOFF_017 PASSED for Doc ID: ${selectedDocId}`
      );

    } finally {
      // Cleanup if the test fails.
      if (popupOpened) {
        try {
          await dropOffDetail.waitForLoadingToFinish(30000);
          await dropOffDetail.closeDocumentPopup();

          console.log(
            "✓ Cleanup: Document popup closed."
          );
        } catch (cleanupError) {
          console.log(
            `⚠ Cleanup could not close popup: ${cleanupError.message}`
          );
        }
      }
    }
  }
);

it("TC_DROPOFF_018 - Verify searching with an invalid Order ID displays no records",
  async function () {
    this.timeout(180000);

    console.log(
      "\n========== TC_DROPOFF_018 - INVALID ORDER ID SEARCH =========="
    );

    const invalidOrderId = "999999999999";

    const searchBoxLocator = By.css(
      "input[placeholder='Filter Anything']"
    );

    // All three DropOff sections.
    const sections = [
      {
        name: "DropOff Queue",
        locator: By.css(".col-md-4:has(#dropTable)")
      },
      {
        name: "Courier",
        locator: By.css(".col-md-4.courier")
      },
      {
        name: "Completed",
        locator: By.css(".col-md-4.completed-docs")
      }
    ];

    try {
      // Step 1: Wait for DropOff page loading to finish.
      await dropOffDetail.waitForLoadingToFinish(60000);

      console.log("✓ DropOff page loaded successfully.");

      // Step 2: Locate and wait for search box.
      const searchBox = await driver.wait(
        until.elementLocated(searchBoxLocator),
        30000,
        "Filter Anything search box was not found."
      );

      await driver.wait(
        until.elementIsVisible(searchBox),
        15000,
        "Search box is not visible."
      );

      // Step 3: Search using an invalid Order ID.
      await searchBox.clear();
      await searchBox.sendKeys(invalidOrderId);

      await driver.wait(
        async () => {
          const value = await searchBox.getAttribute("value");
          return value.trim() === invalidOrderId;
        },
        10000,
        "Invalid Order ID was not entered correctly."
      );

      console.log(
        `✓ Searched invalid Order ID: ${invalidOrderId}`
      );

      // Step 4: Wait for Angular filtering and loading.
      await driver.sleep(2000);

      await dropOffDetail.waitForLoadingToFinish(60000);

      // Step 5: Verify no matching records in all sections.
      console.log("\n========== SEARCH RESULTS ==========");

      let totalRecords = 0;

      for (const section of sections) {
        const panel = await driver.wait(
          until.elementLocated(section.locator),
          20000,
          `${section.name} section was not found.`
        );

        await driver.wait(
          until.elementIsVisible(panel),
          10000
        );

        // Get Order ID cells from the section.
        const orderIdCells = await panel.findElements(
          By.css("td.orderIdCol")
        );

        let visibleRecords = 0;

        for (const cell of orderIdCells) {
          try {
            if (await cell.isDisplayed()) {
              const orderIdText = (await cell.getText()).trim();

              if (orderIdText !== "") {
                visibleRecords++;
              }
            }
          } catch (error) {
            // Ignore elements refreshed by Angular.
          }
        }

        totalRecords += visibleRecords;

        console.log(
          `${section.name}: ${visibleRecords} record(s) found.`
        );

        // No records should be displayed in this section.
        expect(
          visibleRecords,
          `Unexpected records found in ${section.name}.`
        ).to.equal(0);
      }

      // Step 6: Verify the overall search result.
      console.log("\n========== FINAL RESULT ==========");
      console.log(`Search Order ID : ${invalidOrderId}`);
      console.log(`Total Records   : ${totalRecords}`);

      expect(
        totalRecords,
        "Invalid Order ID search should not return any records."
      ).to.equal(0);

      console.log(
        "✓ No records found in DropOff Queue, Courier, or Completed."
      );

      console.log(
        "\n✓ TC_DROPOFF_018 PASSED - Invalid Order ID search verified."
      );

    } finally {
      // Step 7: Clear search to restore the original records.
      try {
        const currentSearchBox = await driver.findElement(
          searchBoxLocator
        );

        await currentSearchBox.clear();

        await dropOffDetail.waitForLoadingToFinish(60000);

        console.log("✓ Search filter cleared.");
      } catch (cleanupError) {
        console.log(
          `⚠ Could not clear search filter: ${cleanupError.message}`
        );
      }
    }
  }
);

it( "TC_DROPOFF_019 - Verify clearing Filter Anything restores the original records",
  async function () {
    this.timeout(180000);

    console.log(
      "\n========== TC_DROPOFF_019 - CLEAR SEARCH FILTER =========="
    );

    const searchText = "JUDHISTIRBEHERA";

    const searchBoxLocator = By.css(
      "input[placeholder='Filter Anything']"
    );

    const sections = [
      {
        name: "DropOff Queue",
        locator: By.css("#dropTable")
      },
      {
        name: "Courier",
        locator: By.css("div.col-md-4.courier")
      },
      {
        name: "Completed",
        locator: By.css("div.col-md-4.completed-docs")
      }
    ];

    // Count visible Order ID records in a section.
    const getRecordCount = async (section) => {
      const panel = await driver.findElement(section.locator);

      const cells = await panel.findElements(
        By.css("td.orderIdCol")
      );

      let count = 0;

      for (const cell of cells) {
        try {
          if (!(await cell.isDisplayed())) {
            continue;
          }

          const orderId = (await cell.getText()).trim();

          if (orderId !== "") {
            count++;
          }
        } catch (error) {
          // Ignore elements refreshed by Angular.
        }
      }

      return count;
    };

    let originalCounts = {};

    try {
      // Step 1: Wait for DropOff page loading.
      await dropOffDetail.waitForLoadingToFinish(60000);

      console.log("✓ DropOff page loaded successfully.");

      // Step 2: Capture original records before searching.
      console.log("\n========== ORIGINAL RECORD COUNTS ==========");

      for (const section of sections) {
        originalCounts[section.name] =
          await getRecordCount(section);

        console.log(
          `${section.name}: ${originalCounts[section.name]}`
        );
      }

      // Step 3: Locate Filter Anything.
      const searchBox = await driver.wait(
        until.elementLocated(searchBoxLocator),
        30000,
        "Filter Anything search box was not found."
      );

      await driver.wait(
        until.elementIsVisible(searchBox),
        15000
      );

      // Step 4: Apply a search filter.
      await searchBox.clear();
      await searchBox.sendKeys(searchText);

      await driver.wait(
        async () => {
          const value = await searchBox.getAttribute("value");
          return value.trim().toUpperCase() === searchText;
        },
        10000,
        "Search text was not entered correctly."
      );

      await driver.sleep(2000);
      await dropOffDetail.waitForLoadingToFinish(60000);

      console.log(`\n✓ Search applied: ${searchText}`);

      // Step 5: Read filtered record counts.
      console.log("\n========== FILTERED RECORD COUNTS ==========");

      for (const section of sections) {
        const filteredCount =
          await getRecordCount(section);

        console.log(
          `${section.name}: ${filteredCount}`
        );
      }

      // Step 6: Clear the Filter Anything field.
      const currentSearchBox = await driver.findElement(
        searchBoxLocator
      );

      await currentSearchBox.clear();

      await driver.wait(
        async () => {
          const value =
            await currentSearchBox.getAttribute("value");

          return value.trim() === "";
        },
        10000,
        "Search filter was not cleared."
      );

      console.log("\n✓ Filter Anything field cleared.");

      // Step 7: Wait for original records to reload.
      await dropOffDetail.waitForLoadingToFinish(60000);

      await driver.wait(
        async () => {
          for (const section of sections) {
            const currentCount =
              await getRecordCount(section);

            if (
              currentCount !== originalCounts[section.name]
            ) {
              return false;
            }
          }

          return true;
        },
        30000,
        "Original records were not restored after clearing the filter."
      );

      // Step 8: Compare original and restored counts.
      console.log("\n========== RESTORED RECORD COUNTS ==========");

      for (const section of sections) {
        const restoredCount =
          await getRecordCount(section);

        const originalCount =
          originalCounts[section.name];

        console.log(
          `${section.name}: Original = ${originalCount}, Restored = ${restoredCount}`
        );

        expect(
          restoredCount,
          `${section.name} records were not restored correctly.`
        ).to.equal(originalCount);
      }

      console.log("\n========== FINAL RESULT ==========");
      console.log("✓ Search filter cleared successfully.");
      console.log("✓ Original records restored in all sections.");

      console.log(
        "\n✓ TC_DROPOFF_019 PASSED."
      );

    } finally {
      // Cleanup: Ensure the search field is empty.
      try {
        const searchBox = await driver.findElement(
          searchBoxLocator
        );

        const value = await searchBox.getAttribute("value");

        if (value && value.trim() !== "") {
          await searchBox.clear();
          await dropOffDetail.waitForLoadingToFinish(60000);

          console.log("✓ Cleanup: Search filter cleared.");
        }
      } catch (error) {
        console.log(
          `⚠ Search cleanup: ${error.message}`
        );
      }
    }
  }
);

it("TC_DROPOFF_020 - Verify selected document count updates when selecting and deselecting documents",
  async function () {
    this.timeout(180000);

    console.log(
      "\n========== TC_DROPOFF_020 - SELECT / DESELECT DOCUMENTS =========="
    );

    const queueTableLocator = By.css("#dropTable");

    const selectedCountLocator =
      dropOffDetail._selectedDropOffDocuments_;

    let selectedOrderIds = [];

    try {
      // Step 1: Wait for DropOff Queue to finish loading.
      await dropOffDetail.waitForLoadingToFinish(60000);

      const queueTable = await driver.wait(
        until.elementLocated(queueTableLocator),
        30000,
        "DropOff Queue table was not found."
      );

      await driver.wait(
        until.elementIsVisible(queueTable),
        15000,
        "DropOff Queue table is not visible."
      );

      console.log("✓ DropOff Queue loaded successfully.");

      // Step 2: Read the initial Selected count.
      const initialSelectedCount =
        await dropOffDetail.getSelectedCount(selectedCountLocator);

      console.log(
        `Initial Selected Count: ${initialSelectedCount}`
      );

      // Step 3: Find two selectable document rows.
      const rows = await driver.findElements(
        By.css("#dropTable tbody tr")
      );

      for (const row of rows) {
        const orderCells = await row.findElements(
          By.css("td.orderIdCol")
        );

        if (orderCells.length === 0) continue;

        const orderId = (await orderCells[0].getText()).trim();

        const checkboxes = await row.findElements(
          By.css("input[type='checkbox']")
        );

        if (!orderId || checkboxes.length === 0) continue;

        const checkbox = checkboxes[0];

        if (
          await checkbox.isDisplayed() &&
          await checkbox.isEnabled()
        ) {
          selectedOrderIds.push(orderId);
        }

        if (selectedOrderIds.length === 2) break;
      }

      if (selectedOrderIds.length !== 2) {
        throw new Error(
          `Expected 2 selectable documents, but found ${selectedOrderIds.length}.`
        );
      }

      console.log(
        `Documents selected for testing: ${selectedOrderIds.join(", ")}`
      );

      // Step 4: Select the first document.
      for (let i = 0; i < selectedOrderIds.length; i++) {
        const orderId = selectedOrderIds[i];

        const rowLocator = By.xpath(
          `//table[@id='dropTable']//tbody//tr[` +
          `.//td[contains(@class,'orderIdCol') and normalize-space(.)='${orderId}']]`
        );

        const row = await driver.wait(
          until.elementLocated(rowLocator),
          15000,
          `Document row ${orderId} was not found.`
        );

        const checkbox = await row.findElement(
          By.css("input[type='checkbox']")
        );

        await driver.wait(
          until.elementIsVisible(checkbox),
          10000,
          `Checkbox for ${orderId} is not visible.`
        );

        await driver.wait(
          until.elementIsEnabled(checkbox),
          10000,
          `Checkbox for ${orderId} is disabled.`
        );

        // Select the document only if it is not already selected.
        if (!(await checkbox.isSelected())) {
          await checkbox.click();
        }

        const expectedCount = initialSelectedCount + i + 1;

        await driver.wait(
          async () => {
            try {
              return (
                await dropOffDetail.getSelectedCount(
                  selectedCountLocator
                )
              ) === expectedCount;
            } catch {
              return false;
            }
          },
          15000,
          `Selected count did not update to ${expectedCount}.`
        );

        const actualCount =
          await dropOffDetail.getSelectedCount(
            selectedCountLocator
          );

        console.log(
          `✓ Selected Order ID: ${orderId} | Selected Count: ${actualCount}`
        );

        expect(actualCount).to.equal(expectedCount);
      }

      // Step 5: Deselect the documents in reverse order.
      for (let i = selectedOrderIds.length - 1; i >= 0; i--) {
        const orderId = selectedOrderIds[i];

        const rowLocator = By.xpath(
          `//table[@id='dropTable']//tbody//tr[` +
          `.//td[contains(@class,'orderIdCol') and normalize-space(.)='${orderId}']]`
        );

        const row = await driver.wait(
          until.elementLocated(rowLocator),
          15000,
          `Document row ${orderId} was not found during deselection.`
        );

        const checkbox = await row.findElement(
          By.css("input[type='checkbox']")
        );

        if (await checkbox.isSelected()) {
          await checkbox.click();
        }

        const expectedCount = initialSelectedCount + i;

        await driver.wait(
          async () => {
            try {
              return (
                await dropOffDetail.getSelectedCount(
                  selectedCountLocator
                )
              ) === expectedCount;
            } catch {
              return false;
            }
          },
          15000,
          `Selected count did not decrease to ${expectedCount}.`
        );

        const actualCount =
          await dropOffDetail.getSelectedCount(
            selectedCountLocator
          );

        console.log(
          `✓ Deselected Order ID: ${orderId} | Selected Count: ${actualCount}`
        );

        expect(actualCount).to.equal(expectedCount);
      }

      // Step 6: Verify the original count is restored.
      const finalSelectedCount =
        await dropOffDetail.getSelectedCount(
          selectedCountLocator
        );

      expect(finalSelectedCount).to.equal(initialSelectedCount);

      console.log("\n========== FINAL RESULT ==========");
      console.log(`Initial Selected Count: ${initialSelectedCount}`);
      console.log(`Final Selected Count  : ${finalSelectedCount}`);
      console.log("✓ Selecting documents increases the count.");
      console.log("✓ Deselecting documents decreases the count.");
      console.log("✓ Original Selected count restored.");

      console.log(
        "\n✓ TC_DROPOFF_020 PASSED."
      );

    } finally {
      // Cleanup: Deselect any test documents still selected.
      for (const orderId of selectedOrderIds) {
        try {
          const rowLocator = By.xpath(
            `//table[@id='dropTable']//tbody//tr[` +
            `.//td[contains(@class,'orderIdCol') and normalize-space(.)='${orderId}']]`
          );

          const rows = await driver.findElements(rowLocator);

          if (rows.length === 0) continue;

          const checkboxes = await rows[0].findElements(
            By.css("input[type='checkbox']")
          );

          if (
            checkboxes.length > 0 &&
            await checkboxes[0].isSelected()
          ) {
            await checkboxes[0].click();
          }
        } catch (cleanupError) {
          console.log(
            `⚠ Cleanup for Order ${orderId}: ${cleanupError.message}`
          );
        }
      }
    }
  }
);

it("TC_DROPOFF_021 - Verify Courier button behavior when no document is selected",
  async function () {
    this.timeout(120000);

    console.log(
      "\n========== TC_DROPOFF_021 - COURIER WITHOUT SELECTION =========="
    );

    // Locators
    const queueTableLocator = By.css("#dropTable");

    // The first Selected button belongs to DropOff Queue.
    const selectedCountLocator = By.xpath(
      "(//button[contains(normalize-space(.),'Selected')])[1]"
    );

    // Courier button in DropOff Queue.
    const courierButtonLocator = By.css(
      "button[ng-click='operationOnDoc()']"
    );

    try {
      // Step 1: Wait until DropOff Queue is loaded.
      await dropOffDetail.waitForLoadingToFinish(60000);

      const queueTable = await driver.wait(
        until.elementLocated(queueTableLocator),
        30000,
        "DropOff Queue table was not found."
      );

      await driver.wait(
        until.elementIsVisible(queueTable),
        15000,
        "DropOff Queue table is not visible."
      );

      console.log("✓ DropOff Queue loaded successfully.");

      // Step 2: Make sure no document is selected.
      const checkboxes = await driver.findElements(
        By.css("#dropTable tbody input[type='checkbox']")
      );

      for (const checkbox of checkboxes) {
        if (
          await checkbox.isDisplayed() &&
          await checkbox.isEnabled() &&
          await checkbox.isSelected()
        ) {
          await checkbox.click();
        }
      }

      // Step 3: Wait for Selected count button.
      const selectedCountElement = await driver.wait(
        until.elementLocated(selectedCountLocator),
        15000,
        "Selected count button was not found."
      );

      await driver.wait(
        until.elementIsVisible(selectedCountElement),
        10000,
        "Selected count button is not visible."
      );

      const selectedText = (
        await selectedCountElement.getText()
      ).trim();

      console.log(`Selected Count Text: ${selectedText}`);

      const selectedMatch = selectedText.match(
        /Selected\s*:\s*(\d+)/i
      );

      expect(
        selectedMatch,
        `Unable to read Selected count: ${selectedText}`
      ).to.not.equal(null);

      const selectedCount = Number(selectedMatch[1]);

      console.log(`Selected Documents: ${selectedCount}`);

      expect(
        selectedCount,
        "No documents should be selected before clicking Courier."
      ).to.equal(0);

      // Step 4: Capture Queue document IDs before clicking Courier.
      const getQueueDocumentIds = async () => {
        const rows = await driver.findElements(
          By.css("#dropTable tbody tr")
        );

        const documentIds = [];

        for (const row of rows) {
          const cells = await row.findElements(
            By.css("td")
          );

          const rowText = (await row.getText()).trim();

          if (!rowText) continue;

          // Keep row text to compare the Queue records.
          documentIds.push(rowText);
        }

        return documentIds;
      };

      const queueBefore = await getQueueDocumentIds();

      console.log(
        `Queue Records Before Click: ${queueBefore.length}`
      );

      // Step 5: Locate Courier button.
      const courierButton = await driver.wait(
        until.elementLocated(courierButtonLocator),
        15000,
        "Courier button was not found in DropOff Queue."
      );

      await driver.wait(
        until.elementIsVisible(courierButton),
        10000,
        "Courier button is not visible."
      );

      console.log("✓ Courier button found.");

      // Step 6: Click Courier without selecting any document.
      await driver.executeScript(
        "arguments[0].scrollIntoView({block:'center'});",
        courierButton
      );

      await courierButton.click();

      console.log(
        "✓ Clicked Courier button without selecting documents."
      );

      // Step 7: Wait for application response.
      await driver.sleep(1500);

      await dropOffDetail.waitForLoadingToFinish(30000);

      // Step 8: Verify Queue records remain unchanged.
      const queueAfter = await getQueueDocumentIds();

      console.log(
        `Queue Records After Click: ${queueAfter.length}`
      );

      expect(
        queueAfter,
        "Queue records should remain unchanged when no document is selected."
      ).to.deep.equal(queueBefore);

      // Step 9: Verify Selected count remains zero.
      const selectedAfterElement = await driver.wait(
        until.elementLocated(selectedCountLocator),
        15000,
        "Selected count button was not found after clicking Courier."
      );

      const selectedAfterText = (
        await selectedAfterElement.getText()
      ).trim();

      console.log(
        `Selected Count After Click: ${selectedAfterText}`
      );

      const selectedAfterMatch = selectedAfterText.match(
        /Selected\s*:\s*(\d+)/i
      );

      expect(
        selectedAfterMatch,
        `Unable to read Selected count after click: ${selectedAfterText}`
      ).to.not.equal(null);

      const selectedAfterCount = Number(
        selectedAfterMatch[1]
      );

      expect(
        selectedAfterCount,
        "Selected count should remain zero."
      ).to.equal(0);

      // Final result
      console.log("\n========== TC_DROPOFF_021 RESULT ==========");
      console.log("✓ No documents were selected.");
      console.log("✓ Courier button was clicked.");
      console.log("✓ No document moved from DropOff Queue.");
      console.log("✓ Selected count remained zero.");
      console.log("✓ TC_DROPOFF_021 PASSED.");

    } catch (error) {
      console.error(
        `✗ TC_DROPOFF_021 FAILED: ${error.message}`
      );

      throw error;
    }
  }
);

it("TC_DROPOFF_022 - Verify Complete button behavior when no document is selected",
  async function () {
    this.timeout(120000);

    console.log(
      "\n========== TC_DROPOFF_022 - COMPLETE WITHOUT SELECTION =========="
    );

    const courierPanelLocator = By.css(
      ".col-md-4.courier"
    );

    const completeButtonLocator = By.css(
      ".col-md-4.courier button[ng-click='dropToComplete()']"
    );

    const selectedCountLocator = By.xpath(
      "//div[contains(@class,'courier')]//button[contains(.,'Selected')]"
    );

    try {
      // Step 1: Wait for Courier panel.
      await dropOffDetail.waitForLoadingToFinish(60000);

      const courierPanel = await driver.wait(
        until.elementLocated(courierPanelLocator),
        30000,
        "Courier panel was not found."
      );

      await driver.wait(
        until.elementIsVisible(courierPanel),
        15000
      );

      console.log("✓ Courier panel loaded successfully.");

      // Step 2: Deselect all selected Courier documents.
      const checkboxes = await courierPanel.findElements(
        By.css("input[type='checkbox']")
      );

      for (const checkbox of checkboxes) {
        if (
          await checkbox.isDisplayed() &&
          await checkbox.isEnabled() &&
          await checkbox.isSelected()
        ) {
          await checkbox.click();
        }
      }

      // Step 3: Verify Selected count is zero.
      const selectedElement = await driver.wait(
        until.elementLocated(selectedCountLocator),
        15000,
        "Selected count was not found in Courier."
      );

      const selectedText = (
        await selectedElement.getText()
      ).trim();

      const selectedMatch = selectedText.match(
        /Selected\s*:\s*(\d+)/i
      );

      if (!selectedMatch) {
        throw new Error(
          `Unable to read Courier Selected count: ${selectedText}`
        );
      }

      const selectedCount = Number(selectedMatch[1]);

      console.log(
        `Selected Courier Documents: ${selectedCount}`
      );

      expect(selectedCount).to.equal(0);

      // Step 4: Capture Courier rows before clicking.
      const rowsBefore = await courierPanel.findElements(
        By.css("table tbody tr")
      );

      const rowCountBefore = rowsBefore.length;

      console.log(
        `Courier Rows Before Click: ${rowCountBefore}`
      );

      // Step 5: Locate Complete button.
      const completeButton = await driver.wait(
        until.elementLocated(completeButtonLocator),
        15000,
        "Complete button was not found in Courier panel."
      );

      await driver.wait(
        until.elementIsVisible(completeButton),
        10000,
        "Complete button is not visible."
      );

      console.log("✓ Complete button found.");

      // Step 6: Click Complete without selecting documents.
      await driver.executeScript(
        "arguments[0].scrollIntoView({block:'center'});",
        completeButton
      );

      await completeButton.click();

      console.log(
        "✓ Clicked Complete without selecting documents."
      );

      // Step 7: Wait for the application response.
      await driver.sleep(1500);

      await dropOffDetail.waitForLoadingToFinish(30000);

      // Step 8: Verify Courier records remain unchanged.
      const courierPanelAfter = await driver.findElement(
        courierPanelLocator
      );

      const rowsAfter = await courierPanelAfter.findElements(
        By.css("table tbody tr")
      );

      const rowCountAfter = rowsAfter.length;

      console.log(
        `Courier Rows After Click: ${rowCountAfter}`
      );

      expect(
        rowCountAfter,
        "Courier records should remain unchanged."
      ).to.equal(rowCountBefore);

      // Step 9: Verify Selected count remains zero.
      const selectedAfter = await driver.findElement(
        selectedCountLocator
      );

      const selectedAfterText = (
        await selectedAfter.getText()
      ).trim();

      const selectedAfterMatch = selectedAfterText.match(
        /Selected\s*:\s*(\d+)/i
      );

      expect(selectedAfterMatch).to.not.equal(null);

      const selectedAfterCount = Number(
        selectedAfterMatch[1]
      );

      expect(selectedAfterCount).to.equal(0);

      console.log(
        "✓ No document moved to Completed."
      );

      console.log(
        "✓ Selected count remains zero."
      );

      console.log(
        "✓ TC_DROPOFF_022 PASSED."
      );
    } catch (error) {
      console.error(
        `✗ TC_DROPOFF_022 FAILED: ${error.message}`
      );

      throw error;
    }
  }
);

it("TC_DROPOFF_023 - Verify invalid customer search displays no matching records",
  async function () {
    this.timeout(180000);

    console.log(
      "\n========== TC_DROPOFF_022 - INVALID CUSTOMER SEARCH =========="
    );

    const invalidCustomer = "NO_SUCH_CUSTOMER_AUTOMATION_987654";

    const searchBoxLocator = By.css(
      "input[placeholder='Filter Anything']"
    );

    // All three DropOff sections.
    const sections = [
      {
        name: "DropOff Queue",
        locator: By.css(".col-md-4:has(#dropTable)")
      },
      {
        name: "Courier",
        locator: By.css(".col-md-4.courier")
      },
      {
        name: "Completed",
        locator: By.css(".col-md-4.completed-docs")
      }
    ];

    try {
      // Step 1: Wait for DropOff page loading to finish.
      await dropOffDetail.waitForLoadingToFinish(60000);

      console.log("✓ DropOff page loaded successfully.");

      // Step 2: Locate the Filter Anything search box.
      const searchBox = await driver.wait(
        until.elementLocated(searchBoxLocator),
        30000,
        "Filter Anything search box was not found."
      );

      await driver.wait(
        until.elementIsVisible(searchBox),
        15000,
        "Search box is not visible."
      );

      // Step 3: Enter an invalid customer name.
      await searchBox.clear();
      await searchBox.sendKeys(invalidCustomer);

      await driver.wait(
        async () => {
          const value = await searchBox.getAttribute("value");
          return value.trim() === invalidCustomer;
        },
        10000,
        "Invalid customer name was not entered correctly."
      );

      console.log(
        `✓ Searched invalid customer: ${invalidCustomer}`
      );

      // Step 4: Wait for Angular filtering to finish.
      await driver.sleep(2000);
      await dropOffDetail.waitForLoadingToFinish(60000);

      // Step 5: Verify that no records are displayed.
      console.log("\n========== SEARCH RESULTS ==========");

      let totalRecords = 0;

      for (const section of sections) {
        const panel = await driver.wait(
          until.elementLocated(section.locator),
          20000,
          `${section.name} section was not found.`
        );

        await driver.wait(
          until.elementIsVisible(panel),
          10000,
          `${section.name} section is not visible.`
        );

        // Read Order ID cells from the current section.
        const orderIdCells = await panel.findElements(
          By.css("td.orderIdCol")
        );

        let visibleRecords = 0;

        for (const cell of orderIdCells) {
          try {
            if (!(await cell.isDisplayed())) {
              continue;
            }

            const orderIdText = (await cell.getText()).trim();
            const title = (
              await cell.getAttribute("title") || ""
            ).trim();

            if (orderIdText !== "" || title !== "") {
              visibleRecords++;
            }
          } catch (error) {
            // Ignore elements refreshed by Angular.
          }
        }

        totalRecords += visibleRecords;

        console.log(
          `${section.name}: ${visibleRecords} record(s) found.`
        );

        // Negative scenario: no records should be displayed.
        expect(
          visibleRecords,
          `Unexpected records found in ${section.name}.`
        ).to.equal(0);
      }

      // Step 6: Verify the overall result.
      console.log("\n========== FINAL RESULT ==========");
      console.log(`Customer Search : ${invalidCustomer}`);
      console.log(`Total Records   : ${totalRecords}`);

      expect(
        totalRecords,
        "Invalid customer search should not return any records."
      ).to.equal(0);

      console.log(
        "✓ No matching records found in DropOff Queue, Courier, or Completed."
      );

      console.log(
        "\n✓ TC_DROPOFF_022 PASSED - Invalid customer search verified."
      );

    } finally {
      // Step 7: Clear the search field for the next test.
      try {
        const currentSearchBox = await driver.findElement(
          searchBoxLocator
        );

        await currentSearchBox.clear();

        await dropOffDetail.waitForLoadingToFinish(60000);

        console.log(
          "✓ Search filter cleared. Original records restored."
        );
      } catch (cleanupError) {
        console.log(
          `⚠ Could not clear search filter: ${cleanupError.message}`
        );
      }
    }
  }
);

it("TC_DROPOFF_024 - Verify Select All Documents button", async function () {

  console.log("\n========== TC_DROPOFF_024 - SELECT ALL DROPOFF DOCUMENTS ==========");

  // Step 1: Click Select All Documents
  await dropOffDetail.clickSelectAllDropOffDocuments();

  // Step 2: Wait for Selected count to update
  await this.driver.wait(
      async () => {
          const count = await dropOffDetail.getDropOffSelectedCount();
          return count > 0;
      },
      30000,
      "Selected count did not update after clicking Select All Documents."
  );

  // Step 3: Read selected count
  const selectedCount = await dropOffDetail.getDropOffSelectedCount();

  console.log("\n========== SELECTION RESULT ==========");
  console.log(`Selected Documents: ${selectedCount}`);

  // Step 4: Verify selection
  expect(selectedCount).to.be.greaterThan(0);

  console.log("✓ Select All Documents button clicked successfully.");
  console.log("✓ Selected count updated successfully.");
  console.log("========== TC_DROPOFF_024 FINISHED ==========\n");
});




  
it("TC_DROPOFF_013 - Verify document counts for 14-10-2026",
  async function () {
      this.timeout(180000);

      try {
         const selectedDate = "14-10-2026";

      console.log(
          `\n========== Date Filter: ${selectedDate} ==========`
      );

      // Select the date and apply the filter.
      await dropOffDetail.selectDateFilter(selectedDate);

      // Read the count from each of the three panels.
      const queueTotal =
          await dropOffDetail.getSectionTotal("DropOff Queue");

      const courierTotal =
          await dropOffDetail.getSectionTotal("Courier");

      const completedTotal =
          await dropOffDetail.getSectionTotal("Completed");

      // Display the results.
      console.log("\n========== Date Filter Results ==========");
      console.log(`Selected Date: ${selectedDate}`);
      console.log(`DropOff Queue Total: ${queueTotal}`);
      console.log(`Courier Total: ${courierTotal}`);
      console.log(`Completed Total: ${completedTotal}`);

      // Validate all three totals.
      expect(queueTotal).to.be.a("number").and.at.least(0);
      expect(courierTotal).to.be.a("number").and.at.least(0);
      expect(completedTotal).to.be.a("number").and.at.least(0);

      console.log(
          "\n✓ Successfully read all three section totals for the selected date."
      ); 
      } finally {
          await dropOffDetail.clearDateFilterOrRefresh(); 
      }
  }
  );

  
});
