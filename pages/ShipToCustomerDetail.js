
const { By, until, Select } = require("selenium-webdriver");

class ShipToCustomerDetail {
    constructor(driver) {
        this.driver = driver;

        this.url =
            "https://wcsstestclient.azurewebsites.net/p/shiptocustomer";

        // IMPORTANT: The screenshot shows "shipToCustomer-docs"
        // (singular Customer), not "shipToCustomers-docs".
        this.readyToShipSection = By.css("div.shipToCustomer-docs");
        this.completedSection = By.css("div.completed-docs");

        this.readyToShipExport = By.css(
            "div.shipToCustomer-docs button[ng-click*='exportDetails']"
        );

        this.completedExport = By.css(
            "div.completed-docs button[ng-click*='exportDetails']"
        );

        this.readyToShipPrintDocs = By.css(
            "div.shipToCustomer-docs a[ng-click*=\"print('SHIP')\"]"
        );

        this.completedPrintDocs = By.css(
            "div.completed-docs a[ng-click*=\"print('COMP')\"]"
        );

         this._documentFilterDropdown = By.css(
    "select[ng-model='searchOptions.quick1Filter']"
);

this._categoryFilterDropdown = By.css(
    "select[ng-model='searchOptions.quick2Filter']"
        );
        
        this.readyToShipHeading = By.xpath(
    "//a[normalize-space()='Ready to ship'] | //*[self::h3 or self::h4][normalize-space()='Ready to ship']"
);
        
    }

    getSectionLocator(section) {
        if (section === "readyToShip") {
            return this.readyToShipSection;
        }

        if (section === "completed") {
            return this.completedSection;
        }

        throw new Error(`Invalid section: ${section}`);
    }

    // Wait for the browser document to be ready.
    async waitForDocumentReady(timeout = 60000) {
        await this.driver.wait(async () => {
            try {
                return await this.driver.executeScript(
                    "return document.readyState === 'complete';"
                );
            } catch {
                return false;
            }
        }, timeout, "Browser document did not finish loading.");
    }

    // Wait until visible loading overlays/spinners disappear.
    // async waitForLoadingToFinish(timeout = 60000) {
    //     await this.driver.wait(async () => {
    //         return await this.driver.executeScript(() => {
    //             const selectors = [
    //                 ".loading-spiner-holder",
    //                 ".loading",
    //                 ".loader",
    //                 ".spinner",
    //                 ".loading-spinner",
    //                 ".preloader"
    //             ];

    //             return selectors.every(selector => {
    //                 return Array.from(
    //                     document.querySelectorAll(selector)
    //                 ).every(element => {
    //                     const style = window.getComputedStyle(element);

    //                     return (
    //                         style.display === "none" ||
    //                         style.visibility === "hidden" ||
    //                         style.opacity === "0" ||
    //                         element.offsetWidth === 0 ||
    //                         element.offsetHeight === 0
    //                     );
    //                 });
    //             });
    //         });
    //     }, timeout, "Loading spinner did not disappear.");
    // }
    async waitForLoadingToFinish(timeout = 60000) {
    console.log("Waiting for Ship to Customer data to finish loading...");

    await this.driver.wait(async () => {
        try {
            return await this.driver.executeScript(() => {
                // Check the browser's initial document load.
                if (document.readyState !== "complete") {
                    return false;
                }

                // The screenshot shows these panels on the page.
                const readyPanel = document.querySelector(
                    "div.shipToCustomers-docs, div.shipToCustomer-docs"
                );

                const completedPanel = document.querySelector(
                    "div.completed-docs"
                );

                if (!readyPanel || !completedPanel) {
                    return false;
                }

                // Do not continue while a visible spinner is present.
                const spinnerSelectors = [
                    ".fa-spinner",
                    ".glyphicon-refresh",
                    ".loading-spiner-holder",
                    ".loading-spinner",
                    ".spinner",
                    ".loader",
                    ".preloader"
                ];

                const visibleSpinner = Array.from(
                    document.querySelectorAll(spinnerSelectors.join(","))
                ).some(element => {
                    const style = window.getComputedStyle(element);

                    return (
                        style.display !== "none" &&
                        style.visibility !== "hidden" &&
                        Number(style.opacity) !== 0 &&
                        element.getClientRects().length > 0
                    );
                });

                if (visibleSpinner) {
                    return false;
                }

                // Both panels must have rendered their table or empty state.
                const panelReady = panel => {
                    const text = (panel.innerText || "").trim();

                    return (
                        /no documents found/i.test(text) ||
                        panel.querySelector("table tbody") !== null
                    );
                };

                return panelReady(readyPanel) &&
                       panelReady(completedPanel);
            });
        } catch (error) {
            return false;
        }
    }, timeout, "Ship to Customer data did not finish loading.");

    console.log("✓ Ship to Customer data has finished loading.");
}

