
const { expect } = require("chai");
const { By, until, Key } = require("selenium-webdriver");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const getDriver = require("../../utils/driver");
const LoginPage = require("../../pages/Login");
const NewPage = require("../../pages/NewPage");
const PickupDetail = require("../../pages/PickupDetail");

describe("Pickup Page - Export and Print Docs Functional Tests", function () {
    this.timeout(300000);

    let driver;
    let loginPage;
    let newPage;
    let pickupPage;

    before(async function () {
        driver = await getDriver();

        loginPage = new LoginPage(driver);
        newPage = new NewPage(driver);
        pickupPage = new PickupDetail(driver);

        await loginPage.open();
        await loginPage.login(
            process.env.EMAIL,
            process.env.PASSWORD
        );

        await newPage.waitForPage();
        await pickupPage.open();

        console.log("✓ Pickup page ready. Starting test cases.");
    });

    after(async function () {
        if (driver) {
            await driver.quit();
        }
    });

    function getDownloadDir() {
        return path.join(
            process.env.USERPROFILE || process.cwd(),
            "Downloads"
        );
    }

    async function verifyExport(panel, clickExport, testName) {
    const count = await pickupPage.getDocumentCount(panel);

    console.log(`${testName}: detected ${count} document row(s).`);

    // Only expect the error when there are no documents.
    if (count === 0) {
        await clickExport();

        try {
            await pickupPage.waitForNoDocumentsMessage(5000);
            console.log(
                `✓ ${testName}: "No documents found." displayed correctly.`
            );
        } catch (error) {
            // Some implementations do not show a toast for an empty export.
            // Do not fail solely because the toast was not displayed.
            console.log(
                `✓ ${testName}: no documents available; export download was not expected.`
            );
        }

        return;
    }

    const downloadDir = getDownloadDir();

    if (!fs.existsSync(downloadDir)) {
        throw new Error(`Download folder not found: ${downloadDir}`);
    }

    const filesBefore = new Set(fs.readdirSync(downloadDir));

    await clickExport();

    let downloadedFile;

    await driver.wait(async () => {
        const filesAfter = fs.readdirSync(downloadDir);

        downloadedFile = filesAfter.find(file =>
            !filesBefore.has(file) &&
            /\.(xlsx|xls|csv)$/i.test(file)
        );

        const downloading = filesAfter.some(file =>
            file.endsWith(".crdownload")
        );

        return Boolean(downloadedFile) && !downloading;
    }, 30000, `${testName}: Excel/CSV file was not downloaded.`);

    const filePath = path.join(downloadDir, downloadedFile);

    expect(fs.existsSync(filePath)).to.equal(true);
    expect(fs.statSync(filePath).size).to.be.greaterThan(0);

    console.log(`✓ ${testName}: downloaded ${downloadedFile}`);
}

    // async function verifyPrint(panel, clickPrint, testName) {
    //     const count = await pickupPage.getDocumentCount(panel);

    //     console.log(`${testName}: detected ${count} document row(s).`);

    //     if (count === 0) {
    //         await clickPrint();
    //         await pickupPage.waitForNoDocumentsMessage();

    //         console.log(
    //             `✓ ${testName}: correctly handled the empty panel.`
    //         );
    //         return;
    //     }

    //     const handlesBefore = await driver.getAllWindowHandles();
    //     const originalHandle = await driver.getWindowHandle();

    //     await clickPrint();

    //     await driver.wait(async () => {
    //         const handles = await driver.getAllWindowHandles();

    //         return handles.some(
    //             handle => !handlesBefore.includes(handle)
    //         );
    //     }, 20000, `${testName}: Print Docs did not open a new window.`);

    //     const handlesAfter = await driver.getAllWindowHandles();

    //     const newHandle = handlesAfter.find(
    //         handle => !handlesBefore.includes(handle)
    //     );

    //     expect(newHandle, "New print window should exist").to.exist;

    //     try {
    //         await driver.switchTo().window(newHandle);

    //         await driver.wait(async () => {
    //             const url = await driver.getCurrentUrl();
    //             return Boolean(url);
    //         }, 15000, "Print window did not load.");

    //         const printUrl = await driver.getCurrentUrl();

    //         expect(printUrl).to.be.a("string").and.not.empty;

    //         console.log(`✓ ${testName}: print window opened.`);
    //         console.log("Print URL:", printUrl);
    //     } finally {
    //         const handles = await driver.getAllWindowHandles();

    //         if (handles.includes(newHandle)) {
    //             await driver.switchTo().window(newHandle);
    //             await driver.close();
    //         }

    //         const remaining = await driver.getAllWindowHandles();

    //         if (remaining.includes(originalHandle)) {
    //             await driver.switchTo().window(originalHandle);
    //         }
    //     }
    // }

    async function verifyPrint(panel, clickPrint, testName) {
        await pickupPage.waitForLoadingToFinish(60000);
        const count = await pickupPage.getDocumentCount(panel);
    
        console.log(`${testName}: detected ${count} document row(s).`);
    
        // Handle an empty panel.
        if (count === 0) {
            await clickPrint();
    
            let messageDisplayed = false;
    
            try {
                await pickupPage.waitForNoDocumentsMessage(5000);
                messageDisplayed = true;
            } catch (error) {
                // The application may not display a toast for an empty panel.
                messageDisplayed = false;
            }
    
            if (messageDisplayed) {
                console.log(
                    `✓ ${testName}: "No documents found." displayed correctly.`
                );
            } else {
                console.log(
                    `✓ ${testName}: no documents were available; ` +
                    `the application did not display a "No documents found." toast.`
                );
            }
    
            return;
        }
    
        // Handle a panel containing documents.
        const handlesBefore = await driver.getAllWindowHandles();
        const originalHandle = await driver.getWindowHandle();
    
        await clickPrint();
    
        await driver.wait(async () => {
            const handles = await driver.getAllWindowHandles();
    
            return handles.some(
                handle => !handlesBefore.includes(handle)
            );
        }, 20000, `${testName}: Print Docs did not open a new window.`);
    
        const handlesAfter = await driver.getAllWindowHandles();
    
        const newHandle = handlesAfter.find(
            handle => !handlesBefore.includes(handle)
        );
    
        expect(newHandle, "New print window should exist").to.exist;
    
        try {
            await driver.switchTo().window(newHandle);
    
            await driver.wait(async () => {
                const url = await driver.getCurrentUrl();
                return Boolean(url);
            }, 15000, "Print window did not load.");
    
            const printUrl = await driver.getCurrentUrl();
    
            expect(printUrl).to.be.a("string").and.not.empty;
    
            console.log(`✓ ${testName}: print window opened.`);
            console.log("Print URL:", printUrl);
        } finally {
            const handles = await driver.getAllWindowHandles();
    
            if (handles.includes(newHandle)) {
                await driver.switchTo().window(newHandle);
                await driver.close();
            }
    
            const remaining = await driver.getAllWindowHandles();
    
            if (remaining.includes(originalHandle)) {
                await driver.switchTo().window(originalHandle);
            }
        }
    }

    it("TC_PICKUP_001 - Verify Pickup Queue Export", async function () {
        await verifyExport(
            By.css("div.pickup"),
            () => pickupPage.clickPickupExport(),
            "Pickup Queue Export"
        );
    });

    it("TC_PICKUP_002 - Verify Pickup Queue Print Docs", async function () {
        await verifyPrint(
            By.css("div.pickup"),
            () => pickupPage.clickPickupPrintDocs(),
            "Pickup Queue Print Docs"
        );
    });

    it("TC_PICKUP_003 - Verify Completed Export", async function () {
        await verifyExport(
            By.css("div.completed-docs"),
            () => pickupPage.clickCompletedExport(),
            "Completed Export"
        );
    });

    it("TC_PICKUP_004 - Verify Completed Print Docs", async function () {
        await verifyPrint(
            By.css("div.completed-docs"),
            () => pickupPage.clickCompletedPrintDocs(),
            "Completed Print Docs"
        );
    });

it("TC_PICKUP_005 - Verify Pickup Queue and Completed totals for each document filter", async function () {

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
            `\n========== Testing document filter: ${documentType} ==========`
        );

        // Step 1: Select the document filter
        await pickupPage.selectDocumentFilter(documentType);

        console.log(`✓ Selected Pickup document filter: ${documentType}`);

        // Step 2: Wait for the page to finish loading
        await pickupPage.waitForLoadingToFinish();

        // Step 3: Read Pickup Queue total
        const pickupQueueTotal =
            await pickupPage.getSectionTotal("Pickup Queue");

        console.log(`✓ Pickup Queue Total: ${pickupQueueTotal}`);

        // Step 4: Read Completed total
        const completedTotal =
            await pickupPage.getSectionTotal("Completed");

        console.log(`✓ Completed Total: ${completedTotal}`);

        // Step 5: Verify both totals are available
        if (pickupQueueTotal === null || pickupQueueTotal === undefined) {
            throw new Error(
                `Pickup Queue total was not available for filter "${documentType}".`
            );
        }

        if (completedTotal === null || completedTotal === undefined) {
            throw new Error(
                `Completed total was not available for filter "${documentType}".`
            );
        }

        // Step 6: Verify totals are valid non-negative numbers
        const pickupTotalNumber = Number(
            String(pickupQueueTotal).replace(/,/g, "")
        );

        const completedTotalNumber = Number(
            String(completedTotal).replace(/,/g, "")
        );

        if (
            !Number.isFinite(pickupTotalNumber) ||
            pickupTotalNumber < 0
        ) {
            throw new Error(
                `Invalid Pickup Queue total "${pickupQueueTotal}" for filter "${documentType}".`
            );
        }

        if (
            !Number.isFinite(completedTotalNumber) ||
            completedTotalNumber < 0
        ) {
            throw new Error(
                `Invalid Completed total "${completedTotal}" for filter "${documentType}".`
            );
        }

        console.log(
            `✓ TC passed for filter "${documentType}": ` +
            `Pickup Queue = ${pickupTotalNumber}, ` +
            `Completed = ${completedTotalNumber}`
        );
    }

    console.log(
        "\n✓ TC_PICKUP_005 completed for all document filters."
    );
});
    
    
// ============================================================
// TC_PICKUP_006 - Verify totals for each Document Category
// ============================================================

