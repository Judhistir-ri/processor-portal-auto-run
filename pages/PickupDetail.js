
const { By, until, Select  } = require("selenium-webdriver");

class PickupDetail {
    constructor(driver) {
        this.driver = driver;
        this.url =
            "https://wcsstestclient.azurewebsites.net/p/pickup";

        this.pickupPanel = By.css("div.pickup");
        this.completedPanel = By.css("div.completed-docs");

        this.pickupExport = By.css(
            "div.pickup button[ng-click*='exportDetails']"
        );
        this.completedExport = By.css(
            "div.completed-docs button[ng-click*='exportDetails']"
        );

        this.pickupPrintDocs = By.css(
            "div.pickup a[ng-click*=\"print('PICK')\"]"
        );
        this.completedPrintDocs = By.css(
            "div.completed-docs a[ng-click*=\"print('COMP')\"]"
        );

        this.errorToast = By.css(
            "#toast-container .toast-message, .toast-message"
        );

    //     this.documentFilterDropdown = By.css(
    //     'select[ng-options*="quickFilter.caption"]'
        // );
        
        // Pickup page: Show Documents For dropdown
        this.documentFilterDropdown = By.xpath(
            "//select[option[normalize-space(.)='All Documents']]"
        );

    }

    async waitForLoadingToFinish(timeout = 90000) {
        let hiddenSince = null;

        await this.driver.wait(async () => {
            const allHidden = await this.driver.executeScript(() => {
                const overlays = Array.from(document.querySelectorAll(
                    ".loading-spiner-holder.theme-loading-spiner-holder, " +
                    ".loading-spiner-holder, .theme-loading-spiner-holder"
                ));

                const isActuallyVisible = (element) => {
                    let current = element;
                    while (current && current.nodeType === 1) {
                        const style = window.getComputedStyle(current);
                        if (
                            style.display === "none" ||
                            style.visibility === "hidden" ||
                            style.visibility === "collapse" ||
                            current.getAttribute("aria-hidden") === "true" ||
                            current.classList.contains("ng-hide")
                        ) return false;
                        current = current.parentElement;
                    }

                    const style = window.getComputedStyle(element);
                    const rect = element.getBoundingClientRect();
                    const opacity = Number.parseFloat(style.opacity || "1");
                    return rect.width > 0 && rect.height > 0 && opacity > 0.01;
                };

                return overlays.every((element) => !isActuallyVisible(element));
            });

            if (allHidden) {
                if (hiddenSince === null) hiddenSince = Date.now();
                return Date.now() - hiddenSince >= 400;
            }

            hiddenSince = null;
            return false;
        }, timeout, "Pickup loading overlay remained visible.");
    }

    // async waitForLoadingToFinish(timeout = 60000) {
    //     await this.driver.wait(async () => {
    //         return this.driver.executeScript(() => {
    //             const selectors = [
    //                 ".loading-spiner-holder",
    //                 ".loading",
    //                 ".loader",
    //                 ".spinner",
    //                 ".loading-spinner",
    //                 ".preloader"
    //             ];
    
    //             return selectors.every(selector =>
    //                 Array.from(
    //                     document.querySelectorAll(selector)
    //                 ).every(el => {
    //                     const style = getComputedStyle(el);
    
    //                     return (
    //                         style.display === "none" ||
    //                         style.visibility === "hidden" ||
    //                         style.opacity === "0" ||
    //                         el.offsetWidth === 0 ||
    //                         el.offsetHeight === 0
    //                     );
    //                 })
    //             );
    //         });
    //     }, timeout, "Loading spinner did not disappear.");
    // }

    async open() {
        await this.driver.get(this.url);

        await this.driver.wait(
            until.urlContains("/p/pickup"),
            60000
        );

        await this.driver.wait(
            until.elementLocated(this.pickupPanel),
            30000,
            "Pickup Queue panel did not load."
        );

        await this.driver.wait(
            until.elementLocated(this.completedPanel),
            30000,
            "Completed panel did not load."
        );

        await this.waitForLoadingToFinish();

        console.log("✓ Pickup page loaded successfully.");
    }