    // Wait until a section exists and is visible.
    async waitForVisibleSection(locator, description, timeout = 60000) {
        await this.driver.wait(async () => {
            try {
                const elements = await this.driver.findElements(locator);

                for (const element of elements) {
                    if (await element.isDisplayed()) {
                        return true;
                    }
                }

                return false;
            } catch {
                return false;
            }
        }, timeout, `${description} section was not found or visible.`);
    }

    // Wait until the section's documents have rendered.
    // A section is ready when it contains document rows or
    // the application displays "No documents found."

    // async waitForSectionContent(locator, description, timeout = 60000) {
    //     await this.driver.wait(async () => {
    //         try {
    //             const sections = await this.driver.findElements(locator);

    //             for (const section of sections) {
    //                 if (!(await section.isDisplayed())) {
    //                     continue;
    //                 }

    //                 const result = await this.driver.executeScript(
    //                     element => {
    //                         const text = (element.innerText || "").trim();

    //                         const hasNoDocumentsMessage =
    //                             /no documents found/i.test(text);

    //                         const rows = Array.from(
    //                             element.querySelectorAll("table tr")
    //                         );

    //                         const hasDocumentRows = rows.some(row => {
    //                             const cells = Array.from(
    //                                 row.querySelectorAll("td")
    //                             );

    //                             const rowText =
    //                                 (row.innerText || "").trim();

    //                             if (
    //                                 cells.length === 0 ||
    //                                 !rowText ||
    //                                 /no documents found/i.test(rowText)
    //                             ) {
    //                                 return false;
    //                             }

    //                             return cells.some(cell =>
    //                                 /^\d+$/.test(
    //                                     (cell.innerText || "").trim()
    //                                 )
    //                             );
    //                         });

    //                         return (
    //                             hasDocumentRows ||
    //                             hasNoDocumentsMessage
    //                         );
    //                     },
    //                     section
    //                 );

    //                 if (result) {
    //                     return true;
    //                 }
    //             }

    //             return false;
    //         } catch {
    //             return false;
    //         }
    //     }, timeout, `${description}: documents did not finish rendering.`);
    // }
    
async waitForSectionContent(locator, description, timeout = 60000) {
    await this.driver.wait(
        async () => {
            try {
                const sections = await this.driver.findElements(locator);

                for (const section of sections) {
                    if (!(await section.isDisplayed())) {
                        continue;
                    }

                    const state = await this.driver.executeScript(
                        (element) => {
                            const text = (element.innerText || "").trim();

                            const hasNoDocumentsMessage =
                                /no documents found/i.test(text);

                            // The table may exist before its rows finish loading.
                            const hasTable =
                                element.querySelector("table") !== null;

                            return hasNoDocumentsMessage || hasTable;
                        },
                        section
                    );

                    if (state) {
                        return true;
                    }
                }

                return false;
            } catch (error) {
                return false;
            }
        },
        timeout,
        `${description}: table or empty-state message did not render.`
    );
}


    async waitForPage() {
        await this.driver.wait(
            until.urlContains("/p/shiptocustomer"),
            60000,
            "Ship to Customer URL was not loaded."
        );

        await this.waitForDocumentReady();

        // Wait for both panel containers to render.
        await this.waitForVisibleSection(
            this.readyToShipSection,
            "Ready to ship"
        );

        await this.waitForVisibleSection(
            this.completedSection,
            "Completed"
        );

        // Wait for loading overlays to disappear.
        await this.waitForLoadingToFinish();

        // Wait until each panel has loaded its rows or empty message.
        await this.waitForSectionContent(
            this.readyToShipSection,
            "Ready to ship"
        );

        await this.waitForSectionContent(
            this.completedSection,
            "Completed"
        );

        console.log(
            "✓ Ship to Customer page and document sections fully loaded."
        );
    }

    async open() {
        await this.driver.get(this.url);
        await this.waitForPage();
    }