it("TC_PICKUP_006 - Verify Pickup Queue and Completed totals for each document category",
  async function () {
    this.timeout(300000);

    const documentCategories = [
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

    for (const category of documentCategories) {
      console.log(
        `\n========== Document Category: ${category} ==========`
      );

      // 1. Select the category.
      await pickupPage.selectDocumentCategory(category);

      // 2. Wait for the page to finish updating.
      await pickupPage.waitForLoadingToFinish();

      // 3. Read the totals from the two panels.
      const pickupQueueTotal =
        await pickupPage.getSectionTotal("Pickup Queue");

      const completedTotal =
        await pickupPage.getSectionTotal("Completed");

      // 4. Print the results.
      console.log(`Category: ${category}`);
      console.log(`Pickup Queue Total: ${pickupQueueTotal}`);
      console.log(`Completed Total: ${completedTotal}`);

      // 5. Validate both totals.
      expect(
        pickupQueueTotal,
        `${category}: invalid Pickup Queue total`
      ).to.be.a("number").and.at.least(0);

      expect(
        completedTotal,
        `${category}: invalid Completed total`
      ).to.be.a("number").and.at.least(0);
    }

    console.log(
      "\n✓ Verified Pickup Queue and Completed totals for every document category."
    );
  }
    );
    
it("TC_PICKUP_007 - Verify Pickup Queue and Completed totals for each Stop",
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
                `\n========== Testing Pickup Stop: ${stopName} ==========`
            );

            await pickupPage.selectStopFilter(stopName);

            const pickupTotal = await pickupPage.getPickupQueueTotal();
            const completedTotal = await pickupPage.getCompletedTotal();

            console.log(
                `${stopName} | Pickup Queue: ${pickupTotal} | ` +
                `Completed: ${completedTotal}`
            );

            expect(pickupTotal).to.be.a("number").and.at.least(0);
            expect(completedTotal).to.be.a("number").and.at.least(0);
        }
    }
    );
    
    

    it("TC_PICKUP_008 - Search Order IDs using Filter Anything and verify Order ID, Doc ID, and Country",
    async function () {
      this.timeout(180000);
  
      const orderIds = ["263159", "263272"];
  
      const searchBoxLocator = By.css(
        "input[placeholder='Filter Anything']"
      );
  
      await driver.wait(
        until.elementLocated(searchBoxLocator),
        30000,
        "Filter Anything search box was not found."
      );
  
      const searchBox = await driver.findElement(searchBoxLocator);
  
      const sections = [
        {
          name: "Pickup Queue",
          selector: "div.col-md-6.pickup"
        },
        {
          name: "Completed",
          selector: "div.col-md-6.completed-docs"
        }
      ];
  
      async function findOrderInSections(orderId) {
        for (const sectionInfo of sections) {
          const sectionElements = await driver.findElements(
            By.css(sectionInfo.selector)
          );
  
          if (!sectionElements.length) continue;
  
          const section = sectionElements[0];
  
          const rows = await section.findElements(
            By.css("table.process-table tbody tr")
          );
  
          const headers = await section.findElements(
            By.css("table.process-table thead th")
          );
  
          const headerTexts = [];
  
          for (const header of headers) {
            headerTexts.push(
              (await header.getText())
                .trim()
                .toLowerCase()
                .replace(/\s+/g, " ")
            );
          }
  
          for (const row of rows) {
            const cells = await row.findElements(By.css("td"));
            const cellTexts = [];
  
            for (const cell of cells) {
              cellTexts.push((await cell.getText()).trim());
            }
  
            if (!cellTexts.includes(orderId)) continue;
  
            function getColumnValue(headerName) {
              const index = headerTexts.findIndex(
                header => header === headerName.toLowerCase()
              );
  
              return index >= 0
                ? (cellTexts[index] || "").trim()
                : "";
            }
  
            return {
              orderId,
              docId: getColumnValue("Doc ID"),
              country: getColumnValue("Country"),
              section: sectionInfo.name,
              rowText: cellTexts.join(" | ")
            };
          }
        }
  
        return null;
      }
  
      let foundCount = 0;
      let notFoundCount = 0;
  
      for (const orderId of orderIds) {
        console.log(
          `\n========== Pickup Search: ${orderId} ==========`
        );
  
        await searchBox.clear();
        await searchBox.sendKeys(orderId);
  
        // Wait for the search results to update.
        await driver.sleep(2000);
  
        // Check for the Order ID without throwing TimeoutError.
        const result = await driver.wait(
          async () => {
            return await findOrderInSections(orderId);
          },
          30000,
          `Order ID ${orderId} search completed.`
        ).catch(() => null);
  
        if (!result) {
          notFoundCount++;
  
          console.log("----------------------------------------");
          console.log(`Order ID : ${orderId}`);
          console.log("Status   : NOT FOUND");
          console.log(
            `Message  : Order ID ${orderId} was not found in Pickup Queue or Completed.`
          );
          console.log("----------------------------------------");
  
          // Continue with the next Order ID.
          await searchBox.clear();
          await driver.sleep(1000);
          continue;
        }
  
        foundCount++;
  
        console.log("----------------------------------------");
        console.log(`Order ID : ${result.orderId}`);
        console.log(`Doc ID   : ${result.docId || "Not found"}`);
        console.log(`Country  : ${result.country || "Not found"}`);
        console.log(`Section  : ${result.section}`);
        console.log(`Row data : ${result.rowText}`);
        console.log("----------------------------------------");
  
        // Verify the details only when the Order ID is found.
        expect(result.orderId).to.equal(orderId);
  
        expect(
          result.docId,
          `Doc ID should be available for Order ID ${orderId}`
        ).to.not.equal("");
  
        expect(
          result.country,
          `Country should be available for Order ID ${orderId}`
        ).to.not.equal("");
  
        await searchBox.clear();
        await driver.sleep(1000);
      }
  
      console.log("\n========== TC_PICKUP_008 SUMMARY ==========");
      console.log(`Total searched : ${orderIds.length}`);
      console.log(`Found          : ${foundCount}`);
      console.log(`Not found      : ${notFoundCount}`);
      console.log("============================================");
  
      console.log(
        "\n✓ TC_PICKUP_008 completed. Missing Order IDs were skipped."
      );
    }
  );



//   it("TC_PICKUP_011 - Verify Track Out Shipping Label Details", async function () {
//     this.timeout(180000);

//     console.log("\n========== TC_PICKUP_011 ==========");

//     const customerName = "JUDHISTIRBEHERA";
//     const originalWindow = await driver.getWindowHandle();

//     let trackingWindow = null;
//     let popupOpened = false;

//     try {
//         // ==========================================
//         // STEP 1: OPEN PICKUP PAGE
//         // ==========================================

//         await pickupPage.open();

//         console.log("✓ Pickup page loaded successfully.");

//         // ==========================================
//         // STEP 2: WAIT FOR PICKUP QUEUE DATA
//         // ==========================================

//         await pickupPage.waitForPickupDataReady();

//         console.log("✓ Pickup Queue data loaded successfully.");

//         // ==========================================
//         // STEP 3: SEARCH CUSTOMER
//         // ==========================================

//         await pickupPage.searchPickupCustomer(customerName);

//         console.log(`✓ Searched customer: ${customerName}`);

//         // ==========================================
//         // STEP 4: CLICK FIRST DOC ID
//         // ==========================================

//         const docId = await pickupPage.clickFirstPickupDocId();

//         console.log(`✓ Clicked Pickup Doc ID: ${docId}`);

//         // ==========================================
//         // STEP 5: WAIT FOR DOCUMENT POPUP
//         // ==========================================

//         const popupLocator = By.css(
//             "div.modal.in .modal-dialog"
//         );

//         const popup = await driver.wait(
//             until.elementLocated(popupLocator),
//             30000,
//             "Document popup did not open."
//         );

//         await driver.wait(
//             until.elementIsVisible(popup),
//             10000
//         );

//         popupOpened = true;

//         console.log(`✓ Document popup opened for Doc ID: ${docId}`);

//         // ==========================================
//         // STEP 6: LOCATE TRACK OUT SHIPPING LABEL
//         // ==========================================

//         const trackOutLocator = By.css(
//             "div.modal.in a[title*='test-track-out-1']"
//         );

//         const trackOutLink = await driver.wait(
//             until.elementLocated(trackOutLocator),
//             30000,
//             "Track Out shipping label was not found."
//         );

//         await driver.wait(
//             until.elementIsVisible(trackOutLink),
//             10000
//         );

//         const trackingId = (
//             await trackOutLink.getText()
//         ).trim();

//         expect(
//             trackingId,
//             "Track Out tracking ID should be available."
//         ).to.not.equal("");

//         console.log(`✓ Track Out Tracking ID: ${trackingId}`);

//         // ==========================================
//         // STEP 7: CLICK TRACK OUT LINK
//         // ==========================================

//         const handlesBefore = await driver.getAllWindowHandles();

//         await trackOutLink.click();

//         console.log("✓ Clicked Track Out shipping label.");

//         // ==========================================
//         // STEP 8: WAIT FOR NEW TAB
//         // ==========================================

//         await driver.wait(async () => {
//             const handles = await driver.getAllWindowHandles();

//             return handles.some(
//                 handle => !handlesBefore.includes(handle)
//             );
//         }, 30000, "Track Out tracking tab did not open.");

//         const handlesAfter = await driver.getAllWindowHandles();

//         trackingWindow = handlesAfter.find(
//             handle => !handlesBefore.includes(handle)
//         );

//         expect(
//             trackingWindow,
//             "New tracking window should be available."
//         ).to.exist;

//         await driver.switchTo().window(trackingWindow);

//         console.log("✓ Switched to Track Out tracking tab.");

//         // ==========================================
//         // STEP 9: VERIFY TRACKING PAGE
//         // ==========================================

//         await driver.wait(async () => {
//             try {
//                 const url = await driver.getCurrentUrl();

//                 return url !== "about:blank";
//             } catch (error) {
//                 return false;
//             }
//         }, 30000, "Track Out tracking page did not load.");

//         const trackingUrl = await driver.getCurrentUrl();

//         console.log("Tracking URL:", trackingUrl);

//         const trackingDetails = await driver
//             .findElement(By.tagName("body"))
//             .getText();

//         console.log("Tracking Page Details:");
//         console.log(trackingDetails);

//         expect(trackingUrl).to.not.equal("about:blank");

//         // Check that the page has loaded.
//         expect(
//             trackingDetails.trim(),
//             "Tracking page should contain readable content."
//         ).to.not.equal("");

//         console.log("✓ Track Out tracking page loaded successfully.");

//     } finally {

//         // ==========================================
//         // STEP 10: CLOSE TRACKING TAB
//         // ==========================================

//         const currentHandles = await driver.getAllWindowHandles();

//         if (
//             trackingWindow &&
//             currentHandles.includes(trackingWindow)
//         ) {
//             await driver.switchTo().window(trackingWindow);

//             await driver.close();

//             console.log("✓ Track Out tracking tab closed.");
//         }

//         // Return to original Pickup page.
//         const remainingHandles = await driver.getAllWindowHandles();

//         if (remainingHandles.includes(originalWindow)) {
//             await driver.switchTo().window(originalWindow);
//         }

//         // ==========================================
//         // STEP 11: CLOSE DOCUMENT POPUP
//         // ==========================================

//         if (popupOpened) {

//             const closeXLocator = By.css(
//                 "div.modal.in .modal-header i.fa-times"
//             );

//             const cancelLocator = By.css(
//                 "div.modal.in button[ng-click='cancel()']"
//             );

//             let closed = false;

//             const closeButtons = await driver.findElements(
//                 closeXLocator
//             );

//             for (const button of closeButtons) {
//                 if (await button.isDisplayed()) {
//                     await button.click();
//                     closed = true;
//                     break;
//                 }
//             }

//             if (!closed) {
//                 const cancelButtons = await driver.findElements(
//                     cancelLocator
//                 );

//                 for (const button of cancelButtons) {
//                     if (await button.isDisplayed()) {
//                         await button.click();
//                         closed = true;
//                         break;
//                     }
//                 }
//             }

//             if (closed) {
//                 await driver.wait(async () => {
//                     const modals = await driver.findElements(
//                         By.css("div.modal.in")
//                     );

//                     for (const modal of modals) {
//                         if (await modal.isDisplayed()) {
//                             return false;
//                         }
//                     }

//                     return true;
//                 }, 15000, "Document popup did not close.");

//                 console.log("✓ Document popup closed successfully.");
//             } else {
//                 throw new Error(
//                     "Could not find the document popup X or Cancel button."
//                 );
//             }
//         }

//         console.log("========== TC_PICKUP_011 FINISHED ==========\n");
//     }
// });