    async getDocumentCount(panelLocator) {
        const panel = await this.driver.findElement(panelLocator);

        return this.driver.executeScript(element => {
            const text = element.innerText || "";

            if (/no documents found/i.test(text)) {
                return 0;
            }

            const rows = Array.from(
                element.querySelectorAll("tr")
            );

            return rows.filter(row => {
                const cells = row.querySelectorAll("td");
                const rowText = (row.innerText || "").trim();

                return (
                    cells.length > 0 &&
                    rowText.length > 0 &&
                    !/no documents found/i.test(rowText)
                );
            }).length;
        }, panel);
    }

    async getPanelText(panelLocator) {
        const panel = await this.driver.findElement(panelLocator);
        return (await panel.getText()).trim();
    }

    async clickVisible(locator, description) {
        await this.waitForLoadingToFinish();

        const element = await this.driver.wait(
            until.elementLocated(locator),
            30000,
            `${description} button was not found.`
        );

        await this.driver.wait(
            until.elementIsVisible(element),
            15000,
            `${description} button is not visible.`
        );

        await this.driver.executeScript(
            "arguments[0].scrollIntoView({block:'center'});",
            element
        );

        await this.driver.wait(
            until.elementIsEnabled(element),
            10000
        );

        try {
            await element.click();
        } catch (error) {
            await this.driver.executeScript(
                "arguments[0].click();",
                element
            );
        }
    }

    async waitForNoDocumentsMessage(timeout = 10000) {
        await this.driver.wait(async () => {
            const messages = await this.driver.findElements(
                this.errorToast
            );

            for (const message of messages) {
                if (
                    await message.isDisplayed().catch(() => false)
                ) {
                    const text = (await message.getText()).trim();

                    if (/no documents found/i.test(text)) {
                        return true;
                    }
                }
            }

            return false;
        }, timeout, 'Expected error "No documents found." was not displayed.');

        console.log('✓ Application displayed: "No documents found."');
    }

    async clickPickupExport() {
        await this.clickVisible(
            this.pickupExport,
            "Pickup Queue Export"
        );
    }

    async clickCompletedExport() {
        await this.clickVisible(
            this.completedExport,
            "Completed Export"
        );
    }

    async clickPickupPrintDocs() {
        await this.clickVisible(
            this.pickupPrintDocs,
            "Pickup Queue Print Docs"
        );
    }

    async clickCompletedPrintDocs() {
        await this.clickVisible(
            this.completedPrintDocs,
            "Completed Print Docs"
        );
    }

 // Select a document filter from "Show Documents For"
async selectDocumentFilter(filterName) {
    await this.waitForLoadingToFinish();

    // Find the dropdown by its actual option text instead of
    // depending on Angular attributes.
    const dropdown = await this.driver.wait(
        async () => {
            const dropdowns = await this.driver.findElements(
                this.documentFilterDropdown
            );

            for (const element of dropdowns) {
                if (!(await element.isDisplayed().catch(() => false))) {
                    continue;
                }

                const options = await element.findElements(
                    By.css("option")
                );

                const optionTexts = [];

                for (const option of options) {
                    optionTexts.push(
                        (await option.getText()).trim()
                    );
                }

                if (
                    optionTexts.includes("All Documents") &&
                    optionTexts.includes(filterName)
                ) {
                    console.log(
                        "Pickup document filter options:",
                        optionTexts
                    );

                    return element;
                }
            }

            return false;
        },
        20000,
        `Pickup document filter dropdown containing "${filterName}" was not found.`
    );

    await this.driver.executeScript(
        "arguments[0].scrollIntoView({block: 'center'});",
        dropdown
    );

    const select = new Select(dropdown);

    await select.selectByVisibleText(filterName);

    // Verify that the requested option was selected.
    await this.driver.wait(
        async () => {
            const selectedOption =
                await select.getFirstSelectedOption();

            return (
                (await selectedOption.getText()).trim() === filterName
            );
        },
        10000,
        `Could not select Pickup document filter: ${filterName}`
    );

    console.log(`✓ Selected Pickup document filter: ${filterName}`);

    // Wait for the filter results to refresh.
    await this.waitForLoadingToFinish();
}

// ======================================================
// GET TOTAL DISPLAYED IN A PICKUP PANEL
// ======================================================