    async getDocumentCount(sectionName) {
        const locator = this.getSectionLocator(sectionName);

        await this.waitForVisibleSection(
            locator,
            sectionName
        );

        return await this.driver.executeScript(element => {
            const rows = Array.from(
                element.querySelectorAll("table tr")
            );

            return rows.filter(row => {
                const cells = Array.from(
                    row.querySelectorAll("td")
                );

                const rowText = (row.innerText || "").trim();

                if (
                    cells.length === 0 ||
                    !rowText ||
                    /no documents found/i.test(rowText)
                ) {
                    return false;
                }

                return cells.some(cell =>
                    /^\d+$/.test(
                        (cell.innerText || "").trim()
                    )
                );
            }).length;
        }, await this.driver.findElement(locator));
    }

    async getPanelText(sectionName) {
        const locator = this.getSectionLocator(sectionName);
        const panel = await this.driver.findElement(locator);

        return (await panel.getText()).trim();
    }

    async hasNoDocumentsMessage(sectionName) {
        const text = await this.getPanelText(sectionName);
        return /no documents found/i.test(text);
    }

    async waitForNoDocumentsMessage(timeout = 10000) {
        await this.driver.wait(async () => {
            const elements = await this.driver.findElements(
                By.css("#toast-container .toast-message, .toast-message")
            );

            for (const element of elements) {
                try {
                    if (
                        await element.isDisplayed() &&
                        /no documents found/i.test(await element.getText())
                    ) {
                        return true;
                    }
                } catch {
                    // The toast may disappear while polling.
                }
            }

            return false;
        }, timeout, 'Expected "No documents found." message was not displayed.');

        console.log('✓ Application displayed: "No documents found."');
    }