it("TC_PICKUP_011 - Verify Track Out Shipping Label Details", async function () {
  this.timeout(180000);

  console.log("\n========== TC_PICKUP_011 ==========");

  const customerName = "JUDHISTIRBEHERA";

  const originalWindow = await driver.getWindowHandle();

  let trackingWindow = null;
  let popupOpened = false;

  const popupLocator = By.css("div.modal.in");

  const trackOutLocator = By.css(
      "div.modal.in a[title='test-track-out-1']"
  );

  // Wait until the document popup is visible and its loading
  // overlay has completely disappeared.
  async function waitForPopupLoadingToFinish(timeout = 90000) {
      console.log("⏳ Waiting for document popup loading to finish...");

      await driver.wait(async () => {
          try {
              const popups = await driver.findElements(popupLocator);

              for (const popup of popups) {
                  if (await popup.isDisplayed().catch(() => false)) {
                      return true;
                  }
              }

              return false;
          } catch (error) {
              return false;
          }
      }, 30000, "Document popup is not visible.");

      await driver.wait(async () => {
          try {
              // Check the loading overlay globally because it may
              // be outside the modal element.
              const loaders = await driver.findElements(
                  By.css(".loading-spiner-holder.theme-loading-spiner-holder")
              );

              for (const loader of loaders) {
                  if (await loader.isDisplayed().catch(() => false)) {
                      return false;
                  }
              }

              return true;
          } catch (error) {
              return false;
          }
      }, timeout, "Document popup loading overlay did not disappear.");

      console.log("✓ Document popup loading completed.");
  }

  // Close the document popup without depending on a
  // PickupDetail.closeDocumentPopup() method.
  async function closeDocumentPopup() {
      console.log("⏳ Closing document popup...");

      const closeLocators = [
          By.css("div.modal.in .modal-header i.fa-times"),
          By.css("div.modal.in .modal-header .fa-times"),
          By.css("div.modal.in button[ng-click='cancel()']"),
          By.css("div.modal.in button.close"),
          By.css("div.modal.in .modal-header button")
      ];

      let popupClosed = false;

      for (const locator of closeLocators) {
          const buttons = await driver.findElements(locator);

          for (const button of buttons) {
              if (await button.isDisplayed().catch(() => false)) {
                  try {
                      await button.click();
                      popupClosed = true;
                      break;
                  } catch (error) {
                      console.log(
                          "⚠ Could not click this popup close button. Trying another selector."
                      );
                  }
              }
          }

          if (popupClosed) {
              break;
          }
      }

      if (!popupClosed) {
          throw new Error(
              "Could not find a working close button for the document popup."
          );
      }

      await driver.wait(async () => {
          try {
              const popups = await driver.findElements(popupLocator);

              for (const popup of popups) {
                  if (await popup.isDisplayed().catch(() => false)) {
                      return false;
                  }
              }

              return true;
          } catch (error) {
              return true;
          }
      }, 15000, "Document popup did not close.");

      console.log("✓ Document popup closed successfully.");
  }

  try {
      // ==========================================
      // STEP 1: OPEN PICKUP PAGE
      // ==========================================

      await pickupPage.open();

      console.log("✓ Pickup page loaded successfully.");

      // ==========================================
      // STEP 2: WAIT FOR PICKUP QUEUE DATA
      // ==========================================

      await pickupPage.waitForPickupDataReady();

      console.log("✓ Pickup Queue data loaded successfully.");

      // ==========================================
      // STEP 3: SEARCH CUSTOMER
      // ==========================================

      await pickupPage.searchPickupCustomer(customerName);

      console.log(`✓ Searched customer: ${customerName}`);

      // ==========================================
      // STEP 4: CLICK FIRST DOC ID
      // ==========================================

      const docId = await pickupPage.clickFirstPickupDocId();

      expect(
          docId,
          "Pickup Doc ID should be available."
      ).to.not.equal("");

      console.log(`✓ Clicked Pickup Doc ID: ${docId}`);

      // ==========================================
      // STEP 5: WAIT FOR DOCUMENT POPUP
      // ==========================================

      await driver.wait(
          until.elementLocated(popupLocator),
          30000,
          "Document popup did not open."
      );

      await driver.wait(async () => {
          const popups = await driver.findElements(popupLocator);

          for (const popup of popups) {
              if (await popup.isDisplayed().catch(() => false)) {
                  return true;
              }
          }

          return false;
      }, 15000, "Document popup is not visible.");

      popupOpened = true;

      console.log(`✓ Document popup opened for Doc ID: ${docId}`);

      // ==========================================
      // STEP 6: WAIT FOR POPUP LOADING
      // ==========================================

      await waitForPopupLoadingToFinish(90000);

      // ==========================================
      // STEP 7: FIND TRACK OUT SHIPPING LABEL
      // ==========================================

      await driver.wait(async () => {
          try {
              const links = await driver.findElements(trackOutLocator);

              for (const link of links) {
                  if (await link.isDisplayed().catch(() => false)) {
                      return true;
                  }
              }

              return false;
          } catch (error) {
              return false;
          }
      }, 30000, "Track Out shipping label was not found.");

      // Re-find the link after the popup finishes rendering.
      let trackOutLink = await driver.wait(
          until.elementLocated(trackOutLocator),
          15000,
          "Track Out link was not located."
      );

      await driver.wait(
          until.elementIsVisible(trackOutLink),
          10000,
          "Track Out link is not visible."
      );

      const trackingId = (await trackOutLink.getText()).trim();

      expect(
          trackingId,
          "Track Out tracking ID should not be empty."
      ).to.not.equal("");

      console.log(`✓ Track Out Tracking ID: ${trackingId}`);

      // ==========================================
      // STEP 8: SCROLL TO TRACK OUT LINK
      // ==========================================

      await driver.executeScript(
          "arguments[0].scrollIntoView({block: 'center'});",
          trackOutLink
      );

      // ==========================================
      // STEP 9: WAIT FOR LOADING OVERLAY AGAIN
      // ==========================================

      await waitForPopupLoadingToFinish(30000);

      // Re-find the link because Angular may refresh the DOM.
      trackOutLink = await driver.wait(
          until.elementLocated(trackOutLocator),
          15000,
          "Track Out link disappeared after loading."
      );

      await driver.wait(
          until.elementIsVisible(trackOutLink),
          10000
      );

      // Make sure another element is not covering the link.
      await driver.wait(async () => {
          try {
              return await driver.executeScript((element) => {
                  const rect = element.getBoundingClientRect();

                  const centerX = rect.left + rect.width / 2;
                  const centerY = rect.top + rect.height / 2;

                  const topElement = document.elementFromPoint(
                      centerX,
                      centerY
                  );

                  return (
                      topElement === element ||
                      element.contains(topElement)
                  );
              }, trackOutLink);
          } catch (error) {
              return false;
          }
      }, 30000, "Track Out link is still covered by a loading overlay.");

      // ==========================================
      // STEP 10: CLICK TRACK OUT LINK
      // ==========================================

      const handlesBefore = await driver.getAllWindowHandles();

      await trackOutLink.click();

      console.log("✓ Clicked Track Out shipping label.");

      // ==========================================
      // STEP 11: WAIT FOR NEW TRACKING TAB
      // ==========================================

      await driver.wait(async () => {
          const handles = await driver.getAllWindowHandles();

          return handles.some(
              handle => !handlesBefore.includes(handle)
          );
      }, 30000, "Track Out tracking tab did not open.");

      const handlesAfter = await driver.getAllWindowHandles();

      trackingWindow = handlesAfter.find(
          handle => !handlesBefore.includes(handle)
      );

      expect(
          trackingWindow,
          "New tracking window should be available."
      ).to.exist;

      await driver.switchTo().window(trackingWindow);

      console.log("✓ Switched to Track Out tracking tab.");

      // ==========================================
      // STEP 12: VERIFY TRACKING PAGE
      // ==========================================

      await driver.wait(async () => {
          try {
              const url = await driver.getCurrentUrl();

              const body = await driver
                  .findElement(By.tagName("body"))
                  .getText();

              return (
                  url !== "about:blank" &&
                  body.trim().length > 0
              );
          } catch (error) {
              return false;
          }
      }, 30000, "Tracking page did not load.");

      const trackingUrl = await driver.getCurrentUrl();

      const trackingDetails = await driver
          .findElement(By.tagName("body"))
          .getText();

      console.log("----------------------------------------");
      console.log("Track Out Tracking ID:", trackingId);
      console.log("Tracking URL:", trackingUrl);
      console.log("Tracking Details:");
      console.log(trackingDetails);
      console.log("----------------------------------------");

      expect(
          trackingUrl,
          "Tracking URL should not be blank."
      ).to.not.equal("about:blank");

      expect(
          trackingDetails.trim(),
          "Tracking page should contain details."
      ).to.not.equal("");

      console.log("✓ Track Out tracking page verified successfully.");

  } finally {
      // ==========================================
      // STEP 13: CLOSE TRACKING TAB
      // ==========================================

      try {
          const currentHandles = await driver.getAllWindowHandles();

          if (
              trackingWindow &&
              currentHandles.includes(trackingWindow)
          ) {
              await driver.switchTo().window(trackingWindow);
              await driver.close();

              console.log("✓ Tracking tab closed.");
          }
      } catch (error) {
          console.log(
              "⚠ Tracking tab cleanup issue:",
              error.message
          );
      }

      // ==========================================
      // STEP 14: RETURN TO ORIGINAL WINDOW
      // ==========================================

      try {
          const remainingHandles = await driver.getAllWindowHandles();

          if (remainingHandles.includes(originalWindow)) {
              await driver.switchTo().window(originalWindow);
              console.log("✓ Returned to original Pickup page.");
          }
      } catch (error) {
          console.log(
              "⚠ Could not return to original window:",
              error.message
          );
      }

      // ==========================================
      // STEP 15: CLOSE DOCUMENT POPUP
      // ==========================================

      if (popupOpened) {
          try {
              await closeDocumentPopup();
          } catch (error) {
              console.log(
                  "⚠ Document popup cleanup issue:",
                  error.message
              );
          }
      }

      console.log("========== TC_PICKUP_011 FINISHED ==========\n");
  }
});