   // ======================================================
// GET TOTAL DISPLAYED IN A PICKUP PANEL
// ======================================================
async getSectionTotal(panelName) {
    const panelSelectors = {
        "Pickup Queue": "div.pickup",
        "Completed": "div.completed-docs"
    };

    const panelSelector = panelSelectors[panelName];

    if (!panelSelector) {
        throw new Error(
            `Unknown panel "${panelName}". Use "Pickup Queue" or "Completed".`
        );
    }

    await this.waitForLoadingToFinish();

    // Wait until the requested panel is visible and its Total is rendered.
    await this.driver.wait(
        async () => {
            try {
                const panels = await this.driver.findElements(
                    By.css(panelSelector)
                );

                for (const panel of panels) {
                    if (!(await panel.isDisplayed())) {
                        continue;
                    }

                    const panelText = (await panel.getText())
                        .replace(/\u00a0/g, " ")
                        .replace(/\s+/g, " ")
                        .trim();

                    if (/Total\s*:\s*[\d,]+/i.test(panelText)) {
                        return true;
                    }
                }

                return false;
            } catch (error) {
                return false;
            }
        },
        60000,
        `${panelName} total count did not load.`
    );

    // Read the count from the visible panel.
    const panels = await this.driver.findElements(
        By.css(panelSelector)
    );

    for (const panel of panels) {
        if (!(await panel.isDisplayed())) {
            continue;
        }

        const panelText = (await panel.getText())
            .replace(/\u00a0/g, " ")
            .replace(/\s+/g, " ")
            .trim();

        const match = panelText.match(
            /Total\s*:\s*([\d,]+)/i
        );

        if (match) {
            const total = Number(match[1].replace(/,/g, ""));

            if (Number.isFinite(total)) {
                console.log(
                    `✓ ${panelName} Total: ${total}`
                );

                return total;
            }
        }
    }

    throw new Error(
        `Could not read ${panelName} total from panel text.`
    );
}
    
    
    async getPanelTotalCount(panelLocator) {
    const panel = await this.driver.wait(
        until.elementLocated(panelLocator),
        10000,
        "Document panel was not found."
    );

    await this.driver.wait(
        until.elementIsVisible(panel),
        10000,
        "Document panel is not visible."
    );

    const panelText = await panel.getText();

    const match = panelText.match(/Total:\s*([\d,]+)/i);

    if (!match) {
        throw new Error(
            `Could not read the Total count from panel. Panel text: ${panelText}`
        );
    }

    return Number(match[1].replace(/,/g, ""));
}

// Get counts for both Pickup Queue and Completed.
async getDocumentFilterCounts() {
    await this.waitForLoadingToFinish();

    const pickupCount = await this.getPanelTotalCount(
        this.pickupPanel
    );

    const completedCount = await this.getPanelTotalCount(
        this.completedPanel
    );

    return {
        pickupCount,
        completedCount
    };
    }
    
    

async selectDocumentCategory(category) {
  console.log(`\n========== Selecting Pickup document category: ${category} ==========`);

  const driver = this.driver;

  // Locate the native category dropdown using its Angular model.
  const categoryDropdown = By.css(
    'select[ng-model="searchOptions.quick2Filter"]'
  );

  // Wait until the dropdown is present and has loaded its options.
  const dropdown = await driver.wait(
    until.elementLocated(categoryDropdown),
    15000,
    "Pickup document category dropdown was not found."
  );

  await driver.wait(
    async () => {
      const options = await dropdown.findElements(By.css("option"));
      return options.length > 1;
    },
    15000,
    "Pickup document category options did not load."
  );

  await driver.wait(until.elementIsVisible(dropdown), 10000);

  const select = new Select(dropdown);

  // Read the actual option labels and trim whitespace.
  const options = await select.getOptions();
  const availableCategories = [];

  for (const option of options) {
    const text = (await option.getText()).trim();

    if (text) {
      availableCategories.push(text);
    }
  }

  console.log("Pickup document categories:", availableCategories);

  const targetCategory = category.trim().toLowerCase();

  const matchingOption = options.find(async option => {
    return (await option.getText()).trim().toLowerCase() === targetCategory;
  });

  // Use a regular loop because Array.find does not await async callbacks.
  let matchedText = null;

  for (const option of options) {
    const text = (await option.getText()).trim();

    if (text.toLowerCase() === targetCategory) {
      matchedText = text;
      break;
    }
  }

  if (!matchedText) {
    throw new Error(
      `Category "${category}" was not found. Available categories: ${
        availableCategories.join(", ") || "(none)"
      }`
    );
  }

  await select.selectByVisibleText(matchedText);

  // Wait for Angular to reflect the selected option.
  await driver.wait(
    async () => {
      const selected = await select.getFirstSelectedOption();
      return (
        (await selected.getText()).trim().toLowerCase() === targetCategory
      );
    },
    10000,
    `Pickup document category "${category}" was not selected.`
  );

  console.log(`✓ Selected Pickup document category: ${matchedText}`);

  // Allow the page's Angular filter to update the document totals.
  await driver.sleep(1000);

  return matchedText;
    }  
    
async getPickupQueueTotal() {
    return await this.getSectionTotal("Pickup Queue");
}

async getCompletedTotal() {
    return await this.getSectionTotal("Completed");
}


async selectStopFilter(stopName) {
    await this.waitForLoadingToFinish(120000);

    const locator = By.css(
        "select[ng-model='searchOptions.stopFilter']"
    );

    // Find the visible Stop dropdown.
    const dropdown = await this.driver.wait(
        async () => {
            const elements = await this.driver.findElements(locator);

            for (const element of elements) {
                try {
                    if (
                        await element.isDisplayed() &&
                        await element.isEnabled()
                    ) {
                        return element;
                    }
                } catch (_) {
                    // Element may be refreshed by Angular.
                }
            }

            return false;
        },
        30000,
        "Visible Pickup Stop dropdown was not found."
    );

    await this.driver.executeScript(
        "arguments[0].scrollIntoView({block:'center'});",
        dropdown
    );

    const select = new Select(dropdown);

    // Wait for Angular to populate the real Stop options.
    await this.driver.wait(
        async () => {
            try {
                const options = await select.getOptions();

                for (const option of options) {
                    const text = (await option.getText()).trim();

                    if (text === "Any Stop") {
                        return true;
                    }
                }

                return false;
            } catch (_) {
                return false;
            }
        },
        30000,
        "Pickup Stop options did not load. Check the dropdown HTML."
    );

    // Read and log the actual option labels and values.
    const options = await select.getOptions();
    const availableStops = [];

    for (const option of options) {
        availableStops.push({
            text: (await option.getText()).trim(),
            value: await option.getAttribute("value")
        });
    }

    console.log("Pickup Stop options:", availableStops);

    // Select by visible text only after options have loaded.
    const matchingOption = availableStops.find(
        option => option.text === stopName
    );

    if (!matchingOption) {
        throw new Error(
            `Stop "${stopName}" was not found. Available stops: ` +
            availableStops.map(option => option.text).join(", ")
        );
    }

    await select.selectByVisibleText(stopName);

    // Verify the selected option.
    await this.driver.wait(
        async () => {
            try {
                const selected = await select.getFirstSelectedOption();
                return (await selected.getText()).trim() === stopName;
            } catch (_) {
                return false;
            }
        },
        10000,
        `Pickup Stop "${stopName}" was not selected successfully.`
    );

    console.log(`✓ Selected Pickup Stop: ${stopName}`);

    await this.waitForLoadingToFinish(120000);
    await this.driver.sleep(1000);
}

    
    // ======================================================
    // SELECT DATE FILTER
    // ======================================================
    async selectDateFilter(date) {
        const dateInputLocator = By.css(
            "input[type='date'][ng-model='dateFilter']"
        );

        const dateInput = await this.driver.wait(
            until.elementLocated(dateInputLocator),
            10000,
            "Pickup date filter was not found."
        );

        await this.driver.wait(
            until.elementIsVisible(dateInput),
            5000,
            "Pickup date filter is not visible."
        );

        // Scroll to the date input.
        await this.driver.executeScript(
            "arguments[0].scrollIntoView({block:'center'});",
            dateInput
        );

        // Set the date in the native date input.
        // Expected format: YYYY-MM-DD
        await this.driver.executeScript(
            (element, value) => {
                element.value = value;
                element.dispatchEvent(
                    new Event("input", { bubbles: true })
                );
                element.dispatchEvent(
                    new Event("change", { bubbles: true })
                );
            },
            dateInput,
            date
        );

        // Wait until Angular applies the date filter.
        await this.driver.wait(
            async () => {
                const currentValue = await dateInput.getAttribute("value");
                return currentValue === date;
            },
            5000,
            `Date filter was not set to ${date}.`
        );

        await this.waitForLoadingToFinish();

        console.log(`✓ Selected Pickup date: ${date}`);
    }