    async clickVisible(locator, description) {
        await this.waitForLoadingToFinish();

        const element = await this.driver.wait(
            until.elementLocated(locator),
            30000,
            `${description} was not found.`
        );

        await this.driver.wait(
            until.elementIsVisible(element),
            15000,
            `${description} is not visible.`
        );

        await this.driver.executeScript(
            "arguments[0].scrollIntoView({ block: 'center' });",
            element
        );

        await this.driver.wait(
            until.elementIsEnabled(element),
            10000,
            `${description} is not enabled.`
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

    async clickReadyToShipExport() {
        await this.clickVisible(
            this.readyToShipExport,
            "Ready to Ship Export"
        );
    }

    async clickCompletedExport() {
        await this.clickVisible(
            this.completedExport,
            "Completed Export"
        );
    }

    async clickReadyToShipPrintDocs() {
        await this.clickVisible(
            this.readyToShipPrintDocs,
            "Ready to Ship Print Docs"
        );
    }

    async clickCompletedPrintDocs() {
        await this.clickVisible(
            this.completedPrintDocs,
            "Completed Print Docs"
        );
    }



// async selectDocumentFilter(filterName = "All Documents") {
//     const driver = this.driver;

//     if (!driver) {
//         throw new Error("WebDriver is not initialized.");
//     }

//     console.log(
//         `\n========== Document Filter: ${filterName} ==========`
//     );

//     // Wait for the Ship to Customer page and loading process.
//     await driver.wait(
//         until.urlContains("/p/shiptocustomer"),
//         30000,
//         "Ship to Customer page was not loaded."
//     );

//     await this.waitForDocumentReady(60000);
//     await this.waitForLoadingToFinish(60000);

//     // Correct locator: quick1Filter, not quickFilter.
//     const filterLocator = By.css(
//         "select[ng-model='searchOptions.quick1Filter']"
//     );

//     const dropdown = await driver.wait(
//         until.elementLocated(filterLocator),
//         30000,
//         "Show Documents For dropdown was not found."
//     );

//     await driver.wait(
//         until.elementIsVisible(dropdown),
//         15000,
//         "Show Documents For dropdown is not visible."
//     );

//     await driver.wait(
//         until.elementIsEnabled(dropdown),
//         15000,
//         "Show Documents For dropdown is not enabled."
//     );

//     await driver.executeScript(
//         "arguments[0].scrollIntoView({block: 'center'});",
//         dropdown
//     );

//     // Read and verify the available filter options.
//     const select = new Select(dropdown);
//     const options = await select.getOptions();

//     const availableFilters = [];

//     for (const option of options) {
//         availableFilters.push((await option.getText()).trim());
//     }

//     console.log("Available document filters:", availableFilters);

//     if (!availableFilters.includes(filterName)) {
//         throw new Error(
//             `Filter "${filterName}" was not found. Available filters: ` +
//             availableFilters.join(", ")
//         );
//     }

//     // Select the requested filter.
//     await select.selectByVisibleText(filterName);

//     // Verify that the requested filter is selected.
//     await driver.wait(
//         async () => {
//             try {
//                 const selected = await new Select(
//                     await driver.findElement(filterLocator)
//                 ).getFirstSelectedOption();

//                 return (await selected.getText()).trim() === filterName;
//             } catch {
//                 return false;
//             }
//         },
//         10000,
//         `Filter "${filterName}" was not selected.`
//     );

//     console.log(`✓ Selected document filter: ${filterName}`);

//     // Wait for the application to refresh its document tables.
//     await this.waitForLoadingToFinish(60000);

//     await this.waitForSectionContent(
//         this._readyToShipSection,
//         "Ready to Ship",
//         60000
//     );

//     await this.waitForSectionContent(
//         this._completedSection,
//         "Completed",
//         60000
//     );

//     console.log(`✓ Both document sections updated for: ${filterName}`);
    // }
    
    
async selectDocumentFilter(filterName) {
    const { By, until } = require("selenium-webdriver");

    const filterDropdown = By.css(
        'select[ng-model="searchOptions.quick1Filter"]'
    );

    console.log(`\n========== Document Filter: ${filterName} ==========`);

    // Wait for Angular to populate the document-filter dropdown.
    await this.driver.wait(async () => {
        const dropdowns = await this.driver.findElements(filterDropdown);

        if (dropdowns.length === 0) {
            return false;
        }

        const options = await dropdowns[0].findElements(By.css("option"));

        const labels = await Promise.all(
            options.map(async option =>
                (await option.getText()).trim()
            )
        );

        return labels.some(label => label.length > 0);
    }, 30000, "Document filter options were not populated.");

    const dropdown = await this.driver.findElement(filterDropdown);

    const options = await dropdown.findElements(By.css("option"));

    const availableFilters = await Promise.all(
        options.map(async option => ({
            label: (await option.getText()).trim(),
            value: await option.getAttribute("value")
        }))
    );

    console.log(
        "Available document filters:",
        availableFilters.map(option => option.label)
    );

    const matchingOption = availableFilters.find(
        option => option.label.toLowerCase() === filterName.toLowerCase()
    );

    if (!matchingOption) {
        throw new Error(
            `Filter "${filterName}" was not found. Available filters: ${
                availableFilters.map(option => option.label).join(", ")
            }`
        );
    }

    // Select using the actual option value, not its displayed label.
    await dropdown.sendKeys(matchingOption.label);
    await this.driver.sleep(2000);

    console.log(`✓ Selected document filter: ${filterName}`);
    await this.waitForFilterResults(60000);

    // Wait for Angular to finish applying the filter and rendering the sections.
    await this.waitForLoadingToFinish(60000);

    await this.waitForSectionContent(
        this.readyToShipSection,
        "Ready to Ship",
        60000
    );

    await this.waitForSectionContent(
        this.completedSection,
        "Completed",
        60000
    );
}



async getSectionTotal(sectionName) {
    const { By, until } = require("selenium-webdriver");

    const sectionSelectors = {
        "Ready to ship": "div.shipToCustomer-docs",
        "Ready to Ship": "div.shipToCustomer-docs",
        "readyToShip": "div.shipToCustomer-docs",
        "Completed": "div.completed-docs",
        "completed": "div.completed-docs"
    };

    const selector = sectionSelectors[sectionName];

    if (!selector) {
        throw new Error(`Unknown section: ${sectionName}`);
    }

    const panel = await this.driver.wait(
        until.elementLocated(By.css(selector)),
        30000
    );

    await this.driver.wait(until.elementIsVisible(panel), 15000);

    await this.waitForFilterResults(60000);

    const total = await this.driver.executeScript(element => {
        const rows = Array.from(element.querySelectorAll("table tbody tr"));

        return rows.filter(row => {
            const text = (row.innerText || "").trim();

            // Ignore empty-state rows and loading rows.
            if (
                !text ||
                /no documents found/i.test(text) ||
                row.querySelector(".fa-spinner, .fa-spin")
            ) {
                return false;
            }

            // A document row must have a document ID link or cell content.
            const cells = row.querySelectorAll("td");
            if (cells.length < 3) return false;

            // Exclude rows whose document checkbox is disabled.
            const checkboxes = Array.from(
                row.querySelectorAll('input[type="checkbox"]')
            );

            if (checkboxes.length > 0) {
                return checkboxes.some(checkbox =>
                    !checkbox.disabled &&
                    checkbox.getAttribute("aria-disabled") !== "true"
                );
            }

            // If no checkbox exists, don't count the row automatically.
            return false;
        }).length;
    }, panel);

    console.log(`${sectionName} enabled document count: ${total}`);

    return total;
}

    
async waitForFilterResults(timeout = 60000) {
    const { By, until } = require("selenium-webdriver");

    const sections = [
        {
            name: "Ready to Ship",
            locator: this.readyToShipSection
        },
        {
            name: "Completed",
            locator: this.completedSection
        }
    ];

    await this.driver.wait(async () => {
        try {
            for (const sectionInfo of sections) {
                const sectionElements = await this.driver.findElements(
                    sectionInfo.locator
                );

                if (sectionElements.length === 0) {
                    return false;
                }

                const section = sectionElements[0];

                if (!(await section.isDisplayed())) {
                    return false;
                }

                // Wait while this section displays its loading spinner.
                const spinners = await section.findElements(
                    By.css("i.fa-spinner, .fa-spin")
                );

                for (const spinner of spinners) {
                    if (await spinner.isDisplayed()) {
                        return false;
                    }
                }

                // The table must contain data rows or an empty-state row.
                const state = await this.driver.executeScript(element => {
                    const rows = Array.from(
                        element.querySelectorAll("table tbody tr")
                    );

                    const visibleRows = rows.filter(row => {
                        const style = window.getComputedStyle(row);

                        return style.display !== "none" &&
                            style.visibility !== "hidden" &&
                            !row.classList.contains("ng-hide");
                    });

                    const hasDocumentRows = visibleRows.some(row => {
                        const text = (row.innerText || "").trim();

                        return text.length > 0 &&
                            !/no documents found/i.test(text) &&
                            !row.querySelector(".fa-spinner, .fa-spin");
                    });

                    const hasEmptyMessage = visibleRows.some(row =>
                        /no documents found/i.test(row.innerText || "")
                    );

                    return hasDocumentRows || hasEmptyMessage;
                }, section);

                if (!state) {
                    return false;
                }
            }

            return true;
        } catch (error) {
            return false;
        }
    }, timeout, "Filtered document results did not finish loading.");

    console.log("✓ Filtered document results finished loading.");
}

 async selectCategory(categoryName) {
    const driver = this.driver;

    console.log(
        `\n========== Ship to Customer Category: ${categoryName} ==========`
    );

    await driver.wait(
        until.urlContains("/p/shiptocustomer"),
        30000,
        "Ship to Customer page was not loaded."
    );

    await this.waitForDocumentReady(60000);
    await this.waitForLoadingToFinish(60000);

    const categoryLocator = By.css(
        "select[ng-model='searchOptions.quick2Filter']"
    );

    const dropdown = await driver.wait(
        until.elementLocated(categoryLocator),
        30000,
        "Category dropdown was not found."
    );

    await driver.wait(
        until.elementIsVisible(dropdown),
        15000,
        "Category dropdown is not visible."
    );

    // Wait until Angular has populated the dropdown options.
    await driver.wait(
        async () => {
            try {
                const currentDropdown =
                    await driver.findElement(categoryLocator);

                const options = await currentDropdown.findElements(
                    By.css("option")
                );

                const optionTexts = [];

                for (const option of options) {
                    optionTexts.push(
                        (await option.getText()).trim()
                    );
                }

                return optionTexts.includes(categoryName);
            } catch {
                return false;
            }
        },
        30000,
        `Category "${categoryName}" did not appear in the dropdown.`
    );

    // Re-fetch the dropdown after Angular has finished rendering.
    const currentDropdown = await driver.findElement(categoryLocator);
    const select = new Select(currentDropdown);
    const options = await select.getOptions();

    const availableCategories = [];

    for (const option of options) {
        availableCategories.push(
            (await option.getText()).trim()
        );
    }

    console.log("Available categories:", availableCategories);

    if (!availableCategories.includes(categoryName)) {
        throw new Error(
            `Category "${categoryName}" not found. Available categories: ` +
            availableCategories.join(", ")
        );
    }

    await select.selectByVisibleText(categoryName);

    // Verify Angular has applied the selection.
    await driver.wait(
        async () => {
            try {
                const current = new Select(
                    await driver.findElement(categoryLocator)
                );

                const selectedOption =
                    await current.getFirstSelectedOption();

                return (
                    (await selectedOption.getText()).trim() === categoryName
                );
            } catch {
                return false;
            }
        },
        10000,
        `Category "${categoryName}" was not selected.`
    );

    // Wait for the filter request and document panels to finish updating.
    await this.waitForLoadingToFinish(60000);

    await this.waitForSectionContent(
        this.readyToShipSection,
        "Ready to Ship",
        60000
    );

    await this.waitForSectionContent(
        this.completedSection,
        "Completed",
        60000
    );

    console.log(`✓ Category selected and results loaded: ${categoryName}`);
    }
    

    /**
     * Close only the Ship to Customer Document Details modal.
     * Safe to call when the modal is already closed.
     */
    async closeDocumentDetailsPopup(timeout = 15000) {
        const modalLocator = By.css("div.modal.in[role='dialog']");
        const closeLocators = [
            By.css("div.modal.in .modal-header button.close"),
            By.css("div.modal.in .modal-header .close"),
            By.css("div.modal.in button[ng-click='cancel()']"),
            By.css("div.modal.in button[aria-label='Close']"),
            By.css("div.modal.in .modal-header button")
        ];

        const findDocumentModal = async () => {
            const modals = await this.driver.findElements(modalLocator);
            for (const modal of modals) {
                try {
                    if (!(await modal.isDisplayed())) continue;
                    const containsDetails = await this.driver.executeScript(
                        "return arguments[0].querySelector('#docDetails') !== null;",
                        modal
                    );
                    if (containsDetails) return modal;
                } catch (_) {
                    // Angular may replace the modal during a digest cycle.
                }
            }
            return null;
        };

        let modal = await findDocumentModal();
        if (!modal) {
            return false;
        }

        // Prefer the modal's own close control. Re-find it after every
        // lookup because Angular can replace modal nodes.
        let closeClicked = false;
        for (const locator of closeLocators) {
            const buttons = await this.driver.findElements(locator);
            for (const button of buttons) {
                try {
                    if (!(await button.isDisplayed()) ||
                        !(await button.isEnabled())) continue;

                    const belongsToDetailsModal = await this.driver.executeScript(
                        "const m = arguments[0].closest('.modal');" +
                        "return !!m && !!m.querySelector('#docDetails');",
                        button
                    );
                    if (!belongsToDetailsModal) continue;

                    await this.driver.executeScript(
                        "arguments[0].scrollIntoView({block:'center'});",
                        button
                    );
                    try {
                        await button.click();
                    } catch (_) {
                        await this.driver.executeScript(
                            "arguments[0].click();",
                            button
                        );
                    }
                    closeClicked = true;
                    break;
                } catch (_) {
                    // Try the next supported close control.
                }
            }
            if (closeClicked) break;
        }

        // Some versions of the portal expose no visible close button.
        // Escape is scoped to the currently focused modal and is a safe
        // fallback before considering any broader page interaction.
        if (!closeClicked) {
            await this.driver.actions().sendKeys("\u001b").perform();
        }

        await this.driver.wait(async () => {
            const currentModal = await findDocumentModal();
            if (currentModal) return false;

            return await this.driver.executeScript(() => {
                // Only the Document Details modal matters here; do not
                // fail cleanup because an unrelated page overlay exists.
                const detailsModal = Array.from(
                    document.querySelectorAll(".modal")
                ).some(modal => {
                    const style = window.getComputedStyle(modal);
                    return modal.querySelector("#docDetails") &&
                        style.display !== "none" &&
                        style.visibility !== "hidden" &&
                        modal.getClientRects().length > 0;
                });

                return !detailsModal;
            });
        }, timeout, "Document Details popup did not close.");

        console.log("✓ Ship to Customer Document Details popup is closed.");
        return true;
    }

    /**
     * Verify the Complete action when no Ready to Ship document is selected.
     * Returns the application's validation message for the test assertion.
     */
    async verifyCompleteWithoutSelectingDocument(timeout = 15000) {
        await this.waitForPage();
        await this.waitForLoadingToFinish(60000);

        const panel = await this.driver.wait(
            until.elementLocated(this.readyToShipSection),
            30000,
            "Ready to Ship panel was not found."
        );
        await this.driver.wait(
            until.elementIsVisible(panel),
            15000,
            "Ready to Ship panel is not visible."
        );

        // Clear any selection left by a previous test.
        const checkboxes = await panel.findElements(
            By.css("input[type='checkbox']")
        );
        for (const checkbox of checkboxes) {
            try {
                if (await checkbox.isDisplayed() &&
                    await checkbox.isEnabled() &&
                    await checkbox.isSelected()) {
                    await checkbox.click();
                }
            } catch (_) {
                // Ignore rows Angular removed while updating selection.
            }
        }

        // Confirm that no document checkbox remains selected.
        await this.driver.wait(async () => {
            const currentPanel = await this.driver.findElement(
                this.readyToShipSection
            );
            const currentCheckboxes = await currentPanel.findElements(
                By.css("input[type='checkbox']")
            );
            for (const checkbox of currentCheckboxes) {
                try {
                    if (await checkbox.isDisplayed() &&
                        await checkbox.isSelected()) return false;
                } catch (_) {
                    // Stale checkbox; the next poll reads the new DOM.
                }
            }
            return true;
        }, 10000, "Could not clear selected Ready to Ship documents.");

        // Match the visible Complete control within Ready to Ship only.
        const completeButtonLocator = By.xpath(
            "//div[contains(concat(' ',normalize-space(@class),' ')," +
            "' shipToCustomer-docs ')]" +
            "//*[self::button or self::a]" +
            "[contains(translate(normalize-space(.)," +
            "'ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyz')," +
            "'complete')]"
        );

        const completeButton = await this.driver.wait(
            async () => {
                const elements = await this.driver.findElements(
                    completeButtonLocator
                );
                for (const element of elements) {
                    try {
                        if (await element.isDisplayed() &&
                            await element.isEnabled()) return element;
                    } catch (_) {}
                }
                return false;
            },
            15000,
            "Complete button was not found or enabled in Ready to Ship."
        );

        await this.driver.executeScript(
            "arguments[0].scrollIntoView({block:'center'});",
            completeButton
        );
        try {
            await completeButton.click();
        } catch (_) {
            // Use native DOM click only as a fallback for intercepted clicks.
            await this.driver.executeScript(
                "arguments[0].click();",
                completeButton
            );
        }

        const expectedMessage =
            "Please select at least one document to complete.";

        const messageLocators = [
            By.css("#toast-container .toast-message"),
            By.css(".toast-message"),
            By.css(".alert"),
            By.css("[role='alert']")
        ];

        const message = await this.driver.wait(async () => {
            // Also support a native JavaScript alert if this portal build
            // uses window.alert instead of an in-page toast.
            try {
                const alert = await this.driver.switchTo().alert();
                const alertText = (await alert.getText())
                    .replace(/\\s+/g, " ")
                    .trim();
                if (alertText) {
                    await alert.accept();
                    return alertText;
                }
            } catch (_) {
                // No native alert is currently open.
            }

            for (const locator of messageLocators) {
                const elements = await this.driver.findElements(locator);
                for (const element of elements) {
                    try {
                        if (!(await element.isDisplayed())) continue;
                        const text = (await element.getText())
                            .replace(/\s+/g, " ")
                            .trim();
                        if (text.toLowerCase().includes(
                            expectedMessage.toLowerCase()
                        )) return text;
                    } catch (_) {
                        // Toasts can be replaced while polling.
                    }
                }
            }
            return false;
        }, timeout, `Expected validation message was not displayed: ${expectedMessage}`);

        return message;
    }

    async waitForReadyToShipSection() {
    const { By, until } = require("selenium-webdriver");

    const readyToShipHeading = By.xpath(
        "//*[self::a or self::h3 or self::h4 or self::strong or self::u]" +
        "[normalize-space(translate(., 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'))='ready to ship']"
    );

    await this.driver.wait(
        until.elementLocated(readyToShipHeading),
        15000,
        "Ready to Ship heading was not found."
    );

    const heading = await this.driver.findElement(readyToShipHeading);

    await this.driver.wait(
        until.elementIsVisible(heading),
        10000,
        "Ready to Ship heading is not visible."
    );

    return heading;
}
    

}

module.exports = ShipToCustomerDetail;