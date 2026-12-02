export class Dropzone {
    selector = null;

    constructor(selector = '.js-input-dropzone') {
        this.selector = selector;
        this.init();
    }

    init() {
        const dropzones = document.querySelectorAll(this.selector) ?? [];

        for (let i = 0; i < dropzones.length; i++) {
            const dropzone = dropzones[i];
            const data = {
                dropzone: dropzone,
                transfer: new DataTransfer(),
                input: dropzone.querySelector(`${this.selector}__input`),
                area: dropzone.querySelector(`${this.selector}__area`),
                fileTemplate: dropzone.querySelector(`[data-id="${dropzone.dataset.template}"]`),
                filesContainer: dropzone.querySelector(`${this.selector}__files`),
                message: dropzone.querySelector(`${this.selector}__message`),
            };

            if (!data.input || !data.area) {
                continue;
            }

            data.input.addEventListener('change', (event) => this.onChange(event, data));
            data.area.addEventListener('drop', (event) => this.onDrag(event, data));
        }
    }

    onChange(event, data) {
        this.cancelEvent(event);
        this.setFiles(event.target.files, data);
    }

    onDrag(event, data) {
        this.cancelEvent(event);
        this.setFiles(event.dataTransfer.files, data);
    }

    cancelEvent(event) {
        event.preventDefault();
        event.stopPropagation();
    }

    setFiles(files, data) {
        const max = Number(data.area.dataset.max);
        const accept = data.input.getAttribute('accept') ?? '';
        const selectedFiles = Array.from(files);
        const allowedFiles = selectedFiles.filter((file) => this.#isFileTypeAllowed(file, accept));
        const messages = selectedFiles
            .filter((file) => !allowedFiles.includes(file))
            .map((file) => (data.dropzone.dataset.unsupportedFormatMessage ?? '').replaceAll('%file_name%', file.name));

        if (allowedFiles.length && data.input.dataset.replace === 'true') {
            this.#clearFiles(data);
        }

        for (const file of allowedFiles) {
            if (data.transfer.files.length >= max) {
                messages.push(data.dropzone.dataset.maxFilesMessage ?? '');
                break;
            }

            data.transfer.items.add(file);
            this.addFileElement(file, data, data.transfer.files.length - 1);
        }

        data.input.files = data.transfer.files;
        this.#showMessages(messages, data);
    }

    #showMessages(messages, data) {
        const text = messages.filter(Boolean).join(' ');

        if (!data.message) {
            if (text) {
                console.warn(text);
            }

            return;
        }

        data.message.textContent = text;
        data.message.hidden = !text;
    }

    #isFileTypeAllowed(file, accept) {
        if (!accept.trim()) {
            return true;
        }

        const fileName = file.name.toLowerCase();
        const hasAcceptedExtension = accept
            .split(',')
            .map((type) => type.trim().toLowerCase())
            .some((type) => type.startsWith('.') && fileName.endsWith(type));

        if (hasAcceptedExtension) {
            return true;
        }

        return Boolean(file.type) && file.type.split('/').some((type) => accept.includes(type));
    }

    #clearFiles(data) {
        data.transfer.items.clear();
        data.input.files = data.transfer.files;

        if (data.filesContainer) {
            data.filesContainer.replaceChildren();
        }
    }

    addFileElement(file, data, index) {
        if (!data.fileTemplate) {
            return;
        }

        const clone = data.fileTemplate.content.cloneNode(true);
        const fileElement = clone.querySelector(`${this.selector}__file`);
        const bytes = 1024;
        const decimal = 2;
        const size = (file.size / (bytes * bytes)).toFixed(decimal);

        clone.querySelector(`${this.selector}__file-name`).textContent = file.name;
        clone.querySelector(`${this.selector}__file-size`).textContent = size === '0.00' ? '< 0.01' : size;
        fileElement.addEventListener('click', () => this.deleteFile(data, fileElement, index));
        data.filesContainer.appendChild(clone);
    }

    deleteFile(data, element, index) {
        data.transfer.items.remove(index);
        data.input.files = data.transfer.files;
        element.remove();
    }
}