    // ======================================================
    // CLEAR DATE FILTER
    // ======================================================
    async clearDateFilter() {
        const dateInputLocator = By.css(
            "input[type='date'][ng-model='dateFilter']"
        );

        const dateInput = await this.driver.wait(
            until.elementLocated(dateInputLocator),
            10000,
            "Pickup date filter was not found."
        );

        await this.driver.executeScript(element => {
            element.value = "";
            element.dispatchEvent(
                new Event("input", { bubbles: true })
            );
            element.dispatchEvent(
                new Event("change", { bubbles: true })
            );
        }, dateInput);

        await this.waitForLoadingToFinish();

        console.log("✓ Cleared Pickup date filter.");
    }


    // Wait until the Pickup Queue panel and its actions are ready.
async waitForPickupQueueReady(timeout = 60000) {
    const pickupPanel = By.css("div.pickup");
    const exportButton = By.css(
        "div.pickup button[title*='Export'], div.pickup a[title*='Export']"
    );
    const printDocsButton = By.css(
        "div.pickup button[title*='Print'], div.pickup a[title*='Print']"
    );

    await this.waitForLoadingToFinish(timeout);

    await this.driver.wait(async () => {
        try {
            const panels = await this.driver.findElements(pickupPanel);
            let panelVisible = false;
            for (const panel of panels) {
                if (await panel.isDisplayed().catch(() => false)) {
                    panelVisible = true;
                    break;
                }
            }
            if (!panelVisible) return false;

            const isReady = async (locator) => {
                const elements = await this.driver.findElements(locator);
                for (const element of elements) {
                    if (
                        await element.isDisplayed().catch(() => false) &&
                        await element.isEnabled().catch(() => false)
                    ) return true;
                }
                return false;
            };

            return (await isReady(exportButton)) &&
                   (await isReady(printDocsButton));
        } catch (_) {
            return false;
        }
    }, timeout, "Pickup Queue panel and enabled action buttons did not become ready.");

    return true;
}


// ======================================================
// WAIT FOR PICKUP QUEUE DATA TO LOAD
// ======================================================
async waitForPickupDataReady(timeout = 90000) {
    await this.waitForLoadingToFinish(timeout);

    await this.driver.wait(async () => {
        try {
            return await this.driver.executeScript(() => {
                const panel = document.querySelector("div.pickup");

                if (!panel || panel.offsetParent === null) {
                    return false;
                }

                const text = (panel.innerText || "")
                    .replace(/\s+/g, " ")
                    .trim();

                const rows = Array.from(
                    panel.querySelectorAll("tbody tr")
                );

                const hasData = rows.some(row => {
                    const rowText = (row.innerText || "").trim();

                    return (
                        rowText.length > 0 &&
                        !/no documents found/i.test(rowText) &&
                        row.querySelector("td.docIdColPickup a")
                    );
                });

                return /Total\s*:/i.test(text) &&
                    (hasData || /Total\s*:\s*0/i.test(text));
            });
        } catch (error) {
            return false;
        }
    }, timeout, "Pickup Queue data did not finish loading.");

    await this.waitForLoadingToFinish(timeout);

    console.log("✓ Pickup Queue data loaded successfully.");
}


// ======================================================
// SEARCH CUSTOMER IN FILTER ANYTHING
// ======================================================
async searchPickupCustomer(customerName) {
    await this.waitForPickupDataReady();

    const searchLocator = By.css(
        "input[placeholder='Filter Anything']"
    );

    // Re-find the input on every attempt.
    await this.driver.wait(async () => {
        try {
            const elements = await this.driver.findElements(
                searchLocator
            );

            for (const element of elements) {
                if (
                    await element.isDisplayed() &&
                    await element.isEnabled()
                ) {
                    return true;
                }
            }

            return false;
        } catch (error) {
            return false;
        }
    }, 30000, "Filter Anything search box is not ready.");

    const searchBox = await this.driver.findElement(searchLocator);

    await searchBox.clear();
    await searchBox.sendKeys(customerName);

    console.log(`✓ Searched customer: ${customerName}`);

    // Wait for Angular filtering to finish.
    await this.waitForLoadingToFinish();

    // Check filtered data using DOM text, not stored WebElements.
    await this.driver.wait(async () => {
        try {
            return await this.driver.executeScript(
                (name) => {
                    const panel = document.querySelector("div.pickup");

                    if (!panel) return false;

                    const rows = Array.from(
                        panel.querySelectorAll("tbody tr")
                    );

                    return rows.some(row =>
                        (row.innerText || "")
                            .toUpperCase()
                            .includes(name.toUpperCase())
                    );
                },
                customerName
            );
        } catch (error) {
            return false;
        }
    }, 60000, `No Pickup Queue record found for ${customerName}.`);

    console.log(`✓ Filtered Pickup Queue record found.`);
}


// ======================================================
// GET FIRST DOC ID FROM FILTERED PICKUP QUEUE
// ======================================================
async getFirstPickupDocId() {
    const docIdLocator = By.css("div.pickup td.docIdColPickup a");

    const docId = await this.driver.wait(async () => {
        try {
            const links = await this.driver.findElements(docIdLocator);
            for (const link of links) {
                if (!(await link.isDisplayed().catch(() => false))) continue;
                const text = (await link.getText()).trim();
                if (text) return text;
            }
            return false;
        } catch (_) {
            return false;
        }
    }, 30000, "No visible Doc ID was found in Pickup Queue.");

    console.log(`✓ First Pickup Doc ID: ${docId}`);
    return docId;
}


// ======================================================
// CLICK FIRST DOC ID
// ======================================================
async clickFirstPickupDocId() {
    const docId = await this.getFirstPickupDocId();

    const docIdLocator = By.css(
        "div.pickup td.docIdColPickup a"
    );

    await this.driver.wait(async () => {
        try {
            const links = await this.driver.findElements(
                docIdLocator
            );

            for (const link of links) {
                if (
                    await link.isDisplayed() &&
                    (await link.getText()).trim() === docId
                ) {
                    await link.click();
                    return true;
                }
            }

            return false;
        } catch (error) {
            return false;
        }
    }, 30000, `Could not click Pickup Doc ID ${docId}.`);

    console.log(`✓ Clicked Pickup Doc ID: ${docId}`);

    return docId;
}



// Wait until all visible loading overlays disappear.
async waitForDocumentPopupLoading(timeout = 90000) {
    console.log("⏳ Waiting for document popup to finish loading...");

    await this.driver.wait(async () => {
        try {
            return await this.driver.executeScript(() => {
                const popup = document.querySelector("div.modal.in");

                if (!popup || popup.offsetParent === null) {
                    return false;
                }

                // Check all loading spinners because the overlay
                // may be outside the document popup.
                const spinners = Array.from(
                    document.querySelectorAll(
                        ".loading-spiner-holder, .loading, .loader, .spinner, .loading-spinner, .preloader"
                    )
                );

                const visibleSpinners = spinners.filter(el => {
                    const style = window.getComputedStyle(el);

                    return (
                        style.display !== "none" &&
                        style.visibility !== "hidden" &&
                        style.opacity !== "0" &&
                        el.offsetWidth > 0 &&
                        el.offsetHeight > 0
                    );
                });

                return visibleSpinners.length === 0;
            });
        } catch (error) {
            return false;
        }
    }, timeout, "Document popup loading spinner did not disappear.");

    console.log("✓ Document popup loading completed.");
}


// Close the document details popup.
async closeDocumentPopup() {
    console.log("⏳ Closing document popup...");

    const closeXLocator = By.css(
        "div.modal.in .modal-header i.fa-times, div.modal.in .modal-header .fa-times"
    );

    const cancelLocator = By.css(
        "div.modal.in button[ng-click='cancel()']"
    );

    let closed = false;

    // First try the X button.
    const closeButtons = await this.driver.findElements(closeXLocator);

    for (const button of closeButtons) {
        if (await button.isDisplayed().catch(() => false)) {
            await button.click();
            closed = true;
            break;
        }
    }

    // If X is unavailable, try Cancel.
    if (!closed) {
        const cancelButtons = await this.driver.findElements(cancelLocator);

        for (const button of cancelButtons) {
            if (await button.isDisplayed().catch(() => false)) {
                await button.click();
                closed = true;
                break;
            }
        }
    }

    if (!closed) {
        throw new Error(
            "Could not find the document popup X or Cancel button."
        );
    }

    // Wait until the document popup disappears.
    await this.driver.wait(async () => {
        const modals = await this.driver.findElements(
            By.css("div.modal.in")
        );

        for (const modal of modals) {
            if (await modal.isDisplayed().catch(() => false)) {
                return false;
            }
        }

        return true;
    }, 15000, "Document popup did not close.");

    console.log("✓ Document popup closed successfully.");
}





}

module.exports = PickupDetail;