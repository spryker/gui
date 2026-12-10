import DOMPurify from 'dompurify';

export interface TabsHost {
    findPane(element: Element): HTMLElement | null;
    findTab(pane: HTMLElement): HTMLElement | null;
    findOtherVisibleTab(tab: HTMLElement): HTMLElement | undefined;
    showTab(tab: HTMLElement): void;
}

export interface TabsFeatureParams {
    readonly tabs: TabsHost;
    readonly element: HTMLElement;
}

export class TabVariants {
    static readonly SELECTOR = '.js-tab-variants';

    static readonly CONTENT_SELECTOR = '.js-tab-variants-content';

    static readonly SPINNER_SELECTOR = '.js-tab-variants-spinner';

    static readonly LOAD_ERROR_TEMPLATE_SELECTOR = '.js-tab-variants-load-error';

    static readonly RETRY_SELECTOR = '.js-tab-variants-retry';

    static readonly CHANGE_EVENT = 'TAB-VARIANT-CHANGE-EVENT';

    protected readonly tabs: TabsHost;
    protected readonly element: HTMLElement;
    protected readonly content: HTMLElement;
    protected readonly spinner: HTMLElement;
    protected readonly loadErrorTemplate: HTMLTemplateElement;
    protected readonly pane: HTMLElement;
    protected readonly tab: HTMLElement;
    protected readonly trigger: HTMLSelectElement;
    protected readonly url: string;
    protected readonly detachedContentByValue = new Map<string, DocumentFragment>();
    protected abortController: AbortController | null = null;
    protected isShowingPlaceholder = false;
    protected currentValue: string;

    constructor({ tabs, element }: TabsFeatureParams) {
        this.tabs = tabs;
        this.element = element;
        this.content = this.findRequired(
            element.querySelector<HTMLElement>(TabVariants.CONTENT_SELECTOR),
            'has no content',
        );
        this.spinner = this.findRequired(
            element.querySelector<HTMLElement>(TabVariants.SPINNER_SELECTOR),
            'has no spinner',
        );
        this.loadErrorTemplate = this.findRequired(
            element.querySelector<HTMLTemplateElement>(TabVariants.LOAD_ERROR_TEMPLATE_SELECTOR),
            'has no load error template',
        );
        this.pane = this.findRequired(tabs.findPane(element), 'is not inside a tab pane');
        this.tab = this.findRequired(tabs.findTab(this.pane), `has no tab for its pane "#${this.pane.id}"`);
        this.trigger = this.findTrigger(element.dataset.tabVariantTrigger ?? '');
        this.url = this.findRequired(element.dataset.tabVariantUrl ?? null, 'has no data-tab-variant-url');
        this.currentValue = element.dataset.tabVariantValue ?? this.trigger.value;

        $(this.trigger).on('change', () => this.show(this.trigger.value));
        this.updateVisibility();

        if (this.trigger.value !== this.currentValue) {
            this.show(this.trigger.value);
        }
    }

    protected show(value: string): void {
        this.abortController?.abort();
        this.abortController = null;
        this.detachCurrentContent();
        this.currentValue = value;

        const detachedContent = this.detachedContentByValue.get(value);

        if (detachedContent) {
            this.insert(detachedContent);

            return;
        }

        void this.load(value);
    }

    protected async load(value: string): Promise<void> {
        const abortController = new AbortController();
        this.abortController = abortController;
        this.showSpinner();

        try {
            const url = new URL(this.url, window.location.href);
            url.searchParams.set(this.element.dataset.tabVariantUrlParameter ?? '', value);

            const response = await fetch(url, {
                headers: { Accept: 'text/html', 'X-Requested-With': 'XMLHttpRequest' },
                signal: abortController.signal,
            });

            if (response.redirected) {
                throw new Error(
                    `The request was redirected to ${response.url}; the Back Office session may have expired.`,
                );
            }

            if (!response.ok) {
                throw new Error(`The server answered ${response.status} ${response.statusText}.`);
            }

            this.insert(
                DOMPurify.sanitize(await response.text(), { RETURN_DOM_FRAGMENT: true }) ??
                    document.createDocumentFragment(),
            );
        } catch (error) {
            if (abortController.signal.aborted) {
                return;
            }

            console.error(`The content of the tab "#${this.pane.id}" for "${value}" could not be loaded.`, error);
            this.showLoadError(value);
        }
    }

    protected insert(content: Node): void {
        this.isShowingPlaceholder = false;
        this.toggleSpinner(false);
        this.content.replaceChildren(content);
        this.updateVisibility();
        this.pane.dispatchEvent(
            new CustomEvent(TabVariants.CHANGE_EVENT, { bubbles: true, detail: { value: this.currentValue } }),
        );
    }

    protected showSpinner(): void {
        this.isShowingPlaceholder = true;
        this.content.replaceChildren();
        this.toggleSpinner(true);
        this.updateVisibility();
    }

    protected showLoadError(value: string): void {
        this.isShowingPlaceholder = true;
        this.toggleSpinner(false);
        this.content.replaceChildren(this.createLoadError(value));
        this.updateVisibility();
    }

    protected toggleSpinner(isLoading: boolean): void {
        this.spinner.hidden = !isLoading;
        this.content.toggleAttribute('aria-busy', isLoading);
    }

    protected detachCurrentContent(): void {
        if (this.isShowingPlaceholder) {
            this.content.replaceChildren();

            return;
        }

        const detachedContent = document.createDocumentFragment();
        detachedContent.append(...this.content.childNodes);
        this.detachedContentByValue.set(this.currentValue, detachedContent);
    }

    protected updateVisibility(): void {
        const hasContent = this.content.firstElementChild !== null || !this.spinner.hidden;
        const otherVisibleTab = this.tabs.findOtherVisibleTab(this.tab);

        if (!hasContent && this.pane.classList.contains('active') && otherVisibleTab) {
            this.tabs.showTab(otherVisibleTab);
        }

        this.tab.hidden = !hasContent;
        this.tab.classList.toggle('disabled', !hasContent);
        this.tab.setAttribute('aria-disabled', String(!hasContent));
        this.pane.hidden = !hasContent;
    }

    protected createLoadError(value: string): DocumentFragment {
        const loadError = this.loadErrorTemplate.content.cloneNode(true) as DocumentFragment;
        loadError.querySelector(TabVariants.RETRY_SELECTOR)?.addEventListener('click', () => this.show(value));

        return loadError;
    }

    protected findTrigger(selector: string): HTMLSelectElement {
        const trigger = selector ? document.querySelector(selector) : null;

        if (!(trigger instanceof HTMLSelectElement)) {
            throw new Error(
                `The ${TabVariants.SELECTOR} element of the tab "#${this.pane.id}" follows "${selector}", which is not ` +
                    'a select on the page. Pass the selector of that select as `trigger` to @Gui/Tabs/tab-variants.twig.',
            );
        }

        return trigger;
    }

    protected findRequired<T>(value: T | null, problem: string): T {
        if (value === null) {
            throw new Error(
                `A ${TabVariants.SELECTOR} element ${problem}, so its content cannot follow the select. ` +
                    'Embed @Gui/Tabs/tab-variants.twig inside a tab of the Gui tabs() function and pass its url.',
            );
        }

        return value;
    }
}