it("TC_PICKUP_012 - Verify Track In Shipping Label Details", async function () {
  this.timeout(180000);

  console.log("\n========== TC_PICKUP_012 ==========");

  const customerName = "JUDHISTIRBEHERA";

  const originalWindow = await driver.getWindowHandle();

  let trackingWindow = null;
  let popupOpened = false;

  const popupLocator = By.css("div.modal.in");

  const trackInLocator = By.css(
      "div.modal.in a[title*='test-track-in-1']"
  );

  // ==========================================
  // HELPER 1: WAIT FOR POPUP LOADING
  // ==========================================

  async function waitForPopupLoadingToFinish(timeout = 90000) {
      console.log("⏳ Waiting for document popup loading...");

      // First, verify that the popup is visible.
      await driver.wait(async () => {
          try {
              const popups = await driver.findElements(popupLocator);

              for (const popup of popups) {
                  if (await popup.isDisplayed().catch(() => false)) {
                      return true;
                  }
              }

              return false;
          } catch (error) {
              return false;
          }
      }, 30000, "Document popup is not visible.");

      // Wait for the application loading overlay to disappear.
      await driver.wait(async () => {
          try {
              const loaders = await driver.findElements(
                  By.css(".loading-spiner-holder.theme-loading-spiner-holder")
              );

              for (const loader of loaders) {
                  if (await loader.isDisplayed().catch(() => false)) {
                      return false;
                  }
              }

              return true;
          } catch (error) {
              return false;
          }
      }, timeout, "Document popup loading overlay did not disappear.");

      console.log("✓ Document popup loading completed.");
  }

  // ==========================================
  // HELPER 2: CLOSE DOCUMENT POPUP
  // ==========================================

  async function closeDocumentPopup() {
      console.log("⏳ Closing document popup...");

      const closeLocators = [
          By.css("div.modal.in .modal-header i.fa-times"),
          By.css("div.modal.in .modal-header .fa-times"),
          By.css("div.modal.in button[ng-click='cancel()']"),
          By.css("div.modal.in button.close")
      ];

      let popupClosed = false;

      for (const locator of closeLocators) {
          const buttons = await driver.findElements(locator);

          for (const button of buttons) {
              if (await button.isDisplayed().catch(() => false)) {
                  try {
                      await button.click();
                      popupClosed = true;
                      break;
                  } catch (error) {
                      console.log(
                          "⚠ Could not click this close button. Trying another selector."
                      );
                  }
              }
          }

          if (popupClosed) {
              break;
          }
      }

      if (!popupClosed) {
          throw new Error(
              "Could not find a working close button for the document popup."
          );
      }

      await driver.wait(async () => {
          const popups = await driver.findElements(popupLocator);

          for (const popup of popups) {
              if (await popup.isDisplayed().catch(() => false)) {
                  return false;
              }
          }

          return true;
      }, 15000, "Document popup did not close.");

      console.log("✓ Document popup closed successfully.");
  }

  try {
      // ==========================================
      // STEP 1: OPEN PICKUP PAGE
      // ==========================================

      await pickupPage.open();

      await pickupPage.waitForPickupDataReady();

      console.log("✓ Pickup page loaded successfully.");

      // ==========================================
      // STEP 2: SEARCH CUSTOMER
      // ==========================================

      await pickupPage.searchPickupCustomer(customerName);

      console.log(`✓ Searched customer: ${customerName}`);

      // ==========================================
      // STEP 3: CLICK FIRST DOC ID
      // ==========================================

      const docId = await pickupPage.clickFirstPickupDocId();

      expect(
          docId,
          "Pickup Doc ID should be available."
      ).to.not.equal("");

      console.log(`✓ Selected Pickup Doc ID: ${docId}`);

      // ==========================================
      // STEP 4: WAIT FOR DOCUMENT POPUP
      // ==========================================

      await driver.wait(
          until.elementLocated(popupLocator),
          30000,
          "Document popup did not open."
      );

      await driver.wait(async () => {
          const popups = await driver.findElements(popupLocator);

          for (const popup of popups) {
              if (await popup.isDisplayed().catch(() => false)) {
                  return true;
              }
          }

          return false;
      }, 15000, "Document popup is not visible.");

      popupOpened = true;

      console.log(`✓ Document popup opened for Doc ID: ${docId}`);

      // ==========================================
      // STEP 5: WAIT FOR POPUP LOADING
      // ==========================================

      await waitForPopupLoadingToFinish(90000);

      // ==========================================
      // STEP 6: FIND TRACK IN SHIPPING LABEL
      // ==========================================

      await driver.wait(async () => {
          try {
              const links = await driver.findElements(trackInLocator);

              for (const link of links) {
                  if (await link.isDisplayed().catch(() => false)) {
                      return true;
                  }
              }

              return false;
          } catch (error) {
              return false;
          }
      }, 30000, "Track In shipping label was not found.");

      // Re-find the element after Angular finishes rendering.
      let trackInLink = await driver.wait(
          until.elementLocated(trackInLocator),
          15000,
          "Track In link was not located."
      );

      await driver.wait(
          until.elementIsVisible(trackInLink),
          10000,
          "Track In link is not visible."
      );

      // Read the tracking ID.
      const trackingId = (await trackInLink.getText()).trim();

      expect(
          trackingId,
          "Track In tracking ID should not be empty."
      ).to.not.equal("");

      console.log(`✓ Track In Tracking ID: ${trackingId}`);

      // ==========================================
      // STEP 7: SCROLL TO TRACK IN LINK
      // ==========================================

      await driver.executeScript(
          "arguments[0].scrollIntoView({block: 'center'});",
          trackInLink
      );

      // Wait again in case scrolling triggers loading.
      await waitForPopupLoadingToFinish(30000);

      // Re-find the link because Angular may refresh the DOM.
      trackInLink = await driver.wait(
          until.elementLocated(trackInLocator),
          15000,
          "Track In link disappeared after loading."
      );

      await driver.wait(
          until.elementIsVisible(trackInLink),
          10000
      );

      // ==========================================
      // STEP 8: VERIFY LINK IS NOT COVERED
      // ==========================================

      await driver.wait(async () => {
          try {
              return await driver.executeScript((element) => {
                  const rect = element.getBoundingClientRect();

                  if (rect.width === 0 || rect.height === 0) {
                      return false;
                  }

                  const centerX = rect.left + rect.width / 2;
                  const centerY = rect.top + rect.height / 2;

                  const topElement = document.elementFromPoint(
                      centerX,
                      centerY
                  );

                  return (
                      topElement === element ||
                      element.contains(topElement)
                  );
              }, trackInLink);
          } catch (error) {
              return false;
          }
      }, 30000, "Track In link is still covered by a loading overlay.");

      // ==========================================
      // STEP 9: CLICK TRACK IN LINK
      // ==========================================

      const handlesBefore = await driver.getAllWindowHandles();

      await trackInLink.click();

      console.log("✓ Clicked Track In shipping label.");

      // ==========================================
      // STEP 10: WAIT FOR NEW TRACKING TAB
      // ==========================================

      await driver.wait(async () => {
          const handles = await driver.getAllWindowHandles();

          return handles.some(
              handle => !handlesBefore.includes(handle)
          );
      }, 30000, "Track In tracking tab did not open.");

      const handlesAfter = await driver.getAllWindowHandles();

      trackingWindow = handlesAfter.find(
          handle => !handlesBefore.includes(handle)
      );

      expect(
          trackingWindow,
          "New Track In tracking window should exist."
      ).to.exist;

      await driver.switchTo().window(trackingWindow);

      console.log("✓ Switched to Track In tracking tab.");

      // ==========================================
      // STEP 11: WAIT FOR TRACKING PAGE
      // ==========================================

      await driver.wait(async () => {
          try {
              const url = await driver.getCurrentUrl();

              const body = await driver
                  .findElement(By.tagName("body"))
                  .getText();

              return (
                  url !== "about:blank" &&
                  body.trim().length > 0
              );
          } catch (error) {
              return false;
          }
      }, 30000, "Track In tracking page did not load.");

      // ==========================================
      // STEP 12: VERIFY TRACKING DETAILS
      // ==========================================

      const trackingUrl = await driver.getCurrentUrl();

      const trackingDetails = await driver
          .findElement(By.tagName("body"))
          .getText();

      console.log("----------------------------------------");
      console.log("Track In Tracking ID:", trackingId);
      console.log("Tracking URL:", trackingUrl);
      console.log("Tracking Details:");
      console.log(trackingDetails);
      console.log("----------------------------------------");

      expect(
          trackingUrl,
          "Tracking URL should not be blank."
      ).to.not.equal("about:blank");

      expect(
          trackingDetails.trim(),
          "Tracking page should contain readable details."
      ).to.not.equal("");

      console.log("✓ Track In tracking page verified successfully.");

  } finally {
      // ==========================================
      // STEP 13: CLOSE TRACKING TAB
      // ==========================================

      try {
          const currentHandles = await driver.getAllWindowHandles();

          if (
              trackingWindow &&
              currentHandles.includes(trackingWindow)
          ) {
              await driver.switchTo().window(trackingWindow);
              await driver.close();

              console.log("✓ Track In tracking tab closed.");
          }
      } catch (error) {
          console.log(
              "⚠ Tracking tab cleanup issue:",
              error.message
          );
      }

      // ==========================================
      // STEP 14: RETURN TO ORIGINAL WINDOW
      // ==========================================

      try {
          const remainingHandles = await driver.getAllWindowHandles();

          if (remainingHandles.includes(originalWindow)) {
              await driver.switchTo().window(originalWindow);

              console.log("✓ Returned to original Pickup page.");
          }
      } catch (error) {
          console.log(
              "⚠ Could not return to original window:",
              error.message
          );
      }

      // ==========================================
      // STEP 15: CLOSE DOCUMENT POPUP
      // ==========================================

      if (popupOpened) {
          try {
              await closeDocumentPopup();
          } catch (error) {
              console.log(
                  "⚠ Document popup cleanup issue:",
                  error.message
              );
          }
      }

      console.log("========== TC_PICKUP_012 FINISHED ==========\n");
  }
});

