if (!customElements.get('mc-bloom')) {
  customElements.define('mc-bloom', class extends HTMLElement {
    constructor() {
      super();
      this.addEventListener('click', event => {
        const dialog = this.querySelector('dialog');
        if (event.target === dialog) {
          dialog.close();
          return;
        }
        const button = event.target.closest('[data-preview]');
        if (!button) return;
        dialog.querySelector('h2').textContent = button.textContent.trim();
        dialog.querySelector('.bloom__photo').className = button.querySelector('.bloom__photo').className;
        dialog.showModal();
      });
    }
  });
}
