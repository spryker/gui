import type { TabsFeatureParams } from './tab-variants';

const INVALID_CONTROL_SELECTOR = 'input:invalid, select:invalid, textarea:invalid';

export class InvalidControlTabs {
    constructor({ tabs, element: tabsContainer }: TabsFeatureParams) {
        const form = tabsContainer.closest('form');

        form?.addEventListener(
            'invalid',
            (event) => {
                const firstInvalidControl = form.querySelector<HTMLElement>(INVALID_CONTROL_SELECTOR);
                const pane = firstInvalidControl ? tabs.findPane(firstInvalidControl) : null;
                const tab = pane && tabsContainer.contains(pane) ? tabs.findTab(pane) : null;

                if (event.target !== firstInvalidControl || !pane || !tab || pane.classList.contains('active')) {
                    return;
                }

                tabs.showTab(tab);
            },
            true,
        );
    }
}