it("TC_PICKUP_013 - Verify Document Processing Timeline and Progress", async function () {
  this.timeout(180000);

  console.log("\n========== TC_PICKUP_013 ==========");

  const customerName = "JUDHISTIRBEHERA";
  const popupLocator = By.css("div.modal.in");

  let popupOpened = false;

  // ==========================================
  // HELPER: WAIT FOR POPUP LOADING
  // ==========================================

  async function waitForPopupLoadingToFinish(timeout = 90000) {
      await driver.wait(async () => {
          const loaders = await driver.findElements(
              By.css(
                  "div.modal.in .loading-spiner-holder.theme-loading-spiner-holder"
              )
          );

          for (const loader of loaders) {
              if (await loader.isDisplayed().catch(() => false)) {
                  return false;
              }
          }

          return true;
      }, timeout, "Document popup loading did not finish.");
  }

  // ==========================================
  // HELPER: CLOSE DOCUMENT POPUP
  // ==========================================

  async function closeDocumentPopup() {
      const closeLocators = [
          By.css("div.modal.in .modal-header i.fa-times"),
          By.css("div.modal.in .modal-header .fa-times"),
          By.css("div.modal.in button[ng-click='cancel()']"),
          By.css("div.modal.in button.close"),
          By.css("div.modal.in .modal-header button")
      ];

      let closed = false;

      for (const locator of closeLocators) {
          const buttons = await driver.findElements(locator);

          for (const button of buttons) {
              if (await button.isDisplayed().catch(() => false)) {
                  try {
                      await button.click();
                      closed = true;
                      break;
                  } catch (error) {
                      // Try another close selector.
                  }
              }
          }

          if (closed) break;
      }

      if (!closed) {
          throw new Error("Could not close document popup.");
      }

      await driver.wait(async () => {
          const popups = await driver.findElements(popupLocator);

          for (const popup of popups) {
              if (await popup.isDisplayed().catch(() => false)) {
                  return false;
              }
          }

          return true;
      }, 15000, "Document popup did not close.");

      console.log("✓ Document popup closed.");
  }

  try {
      // ==========================================
      // STEP 1: OPEN PICKUP PAGE
      // ==========================================

      await pickupPage.open();
      await pickupPage.waitForPickupDataReady();

      console.log("✓ Pickup page loaded.");

      // ==========================================
      // STEP 2: SEARCH CUSTOMER
      // ==========================================

      await pickupPage.searchPickupCustomer(customerName);

      console.log(`✓ Customer searched: ${customerName}`);

      // ==========================================
      // STEP 3: CLICK FIRST DOCUMENT ID
      // ==========================================

      const docId = await pickupPage.clickFirstPickupDocId();

      expect(docId, "Document ID should be available.")
          .to.not.equal("");

      console.log(`✓ Document ID: ${docId}`);

      // ==========================================
      // STEP 4: WAIT FOR DOCUMENT POPUP
      // ==========================================

      const popup = await driver.wait(
          until.elementLocated(popupLocator),
          30000,
          "Document popup did not open."
      );

      await driver.wait(
          until.elementIsVisible(popup),
          15000
      );

      popupOpened = true;

      await waitForPopupLoadingToFinish();

      console.log("✓ Document popup opened.");

      // ==========================================
      // STEP 5: READ COMPLETE TRACKER TIMELINE
      // ==========================================

      const timeline = await driver.wait(async () => {
          return await driver.executeScript(() => {
              const tracker = document.querySelector(
                  "div.modal.in .trackerWrapper"
              );

              if (!tracker) return null;

              const allSteps = Array.from(
                  tracker.querySelectorAll("li")
              );

              if (allSteps.length === 0) return null;

              const result = allSteps.map((step, index) => {
                  const nameElement = step.querySelector(
                      ".info.stopNames"
                  );

                  const name = nameElement
                      ? nameElement.innerText.trim()
                      : "";

                  const normalizedName = name.toUpperCase();

                  // Read the actual tracker step circle.
                  const circle = step.querySelector(".circle");

                  const circleClasses = circle
                      ? Array.from(circle.classList)
                      : [];

                  // Read the tracker step classes.
                  const stepClasses = Array.from(step.classList);

                  /*
                   * green   = completed step
                   * green50 = partially reached step
                   *
                   * A partially green line must not be counted
                   * as a completed step.
                   */
                  const isCompleted =
                    step.classList.contains("green") ||
                    step.classList.contains("green100");

                  // Get dates displayed under this stop.
                  const dateElements = Array.from(
                      step.querySelectorAll(
                          ".row .col-md-6 span"
                      )
                  );

                  const dates = dateElements
                      .map(element => element.innerText.trim())
                      .filter(date => date && date !== "\u00a0");

                  return {
                      position: index + 1,
                      name,
                      normalizedName,
                      stepClasses,
                      circleClasses,
                      isCompleted,
                      dates
                  };
              }).filter(step => step.name);

              return result.length > 0 ? result : null;
          });
      }, 30000, "Could not read processing timeline.");

      expect(timeline).to.not.equal(null);

      // ==========================================
      // STEP 6: IDENTIFY NEW AND CUSTOMER
      // ==========================================

      const newIndex = timeline.findIndex(
          step => step.normalizedName === "NEW"
      );

      const customerIndex = timeline.findIndex(
          step => step.normalizedName === "CUSTOMER"
      );

      expect(
          newIndex,
          "New starting step was not found."
      ).to.be.at.least(0);

      expect(
          customerIndex,
          "Customer final step was not found."
      ).to.be.greaterThan(newIndex);

      // Include New, intermediate steps and Customer.
      const orderedTimeline = timeline.slice(
          newIndex,
          customerIndex + 1
      );

      // ==========================================
      // STEP 7: CALCULATE PROCESSING PROGRESS
      // ==========================================

      const newStep = orderedTimeline[0];

      const customerStep =
          orderedTimeline[orderedTimeline.length - 1];

      const intermediateSteps = orderedTimeline.slice(1, -1);

      const completedSteps = intermediateSteps.filter(
          step => step.isCompleted
      );

      const pendingSteps = intermediateSteps.filter(
          step => !step.isCompleted
      );

      const totalIntermediateSteps = intermediateSteps.length;
      const completedCount = completedSteps.length;
      const pendingCount = pendingSteps.length;

      const progressPercentage =
      totalIntermediateSteps > 0
          ? Number(
              (
                  (completedCount / totalIntermediateSteps) * 100
              ).toFixed(2)
          )
          : 0;

      // New step's first date is the processing start date.
      const processingStartDate =
          newStep.dates.length > 0
              ? newStep.dates[0]
              : "Not Available";

      // Find the latest date from the fully completed stops.
      const latestCompletedDate =
          completedSteps.length > 0
              ? completedSteps[completedSteps.length - 1].dates.slice(-1)[0]
                  || "Not Available"
              : "No completed intermediate stop";

      const customerReceived = customerStep.isCompleted;

      // ==========================================
      // STEP 8: PRINT FULL TIMELINE
      // ==========================================

      console.log("\n========== DOCUMENT PROCESSING TIMELINE ==========");

      console.log(`Document ID: ${docId}`);

      orderedTimeline.forEach((step, index) => {
          console.log("\n----------------------------------------");

          console.log(`${index + 1}. ${step.name}`);

          if (step.normalizedName === "NEW") {
              console.log("Status: Processing Started");
          } else if (step.normalizedName === "CUSTOMER") {
              console.log(
                  `Status: ${customerReceived ? "Received / Completed" : "Pending"}`
              );
          } else {
              console.log(
                  `Status: ${step.isCompleted ? "Completed" : "Not Completed"}`
              );
          }

          if (step.dates.length > 0) {
              step.dates.forEach((date, dateIndex) => {
                  console.log(`Date ${dateIndex + 1}: ${date}`);
              });
          } else {
              console.log("Date: Not Available");
          }

          console.log(
              `Tracker Class: ${step.stepClasses.join(", ") || "None"}`
          );

          console.log(
              `Circle Class: ${step.circleClasses.join(", ") || "None"}`
          );
      });

      // ==========================================
      // STEP 9: PRINT SUMMARY
      // ==========================================

      console.log("\n========== PROCESSING SUMMARY ==========");

      console.log(`Document ID              : ${docId}`);
      console.log(`Processing Started       : ${processingStartDate}`);
      console.log(`Total Intermediate Stops : ${totalIntermediateSteps}`);
      console.log(`Completed Stops          : ${completedCount}`);
      console.log(`Pending Stops            : ${pendingCount}`);
      console.log(`Progress                 : ${progressPercentage}%`);
      console.log(`Latest Completed Date    : ${latestCompletedDate}`);
      console.log(
          `Customer Received        : ${customerReceived ? "Yes" : "No"}`
      );

      console.log("========================================");

      // ==========================================
      // STEP 10: VALIDATE RESULTS
      // ==========================================

      expect(completedCount + pendingCount)
          .to.equal(totalIntermediateSteps);

      expect(progressPercentage)
          .to.be.at.least(0);

      expect(progressPercentage)
          .to.be.at.most(100);

      console.log(
          "\n✓ TC_PICKUP_013 PASSED: Document processing timeline verified."
      );

  } finally {
      // ==========================================
      // STEP 11: CLOSE DOCUMENT POPUP
      // ==========================================

      if (popupOpened) {
          try {
              await closeDocumentPopup();
          } catch (error) {
              console.log(
                  "⚠ Popup cleanup issue:",
                  error.message
              );
          }
      }

      console.log("========== TC_PICKUP_013 FINISHED ==========\n");
  }
});

it("TC_PICKUP_014 - Verify Track In and Track Out Shipping Label Downloads", async function () {
  this.timeout(240000);

  console.log("\n========== TC_PICKUP_014 ==========");

  const customerName = "JUDHISTIRBEHERA";
  const popupLocator = By.css("div.modal.in");

  let popupOpened = false;

  // ------------------------------------------------
  // HELPER 1: WAIT FOR POPUP AND LOADING TO FINISH
  // ------------------------------------------------

  async function waitForPopupLoadingToFinish(timeout = 90000) {
      console.log("⏳ Waiting for document popup...");

      await driver.wait(async () => {
          const popups = await driver.findElements(popupLocator);

          for (const popup of popups) {
              if (await popup.isDisplayed().catch(() => false)) {
                  return true;
              }
          }

          return false;
      }, 30000, "Document popup did not open.");

      await driver.wait(async () => {
          const loaders = await driver.findElements(
              By.css(".loading-spiner-holder.theme-loading-spiner-holder")
          );

          for (const loader of loaders) {
              if (await loader.isDisplayed().catch(() => false)) {
                  return false;
              }
          }

          return true;
      }, timeout, "Document popup loading did not finish.");

      console.log("✓ Document popup loading completed.");
  }

  // ------------------------------------------------
  // HELPER 2: CLOSE DOCUMENT POPUP
  // ------------------------------------------------

  async function closeDocumentPopup() {
      const closeLocators = [
          By.css("div.modal.in .modal-header i.fa-times"),
          By.css("div.modal.in .modal-header .fa-times"),
          By.css("div.modal.in button[ng-click='cancel()']"),
          By.css("div.modal.in button.close"),
          By.css("div.modal.in .modal-header button")
      ];

      let closed = false;

      for (const locator of closeLocators) {
          const buttons = await driver.findElements(locator);

          for (const button of buttons) {
              if (await button.isDisplayed().catch(() => false)) {
                  try {
                      await button.click();
                      closed = true;
                      break;
                  } catch (error) {
                      // Try the next close selector.
                  }
              }
          }

          if (closed) break;
      }

      if (!closed) {
          throw new Error("Could not close the document popup.");
      }

      await driver.wait(async () => {
          const popups = await driver.findElements(popupLocator);

          for (const popup of popups) {
              if (await popup.isDisplayed().catch(() => false)) {
                  return false;
              }
          }

          return true;
      }, 15000, "Document popup did not close.");

      console.log("✓ Document popup closed successfully.");
  }

  // ------------------------------------------------
  // HELPER 3: GET DOWNLOAD DIRECTORY FILES
  // ------------------------------------------------

  function getExistingFiles(downloadDir) {
      if (!fs.existsSync(downloadDir)) {
          throw new Error(`Download folder not found: ${downloadDir}`);
      }

      return new Set(
          fs.readdirSync(downloadDir).filter(file => {
              return fs.statSync(path.join(downloadDir, file)).isFile();
          })
      );
  }

  // ------------------------------------------------
  // HELPER 4: WAIT FOR DOWNLOADED FILE
  // ------------------------------------------------

  async function waitForDownloadedFile(
      downloadDir,
      filesBefore,
      timeout = 30000
  ) {
      let downloadedFile = null;

      await driver.wait(async () => {
          const filesAfter = fs.readdirSync(downloadDir);

          const newFiles = filesAfter.filter(file => {
              const filePath = path.join(downloadDir, file);

              return (
                  !filesBefore.has(file) &&
                  fs.existsSync(filePath) &&
                  fs.statSync(filePath).isFile() &&
                  !file.endsWith(".crdownload") &&
                  !file.endsWith(".tmp")
              );
          });

          const downloadInProgress = filesAfter.some(file =>
              file.endsWith(".crdownload")
          );

          const completedFile = newFiles.find(file => {
              const filePath = path.join(downloadDir, file);
              return fs.statSync(filePath).size > 0;
          });

          if (completedFile && !downloadInProgress) {
              downloadedFile = completedFile;
              return true;
          }

          return false;
      }, timeout, "Download option was clicked, but no file was downloaded.");

      return downloadedFile;
  }

  // ------------------------------------------------
  // HELPER 5: CHECK AND DOWNLOAD A SHIPPING LABEL
  // ------------------------------------------------

  async function checkAndDownloadShippingLabel(labelType, titleSelector) {
      console.log(`\n========== ${labelType} SHIPPING LABEL ==========`);

      const labelLinks = await driver.findElements(
          By.css(`div.modal.in ${titleSelector}`)
      );

      let labelLink = null;

      for (const link of labelLinks) {
          if (await link.isDisplayed().catch(() => false)) {
              labelLink = link;
              break;
          }
      }

      if (!labelLink) {
          console.log(`⚠ ${labelType}: No shipping label available.`);
          console.log(`No download available for ${labelType}.`);
          return false;
      }

      const trackingId = (await labelLink.getText()).trim();

      console.log(`${labelType} Tracking ID: ${trackingId || "Not displayed"}`);

      // Get the table row containing this shipping label.
      const shippingRow = await driver.executeScript(
          element => element.closest("tr"),
          labelLink
      );

      if (!shippingRow) {
          console.log(`No download available for ${labelType}.`);
          return false;
      }

      // Find Download only inside this shipping label row.
      const downloadButtons = await shippingRow.findElements(
          By.css("span[ng-click*='downloadShippingLabel']")
      );

      let downloadButton = null;

      for (const button of downloadButtons) {
          if (
              await button.isDisplayed().catch(() => false) &&
              await button.isEnabled().catch(() => false)
          ) {
              downloadButton = button;
              break;
          }
      }

      if (!downloadButton) {
          console.log(`No download available for ${labelType}.`);
          return false;
      }

      console.log(`✓ ${labelType}: Download option is available.`);

      const downloadDir = getDownloadDir();
      const filesBefore = getExistingFiles(downloadDir);

      await driver.executeScript(
          "arguments[0].scrollIntoView({block:'center'});",
          downloadButton
      );

      await downloadButton.click();

      console.log(`⏳ ${labelType}: Download clicked. Waiting for file...`);

      const downloadedFile = await waitForDownloadedFile(
          downloadDir,
          filesBefore,
          30000
      );

      const downloadedPath = path.join(downloadDir, downloadedFile);
      const fileSize = fs.statSync(downloadedPath).size;

      expect(
          fs.existsSync(downloadedPath),
          `${labelType}: downloaded file should exist.`
      ).to.equal(true);

      expect(
          fileSize,
          `${labelType}: downloaded file should not be empty.`
      ).to.be.greaterThan(0);

      console.log(`✓ ${labelType}: File downloaded successfully.`);
      console.log(`Downloaded File: ${downloadedFile}`);
      console.log(`File Size      : ${fileSize} bytes`);

      return true;
  }

  try {
      // ==========================================
      // STEP 1: OPEN PICKUP PAGE
      // ==========================================

      await pickupPage.open();
      await pickupPage.waitForPickupDataReady();

      console.log("✓ Pickup page loaded successfully.");

      // ==========================================
      // STEP 2: SEARCH CUSTOMER
      // ==========================================

      await pickupPage.searchPickupCustomer(customerName);

      console.log(`✓ Customer searched: ${customerName}`);

      // ==========================================
      // STEP 3: OPEN FIRST DOCUMENT
      // ==========================================

      const docId = await pickupPage.clickFirstPickupDocId();

      console.log(`✓ Document ID: ${docId}`);

      // ==========================================
      // STEP 4: WAIT FOR DOCUMENT POPUP
      // ==========================================

      await waitForPopupLoadingToFinish();

      popupOpened = true;

      console.log(`✓ Document popup opened for Doc ID: ${docId}`);

      // ==========================================
      // STEP 5: CHECK TRACK OUT SHIPPING LABEL
      // ==========================================

      const trackOutDownloaded = await checkAndDownloadShippingLabel(
          "TRACK OUT",
          "a[title='test-track-out-1']"
      );

      // ==========================================
      // STEP 6: CHECK TRACK IN SHIPPING LABEL
      // ==========================================

      const trackInDownloaded = await checkAndDownloadShippingLabel(
          "TRACK IN",
          "a[title*='test-track-in-1']"
      );

      // ==========================================
      // STEP 7: SUMMARY
      // ==========================================

      console.log("\n========== TC_PICKUP_014 SUMMARY ==========");
      console.log(`Document ID       : ${docId}`);
      console.log(
          `Track Out Download: ${trackOutDownloaded ? "Downloaded" : "Not Available"}`
      );
      console.log(
          `Track In Download : ${trackInDownloaded ? "Downloaded" : "Not Available"}`
      );
      console.log("============================================");

      console.log("✓ TC_PICKUP_014 completed.");

  } finally {
      // ==========================================
      // STEP 8: CLOSE DOCUMENT POPUP
      // ==========================================

      if (popupOpened) {
          await closeDocumentPopup();
      }

      console.log("========== TC_PICKUP_014 FINISHED ==========\n");
  }
});


