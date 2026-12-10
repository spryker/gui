const bootstrap = require('bootstrap');
const { TabVariants } = require('./tabs/tab-variants');
const { InvalidControlTabs } = require('./tabs/invalid-control-tabs');

const TABS_CHANGE_EVENT = 'TABS-CHANGE-EVENT';

class Tabs {
    static FEATURES = {
        variants: {
            class: TabVariants,
            selector: TabVariants.SELECTOR,
        },
        invalidControl: {
            class: InvalidControlTabs,
        },
    };

    constructor(selector, onTabChange) {
        this.currentTabPosition = 0;
        this.currentUrlHash = window.location.hash;
        this.tabsContainer = $(selector);
        this.tabUrls = this.tabsContainer.find('.nav li a');
        this.onTabChange = onTabChange || (() => {});

        this.checkErrors();
        this.checkActivatedTab();
        this.setNavigation();
        this.mapChangeEvent();
        this.initFeatures();
    }

    initFeatures() {
        for (const [name, { class: FeatureClass, selector }] of Object.entries(Tabs.FEATURES)) {
            const elements = selector ? this.tabsContainer.find(selector).toArray() : this.tabsContainer.toArray();

            elements.forEach((element) => {
                try {
                    new FeatureClass({ tabs: this, element });
                } catch (error) {
                    console.error(
                        `The tabs feature "${name}" could not be set up; the tabs work without it.`,
                        element,
                        error,
                    );
                }
            });
        }
    }

    findPane(element) {
        return element.closest('.tab-pane');
    }

    findTab(pane) {
        return this.tabsContainer[0]?.querySelector(`.nav-tabs [data-bs-target="#${pane.id}"]`) ?? null;
    }

    findOtherVisibleTab(tab) {
        return this.tabsContainer
            .find('.nav-tabs [data-bs-target]')
            .toArray()
            .find((candidate) => candidate !== tab && !candidate.hidden);
    }

    showTab(tab) {
        (tab.querySelector('a') ?? tab).click();
    }

    mapChangeEvent() {
        this.tabsContainer.find('[data-bs-toggle="tab"]').each((index, tab) => {
            tab.addEventListener('shown.bs.tab', (event) => {
                document.dispatchEvent(
                    new CustomEvent(TABS_CHANGE_EVENT, {
                        detail: { id: event.target.getAttribute('data-bs-target') },
                        bubbles: true,
                    }),
                );
            });
        });
    }

    checkErrors() {
        if (this.tabsContainer.data('autoErrors') !== true) {
            return;
        }

        this.tabsContainer.find('.tab-content .tab-pane').each((index, pane) => {
            const hasError = $(pane).find('.has-error, .alert-danger').length > 0;

            this.tabsContainer.find(`.nav-tabs li[data-bs-target="#${pane.id}"]`).toggleClass('error', hasError);
        });
    }

    setNavigation() {
        if (this.tabsContainer.data('isNavigable') !== true) {
            return;
        }

        this.checkActivatedTab();
        this.changeTabsOnClick();
        this.showHideNavigationButtons();
        this.listenNavigationButtons();
    }

    listenNavigationButtons() {
        this.tabsContainer.find('.btn-tab-previous').on('click', (event) => {
            event.preventDefault();

            this.currentTabPosition = Math.max(0, this.currentTabPosition - 1);
            this.currentUrlHash = $(event.currentTarget).attr('hash');

            this.navigateElement();
            this.showHideNavigationButtons();
        });

        this.tabsContainer.find('.btn-tab-next').on('click', (event) => {
            event.preventDefault();

            this.currentTabPosition = Math.min(this.tabUrls.length, this.currentTabPosition + 1);
            this.currentUrlHash = $(event.currentTarget).attr('href');

            this.navigateElement();
            this.showHideNavigationButtons();
        });
    }

    checkActivatedTab() {
        const position = this.findTabPosition(this.currentUrlHash);

        if (position === -1) {
            return;
        }

        this.currentTabPosition = position;
        this.activateTab(this.tabUrls.eq(position), this.currentUrlHash);

        if (this.tabsContainer.data('isNavigable') === true) {
            this.showHideNavigationButtons();
        }
    }

    changeTabsOnClick() {
        this.tabUrls.on('click', (event) => {
            event.preventDefault();

            const hash = $(event.currentTarget).attr('href');
            const position = this.findTabPosition(hash);

            if (position === -1) {
                return;
            }

            this.currentTabPosition = position;
            this.currentUrlHash = hash;
            this.activateTab(this.tabUrls.eq(position), hash);
            this.showHideNavigationButtons();
        });
    }

    findTabPosition(hash) {
        return this.tabUrls.toArray().findIndex((tabUrl) => $(tabUrl).attr('href') === hash);
    }

    activateTab(element, hash) {
        window.history.pushState(null, null, hash);

        bootstrap.Tab.getOrCreateInstance(element[0]?.parentNode)?.show();

        this.onTabChange(element.attr('href'));
    }

    showHideNavigationButtons() {
        const isFirstTab = this.currentTabPosition === 0;
        const isLastTab = !isFirstTab && this.currentTabPosition === this.tabUrls.length - 1;

        this.tabsContainer.find('.btn-tab-previous').toggleClass('hidden', isFirstTab);
        this.tabsContainer.find('.btn-tab-next').toggleClass('hidden', isLastTab);
    }

    navigateElement() {
        const tab = this.tabsContainer.find('[data-bs-toggle="tab"]').eq(this.currentTabPosition);

        this.proceedChange(tab.find('a'), tab.attr('data-bs-target'));
    }

    proceedChange(element, hash) {
        this.activateTab(element, hash);
        this.checkActivatedTab();
    }
}

module.exports = Tabs;
