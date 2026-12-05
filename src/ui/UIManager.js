export default class UIManager {
  constructor(root = document) {
    this.loadingScreen = root.getElementById("loading-screen");
    this.statusText = root.getElementById("status-text");
    this.errorDisplay = root.getElementById("error-display");
    this.errorMessage = root.getElementById("error-message");
    this.retryButton = root.getElementById("retry-button");
  }

  setStatus(message) {
    if (this.statusText) this.statusText.textContent = message;
  }

  hideLoading() {
    this.loadingScreen?.classList.add("is-hidden");
  }

  showLoading(message = "Warming up the chaos…") {
    if (this.loadingScreen) {
      this.loadingScreen.classList.remove("is-hidden");
      const label = this.loadingScreen.querySelector("p");
      if (label) label.textContent = message;
    }
  }

  showError(error) {
    if (this.errorMessage) {
      this.errorMessage.textContent = error instanceof Error ? error.message : String(error);
    }
    if (this.errorDisplay) this.errorDisplay.hidden = false;
    this.setStatus("Something went wrong");
  }

  hideError() {
    if (this.errorDisplay) this.errorDisplay.hidden = true;
  }

  onRetry(callback) {
    if (!this.retryButton) return;
    this.retryButton.addEventListener("click", callback);
  }
}