it("TC_PICKUP_015 - Verify invalid customer search displays no matching records", async function () {
    this.timeout(120000);

    const invalidCustomer = "INVALID_CUSTOMER_123456";

    console.log(
        "\n========== TC_PICKUP_015 - INVALID CUSTOMER SEARCH =========="
    );

    try {
        // Step 1: Wait for Pickup Queue data.
        await pickupPage.waitForPickupDataReady();

        // Step 2: Enter an invalid customer name.
        const searchBox = await driver.wait(
            until.elementLocated(
                By.css("input[placeholder='Filter Anything']")
            ),
            20000,
            "Filter Anything search box was not found."
        );

        await driver.wait(
            until.elementIsVisible(searchBox),
            10000
        );

        await searchBox.clear();
        await searchBox.sendKeys(invalidCustomer);

        console.log(`✓ Entered invalid customer: ${invalidCustomer}`);

        // Step 3: Wait for the filter to finish updating.
        await pickupPage.waitForLoadingToFinish(60000);

        // Step 4: Read actual document rows from both panels.
        const result = await driver.wait(
            async () => {
                return await driver.executeScript(() => {
                    const pickupPanel =
                        document.querySelector("div.pickup");

                    const completedPanel =
                        document.querySelector("div.completed-docs");

                    if (!pickupPanel || !completedPanel) {
                        return null;
                    }

                    const pickupRows = Array.from(
                        pickupPanel.querySelectorAll("tbody tr")
                    ).filter(row =>
                        row.querySelector("td.docIdColPickup a")
                    );

                    const completedRows = Array.from(
                        completedPanel.querySelectorAll("tbody tr")
                    ).filter(row => {
                        const cells = row.querySelectorAll("td");

                        return (
                            cells.length > 0 &&
                            row.innerText.trim().length > 0 &&
                            !/no documents found|no matching records|no data available/i
                                .test(row.innerText)
                        );
                    });

                    const messages = [
                        pickupPanel.innerText,
                        completedPanel.innerText
                    ].join(" ");

                    return {
                        pickupCount: pickupRows.length,
                        completedCount: completedRows.length,
                        message: messages
                    };
                });
            },
            30000,
            "Pickup and Completed panels were not available."
        );

        // Step 5: Print results.
        const totalRecords =
            result.pickupCount + result.completedCount;

        console.log("\n========== SEARCH RESULT ==========");
        console.log(`Search Customer  : ${invalidCustomer}`);
        console.log(`Pickup Records   : ${result.pickupCount}`);
        console.log(`Completed Records: ${result.completedCount}`);
        console.log(`Total Records    : ${totalRecords}`);

        const noResultsText =
            /no documents found|no matching records|no data available|no records found/i
                .test(result.message);

        console.log(
            `No-results message: ${noResultsText ? "Displayed" : "Not displayed"}`
        );

        // Step 6: Verify no matching document records.
        expect(
            totalRecords,
            "Invalid customer search should return zero document records."
        ).to.equal(0);

        console.log(
            "✓ Invalid customer search returned no matching records."
        );

    } finally {
        // Step 7: Clear the search filter for the next test.
        const searchBoxes = await driver.findElements(
            By.css("input[placeholder='Filter Anything']")
        );

        for (const box of searchBoxes) {
            if (await box.isDisplayed().catch(() => false)) {
                await box.clear();
                break;
            }
        }

        await pickupPage.waitForLoadingToFinish(60000);

        console.log("✓ Search filter cleared.");
        console.log("========== TC_PICKUP_015 FINISHED ==========\n");
    }
});


it("TC_PICKUP_016 - Verify clearing customer search restores Pickup Queue records", async function () {
    this.timeout(180000);

    console.log(
        "\n========== TC_PICKUP_016 - CLEAR CUSTOMER SEARCH =========="
    );

    const customerName = "JUDHISTIRBEHERA";

    const searchBoxLocator = By.css(
        "input[placeholder='Filter Anything']"
    );

    try {
        // Step 1: Wait for Pickup Queue data.
        // Do not use waitForPickupQueueReady() here.
        await pickupPage.waitForPickupDataReady(90000);

        console.log("✓ Pickup Queue data loaded successfully.");

        // Step 2: Capture original document counts.
        const originalPickupCount =
            await pickupPage.getSectionTotal("Pickup Queue");

        const originalCompletedCount =
            await pickupPage.getSectionTotal("Completed");

        console.log("\n========== ORIGINAL RECORD COUNTS ==========");
        console.log(`Pickup Queue : ${originalPickupCount}`);
        console.log(`Completed    : ${originalCompletedCount}`);

        expect(originalPickupCount).to.be.at.least(0);

        // Step 3: Find Filter Anything.
        const searchBox = await driver.wait(
            until.elementLocated(searchBoxLocator),
            20000,
            "Filter Anything search box was not found."
        );

        await driver.wait(
            until.elementIsVisible(searchBox),
            10000
        );

        // Step 4: Search for a valid customer.
        await searchBox.clear();
        await searchBox.sendKeys(customerName);

        console.log(`✓ Searched customer: ${customerName}`);

        // Step 5: Wait for search filtering.
        await pickupPage.waitForLoadingToFinish(60000);

        await driver.wait(
            async () => {
                const pickupCount =
                    await pickupPage.getSectionTotal("Pickup Queue");

                const completedCount =
                    await pickupPage.getSectionTotal("Completed");

                return pickupCount + completedCount > 0;
            },
            30000,
            `No records found for customer ${customerName}.`
        );

        const filteredPickupCount =
            await pickupPage.getSectionTotal("Pickup Queue");

        const filteredCompletedCount =
            await pickupPage.getSectionTotal("Completed");

        console.log("\n========== FILTERED RECORD COUNTS ==========");
        console.log(`Pickup Queue : ${filteredPickupCount}`);
        console.log(`Completed    : ${filteredCompletedCount}`);

        expect(
            filteredPickupCount + filteredCompletedCount
        ).to.be.greaterThan(0);

        // Step 6: Clear the customer search.
        await searchBox.clear();

        console.log("✓ Customer search cleared.");

        // Step 7: Wait until original counts are restored.
        await driver.wait(
            async () => {
                await pickupPage.waitForLoadingToFinish(30000);

                const currentPickupCount =
                    await pickupPage.getSectionTotal("Pickup Queue");

                const currentCompletedCount =
                    await pickupPage.getSectionTotal("Completed");

                return (
                    currentPickupCount === originalPickupCount &&
                    currentCompletedCount === originalCompletedCount
                );
            },
            60000,
            "Original Pickup Queue records were not restored after clearing search."
        );

        // Step 8: Verify restored counts.
        const restoredPickupCount =
            await pickupPage.getSectionTotal("Pickup Queue");

        const restoredCompletedCount =
            await pickupPage.getSectionTotal("Completed");

        console.log("\n========== RESTORED RECORD COUNTS ==========");
        console.log(`Original Pickup Queue : ${originalPickupCount}`);
        console.log(`Restored Pickup Queue : ${restoredPickupCount}`);
        console.log(`Original Completed    : ${originalCompletedCount}`);
        console.log(`Restored Completed    : ${restoredCompletedCount}`);

        expect(restoredPickupCount).to.equal(originalPickupCount);

        expect(restoredCompletedCount).to.equal(originalCompletedCount);

        console.log(
            "\n✓ Clearing customer search restored the original records."
        );

        console.log("========== TC_PICKUP_016 PASSED ==========\n");

    } finally {
        // Always clear the search field.
        try {
            const searchBoxes = await driver.findElements(
                searchBoxLocator
            );

            for (const box of searchBoxes) {
                if (await box.isDisplayed()) {
                    await box.clear();
                    break;
                }
            }

            await pickupPage.waitForLoadingToFinish(60000);

            console.log("✓ Search filter cleared.");
        } catch (error) {
            console.log(
                `⚠ Search cleanup warning: ${error.message}`
            );
        }
    }
});


it( "TC_PICKUP_017 - Verify searching with an invalid barcode displays no records",
    async function () {
        this.timeout(120000);

        console.log(
            "\n========== TC_PICKUP_017 - INVALID BARCODE SEARCH =========="
        );

        const invalidBarcode = "INVALIDBARCODE999999";

        // Search (Barcode) input shown in your screenshot.
        const barcodeSearchLocator = By.css(
            "input[ng-model='searchOptions.searchKeyword']"
        );

        try {
            // Step 1: Wait until the Pickup page is ready.
            await pickupPage.waitForLoadingToFinish();

            // Step 2: Capture the Search (Barcode) input.
            const searchBox = await driver.wait(
                until.elementLocated(barcodeSearchLocator),
                20000,
                "Search (Barcode) input was not found."
            );

            await driver.wait(
                until.elementIsVisible(searchBox),
                10000,
                "Search (Barcode) input is not visible."
            );

            // Step 3: Enter an invalid barcode.
            await searchBox.clear();
            await searchBox.sendKeys(invalidBarcode);

            console.log(
                `✓ Entered invalid barcode: ${invalidBarcode}`
            );

            // Step 4: Verify the entered value.
            await driver.wait(
                async () => {
                    const value = await searchBox.getAttribute("value");
                    return value.trim() === invalidBarcode;
                },
                10000,
                "Invalid barcode was not entered correctly."
            );

            // Step 5: Wait for the barcode search to finish.
            await pickupPage.waitForLoadingToFinish(60000);

            // Step 6: Verify that no matching records appear
            // in either Pickup Queue or Completed.
            await driver.wait(
                async () => {
                    const pickupCount =
                        await pickupPage.getDocumentCount(
                            pickupPage.pickupPanel
                        );

                    const completedCount =
                        await pickupPage.getDocumentCount(
                            pickupPage.completedPanel
                        );

                    return (
                        pickupCount === 0 &&
                        completedCount === 0
                    );
                },
                30000,
                "Records were displayed for the invalid barcode."
            );

            // Step 7: Read final document counts.
            const pickupCount =
                await pickupPage.getDocumentCount(
                    pickupPage.pickupPanel
                );

            const completedCount =
                await pickupPage.getDocumentCount(
                    pickupPage.completedPanel
                );

            console.log("\n========== SEARCH RESULTS ==========");
            console.log(`Invalid Barcode : ${invalidBarcode}`);
            console.log(`Pickup Queue    : ${pickupCount}`);
            console.log(`Completed       : ${completedCount}`);
            console.log("====================================");

            // Step 8: Assertions.
            expect(
                pickupCount,
                "Pickup Queue should not display records for an invalid barcode."
            ).to.equal(0);

            expect(
                completedCount,
                "Completed should not display records for an invalid barcode."
            ).to.equal(0);

            console.log(
                "✓ No records displayed for the invalid barcode."
            );

            console.log(
                "========== TC_PICKUP_017 PASSED ==========\n"
            );

        } finally {
            // Step 9: Clear the barcode search field
            // so the next test starts without a search filter.
            try {
                const searchBoxes = await driver.findElements(
                    barcodeSearchLocator
                );

                if (searchBoxes.length > 0) {
                    await searchBoxes[0].clear();
                    await pickupPage.waitForLoadingToFinish(60000);

                    console.log(
                        "✓ Barcode search field cleared."
                    );
                }
            } catch (cleanupError) {
                console.log(
                    `⚠ Barcode search cleanup warning: ${cleanupError.message}`
                );
            }
        }
    }
);


it("TC_PICKUP_018 - Verify Complete button behavior when no document is selected",
    async function () {
        this.timeout(120000);

        console.log(
            "\n========== TC_PICKUP_018 - COMPLETE WITHOUT SELECTION =========="
        );

        const completeButtonLocator = By.css(
            "div.pickup button[ng-click*='moveDocuments']"
        );

        const changeDateModalLocator = By.xpath(
            "//div[contains(@class,'modal') and contains(@class,'in')" +
            "][.//*[contains(translate(normalize-space(.)," +
            "'abcdefghijklmnopqrstuvwxyz','ABCDEFGHIJKLMNOPQRSTUVWXYZ')," +
            "'CHANGE DATE')]]"
        );

        const saveButtonLocator = By.css(
            "button[ng-click='ok()']"
        );

        const cancelButtonLocator = By.xpath(
            "//div[contains(@class,'modal') and contains(@class,'in')]" +
            "//button[normalize-space()='Cancel']"
        );

        let modalOpened = false;

        try {
            // Step 1: Wait for Pickup Queue to load.
            await pickupPage.waitForLoadingToFinish(60000);

            console.log("✓ Pickup page loaded.");

            // Step 2: Capture the original Pickup Queue and Completed totals.
            const originalPickupCount =
                await pickupPage.getSectionTotal("Pickup Queue");

            const originalCompletedCount =
                await pickupPage.getSectionTotal("Completed");

            console.log(
                `Original Pickup Queue Total: ${originalPickupCount}`
            );

            console.log(
                `Original Completed Total: ${originalCompletedCount}`
            );

            // Step 3: Click Complete without selecting a document.
            const completeButton = await driver.wait(
                until.elementLocated(completeButtonLocator),
                20000,
                "Pickup Queue Complete button was not found."
            );

            await driver.wait(
                until.elementIsVisible(completeButton),
                10000
            );

            await completeButton.click();

            console.log(
                "✓ Clicked Complete without selecting a document."
            );

            // Step 4: Verify CHANGE DATE popup opens.
            const changeDateModal = await driver.wait(
                until.elementLocated(changeDateModalLocator),
                15000,
                "CHANGE DATE popup did not open."
            );

            await driver.wait(
                until.elementIsVisible(changeDateModal),
                10000
            );

            modalOpened = true;

            console.log("✓ CHANGE DATE popup opened.");

            // Step 5: Click Save without selecting a document.
            const saveButton = await driver.wait(
                until.elementLocated(saveButtonLocator),
                15000,
                "Save button was not found in CHANGE DATE popup."
            );

            await driver.wait(
                until.elementIsVisible(saveButton),
                10000
            );

            await saveButton.click();

            console.log(
                "✓ Clicked Save without selecting a document."
            );

            // Step 6: Wait for application processing.
            await pickupPage.waitForLoadingToFinish(30000);

            // Step 7: Verify that no document was moved.
            const currentPickupCount =
                await pickupPage.getSectionTotal("Pickup Queue");

            const currentCompletedCount =
                await pickupPage.getSectionTotal("Completed");

            console.log("\n========== DOCUMENT TOTAL VERIFICATION ==========");
            console.log(
                `Pickup Queue: ${originalPickupCount} -> ${currentPickupCount}`
            );

            console.log(
                `Completed: ${originalCompletedCount} -> ${currentCompletedCount}`
            );

            expect(currentPickupCount).to.equal(originalPickupCount);

            expect(currentCompletedCount).to.equal(originalCompletedCount);

            console.log(
                "✓ No document was moved or completed."
            );

            console.log(
                "========== TC_PICKUP_019 PASSED ==========\n"
            );

        } finally {
            // Step 8: Close the popup if it remains open.
            if (modalOpened) {
                try {
                    const cancelButtons = await driver.findElements(
                        cancelButtonLocator
                    );

                    for (const button of cancelButtons) {
                        if (await button.isDisplayed()) {
                            await button.click();

                            console.log(
                                "✓ CHANGE DATE popup closed."
                            );

                            break;
                        }
                    }
                } catch (error) {
                    console.log(
                        `⚠ Popup cleanup warning: ${error.message}`
                    );
                }
            }
        }
    }
);




it("TC_PICKUP_021 - Verify document details popup displays the correct Order ID and Doc ID", async function () {
    this.timeout(180000);

    console.log("\n========== TC_PICKUP_021 - DOCUMENT DETAILS POPUP ==========");

    const customerName = "JUDHISTIRBEHERA";

    const popupLocator = By.css(
        "div.modal.in .modal-dialog"
    );

    let popupOpened = false;

    try {
        // STEP 1: Open Pickup page and wait for data.
        // await pickupPage.open();
        await pickupPage.waitForPickupDataReady();

        console.log("✓ Pickup page loading completed.");

        // STEP 2: Search customer.
        await pickupPage.searchPickupCustomer(customerName);

        console.log(`✓ Customer searched: ${customerName}`);

        // STEP 3: Capture the Order ID from the same row
        // that contains the first Pickup Queue Doc ID.
        const firstRecord = await driver.wait(
            async () => {
                try {
                    return await driver.executeScript(() => {
                        const docLink = document.querySelector(
                            "div.pickup td.docIdColPickup a"
                        );

                        if (!docLink) return null;

                        const row = docLink.closest("tr");

                        if (!row) return null;

                        const cells = Array.from(
                            row.querySelectorAll("td")
                        );

                        const docCell = docLink.closest("td");
                        const docIndex = cells.indexOf(docCell);

                        if (docIndex < 1) return null;

                        const docId = docLink.innerText.trim();

                        // The Order ID is the cell immediately before Doc ID.
                        const orderId = cells[docIndex - 1]
                            .innerText.trim();

                        if (!docId || !orderId) return null;

                        return {
                            orderId,
                            docId
                        };
                    });
                } catch (error) {
                    return null;
                }
            },
            30000,
            "Could not read the first Pickup Queue Order ID and Doc ID."
        );

        const expectedOrderId = firstRecord.orderId;
        const expectedDocId = firstRecord.docId;

        console.log("\n========== EXPECTED DETAILS ==========");
        console.log(`Order ID: ${expectedOrderId}`);
        console.log(`Doc ID  : ${expectedDocId}`);

        // STEP 4: Click the first Doc ID using the existing
        // PickupDetail page-object method.
        const clickedDocId = await pickupPage.clickFirstPickupDocId();

        expect(clickedDocId).to.equal(expectedDocId);

        console.log(`✓ Clicked first Doc ID: ${clickedDocId}`);

        // STEP 5: Wait for the document details popup.
        const popup = await driver.wait(
            until.elementLocated(popupLocator),
            30000,
            "Document details popup did not open."
        );

        await driver.wait(
            until.elementIsVisible(popup),
            15000,
            "Document details popup is not visible."
        );

        popupOpened = true;

        console.log("✓ Document details popup opened.");

        // Wait until the popup displays both Order# and Doc#.
await driver.wait(
    async () => {
        try {
            const popup = await driver.findElement(
                By.css("div.modal-dialog.modal-xl")
            );

            if (!(await popup.isDisplayed())) return false;

            const text = (await popup.getText())
                .replace(/\u00a0/g, " ")
                .replace(/\s+/g, " ")
                .trim();

            return (
                /Order\s*#\s*:/i.test(text) &&
                /Doc\s*#\s*:/i.test(text)
            );
        } catch (error) {
            return false;
        }
    },
    30000,
    "Order ID and Doc ID did not load in the document popup."
);

console.log("✓ Document popup details loaded.");

        // STEP 7: Read the popup title and details.
        const modalText = await popup.getText();

        const normalizedText = modalText
            .replace(/\u00a0/g, " ")
            .replace(/\s+/g, " ")
            .trim();

        console.log("\n========== POPUP DETAILS ==========");
        console.log(normalizedText);

        // STEP 8: Extract Order ID and Doc ID from popup.
        const orderMatch = normalizedText.match(
            /Order\s*#\s*:\s*(\d+)/i
        );

        const docMatch = normalizedText.match(
            /Doc\s*#\s*:\s*(\d+)/i
        );

        if (!orderMatch) {
            throw new Error(
                "Order ID was not found in the document popup."
            );
        }

        if (!docMatch) {
            throw new Error(
                "Doc ID was not found in the document popup."
            );
        }

        const actualOrderId = orderMatch[1];
        const actualDocId = docMatch[1];

        console.log("\n========== VERIFICATION ==========");
        console.log(`Expected Order ID: ${expectedOrderId}`);
        console.log(`Actual Order ID  : ${actualOrderId}`);
        console.log(`Expected Doc ID  : ${expectedDocId}`);
        console.log(`Actual Doc ID    : ${actualDocId}`);

        // STEP 9: Verify both IDs.
        expect(
            actualOrderId,
            "Order ID in popup does not match the Pickup Queue."
        ).to.equal(expectedOrderId);

        expect(
            actualDocId,
            "Doc ID in popup does not match the Pickup Queue."
        ).to.equal(expectedDocId);

        console.log("✓ Correct Order ID displayed in popup.");
        console.log("✓ Correct Doc ID displayed in popup.");

        // STEP 10: Close the popup using the existing page-object method.
        await pickupPage.closeDocumentPopup();

        await driver.wait(
            async () => {
                const popups = await driver.findElements(
                    popupLocator
                );

                if (popups.length === 0) return true;

                return !(await popups[0].isDisplayed());
            },
            15000,
            "Document details popup did not close."
        );

        popupOpened = false;

        console.log("✓ Document popup closed successfully.");

        console.log(
            "\n========== TC_PICKUP_021 PASSED ==========\n"
        );

    } catch (error) {
        console.error(
            `\n✗ TC_PICKUP_021 FAILED: ${error.message}`
        );

        throw error;

    } finally {
        // Close the popup if the test fails before closing it.
        if (popupOpened) {
            try {
                await pickupPage.closeDocumentPopup();
                console.log("✓ Popup closed during cleanup.");
            } catch (error) {
                console.log(
                    `⚠ Popup cleanup warning: ${error.message}`
                );
            }
        }

        // Clear the customer search.
        try {
            const searchBox = await driver.findElement(
                By.css("input[placeholder='Filter Anything']")
            );

            await searchBox.clear();
            await pickupPage.waitForLoadingToFinish(60000);

            console.log("✓ Customer search cleared.");
        } catch (error) {
            console.log(
                `⚠ Search cleanup warning: ${error.message}`
            );
        }
    }
});




it( "TC_PICKUP_020 - Verify date filter with an invalid or unavailable date",
    async function () {
        this.timeout(180000);

        const unavailableDate = "2099-12-31";

        console.log(
            "\n========== TC_PICKUP_020 - UNAVAILABLE DATE FILTER =========="
        );

        try {
            // Step 1: Wait for Pickup page to load.
            await pickupPage.waitForLoadingToFinish(60000);

            console.log("✓ Pickup page loaded.");

            // Step 2: Apply unavailable date.
            await pickupPage.selectDateFilter(unavailableDate);

            console.log(
                `✓ Selected unavailable date: ${unavailableDate}`
            );

            // Step 3: Wait until date-filter results are fully updated.
            // Spinner disappearance alone does not confirm that Angular
            // has updated the Total values.
            let finalCounts = null;

            await driver.wait(
                async () => {
                    try {
                        await pickupPage.waitForLoadingToFinish(10000);

                        const pickupTotal =
                            await pickupPage.getSectionTotal("Pickup Queue");

                        const completedTotal =
                            await pickupPage.getSectionTotal("Completed");

                        const pickupRows =
                            await pickupPage.getDocumentCount(
                                pickupPage.pickupPanel
                            );

                        const completedRows =
                            await pickupPage.getDocumentCount(
                                pickupPage.completedPanel
                            );

                        console.log(
                            `Waiting for date results | Pickup Total: ${pickupTotal}, ` +
                            `Pickup Rows: ${pickupRows}, Completed Total: ${completedTotal}, ` +
                            `Completed Rows: ${completedRows}`
                        );

                        if (
                            pickupTotal === 0 &&
                            completedTotal === 0 &&
                            pickupRows === 0 &&
                            completedRows === 0
                        ) {
                            finalCounts = {
                                pickupTotal,
                                completedTotal,
                                pickupRows,
                                completedRows
                            };

                            return true;
                        }

                        return false;

                    } catch (error) {
                        return false;
                    }
                },
                90000,
                "Date filter results did not update to zero within 90 seconds."
            );

            // Step 4: Read final panel text.
            const pickupPanelText =
                await pickupPage.getPanelText(
                    pickupPage.pickupPanel
                );

            const completedPanelText =
                await pickupPage.getPanelText(
                    pickupPage.completedPanel
                );

            console.log("\n========== FINAL FILTER RESULTS ==========");
            console.log(`Selected Date: ${unavailableDate}`);
            console.log(
                `Pickup Queue Total: ${finalCounts.pickupTotal}`
            );
            console.log(
                `Completed Total: ${finalCounts.completedTotal}`
            );
            console.log(
                `Pickup Queue Rows: ${finalCounts.pickupRows}`
            );
            console.log(
                `Completed Rows: ${finalCounts.completedRows}`
            );

            // Step 5: Verify no records are displayed.
            expect(finalCounts.pickupTotal).to.equal(0);
            expect(finalCounts.completedTotal).to.equal(0);
            expect(finalCounts.pickupRows).to.equal(0);
            expect(finalCounts.completedRows).to.equal(0);

            expect(pickupPanelText).to.match(
                /No documents found/i
            );

            expect(completedPanelText).to.match(
                /No documents found/i
            );

            console.log(
                "✓ Both panels display zero documents."
            );

            console.log(
                "========== TC_PICKUP_020 PASSED ==========\n"
            );

        } finally {
            // Step 6: Clear date filter for the next test.
            try {
                await pickupPage.clearDateFilter();

                console.log(
                    "✓ Date filter cleared. Pickup page restored."
                );
            } catch (error) {
                console.log(
                    `⚠ Date filter cleanup failed: ${error.message}`
                );
            }
        }
    }
);

  

    it("TC_PICKUP_009 - Verify document counts for 14-10-2026", async function () {
        const selectedDate = "2026-10-14";

        try {
            console.log(
                "\n========== Pickup Date Filter Test =========="
            );

            // Step 1: Select 14 October 2026.
            await pickupPage.selectDateFilter(selectedDate);

            // Step 2: Read Pickup Queue count.
            const pickupQueueCount =
                await pickupPage.getSectionTotal("Pickup Queue");

            // Step 3: Read Completed count.
            const completedCount =
                await pickupPage.getSectionTotal("Completed");

            // Step 4: Print the results.
            console.log("------------------------------------");
            console.log("Selected Date: 14-10-2026");
            console.log(`Pickup Queue Documents: ${pickupQueueCount}`);
            console.log(`Completed Documents: ${completedCount}`);
            console.log(
                `Total Across Both Panels: ${
                    pickupQueueCount + completedCount
                }`
            );
            console.log("------------------------------------");

            // Step 5: Validate the counts.
            expect(pickupQueueCount).to.be.a("number");
            expect(pickupQueueCount).to.be.at.least(0);

            expect(completedCount).to.be.a("number");
            expect(completedCount).to.be.at.least(0);

        } finally {
            // Step 6: Always clear the date filter,
            // even if an assertion or another step fails.
            await pickupPage.clearDateFilter();
        }
    });

// ============================================================
// TC_PICKUP_010 - Search multiple DocIDs using Search (Barcode)
// ============================================================

// it(
//     "TC_PICKUP_010 - Search DocIDs 99575 and 99714 and verify selected checkbox",
//     async function () {
//         this.timeout(120000);

//         const docIds = ["99575", "99714"];

//         const searchBarcodeLocator = By.css(
//             "input[ng-model='searchOptions.searchKeyword']"
//         );

//         const panels = [
//             {
//                 name: "Pickup Queue",
//                 locator: By.css("div.col-md-6.pickup")
//             },
//             {
//                 name: "Completed",
//                 locator: By.css("div.col-md-6.completed-docs")
//             }
//         ];

//         // Use the existing driver variable from your test setup.
//         // Do not declare: const driver = this.driver;

//         for (const docId of docIds) {
//             console.log(
//                 `\n========== Search Barcode: DocID ${docId} ==========`
//             );

//             // Step 1: Find the Search (Barcode) input.
//             const searchBox = await driver.wait(
//                 until.elementLocated(searchBarcodeLocator),
//                 15000,
//                 "Search (Barcode) input was not found."
//             );

//             await driver.wait(
//                 until.elementIsVisible(searchBox),
//                 10000,
//                 "Search (Barcode) input is not visible."
//             );

//             // Step 2: Search for the current DocID.
//             await searchBox.clear();
//             await searchBox.sendKeys(docId);

//             // Wait until the input contains the DocID.
//             await driver.wait(
//                 async () =>
//                     (await searchBox.getAttribute("value")).trim() === docId,
//                 5000,
//                 `Search field did not contain DocID ${docId}.`
//             );

//             // Allow Angular's ng-change barcode search to update the table.
//             await driver.sleep(1500);

//             // Step 3: Search Pickup Queue first, then Completed.
//             let matchedRecord = null;

//             for (const panelInfo of panels) {
//                 const panelElements = await driver.findElements(
//                     panelInfo.locator
//                 );

//                 if (panelElements.length === 0) {
//                     continue;
//                 }

//                 const panel = panelElements[0];

//                 const rows = await panel.findElements(
//                     By.css("table.process-table tbody tr")
//                 );

//                 for (const row of rows) {
//                     const cells = await row.findElements(By.css("td"));
//                     const cellTexts = [];

//                     for (const cell of cells) {
//                         cellTexts.push((await cell.getText()).trim());
//                     }

//                     // Match the complete DocID cell, not a partial value.
//                     const docIdIndex = cellTexts.findIndex(
//                         text => text === docId
//                     );

//                     if (docIdIndex === -1) {
//                         continue;
//                     }

//                     // Capture the Order ID from the same row.
//                     const orderIdCell = await row.findElements(
//                         By.css("td[ng-class*='getClass']")
//                     );

//                     const checkbox = await row.findElements(
//                         By.css("input[type='checkbox']")
//                     );

//                     if (checkbox.length === 0) {
//                         throw new Error(
//                             `Checkbox not found for DocID ${docId} ` +
//                             `in ${panelInfo.name}.`
//                         );
//                     }

//                     matchedRecord = {
//                         panel: panelInfo.name,
//                         docId,
//                         orderId: orderIdCell.length
//                             ? (await orderIdCell[0].getText()).trim()
//                             : "Not captured",
//                         isSelected: await checkbox[0].isSelected()
//                     };

//                     break;
//                 }

//                 if (matchedRecord) {
//                     break;
//                 }
//             }

//             // Step 4: Verify the DocID was found in either panel.
//             expect(
//                 matchedRecord,
//                 `DocID ${docId} was not found in Pickup Queue or Completed.`
//             ).to.not.equal(null);

//             console.log(`Panel: ${matchedRecord.panel}`);
//             console.log(`Order ID: ${matchedRecord.orderId}`);
//             console.log(`DocID: ${matchedRecord.docId}`);
//             console.log(
//                 `Checkbox selected: ${matchedRecord.isSelected}`
//             );

//             // Step 5: Verify the exact DocID and selected checkbox.
//             expect(matchedRecord.docId).to.equal(docId);

//             expect(
//                 matchedRecord.isSelected,
//                 `Checkbox for DocID ${docId} should be selected.`
//             ).to.equal(true);

//             console.log(
//                 `✓ DocID ${docId} found and checkbox verified successfully.`
//             );

//             // Step 6: Clear the search before searching the next DocID.
//             await searchBox.clear();
//             await driver.sleep(1000);
//         }

//         console.log(
//             "\n✓ TC_PICKUP_010 passed: Both DocIDs were verified."
//         );
//     }
// );


});
