/**
 * Script du Side Panel Barbanee AI
 */

// Types locaux
interface MessageResponse {
  success: boolean;
  data?: unknown;
  error?: string;
}

// ============================================================================
// ÉLÉMENTS DOM
// ============================================================================

const elements = {
  // Tabs
  tabs: document.querySelectorAll('.tab') as NodeListOf<HTMLButtonElement>,
  generateTab: document.getElementById('generate-tab') as HTMLDivElement,
  correctTab: document.getElementById('correct-tab') as HTMLDivElement,
  translateTab: document.getElementById('translate-tab') as HTMLDivElement,
  summarizeTab: document.getElementById('summarize-tab') as HTMLDivElement,

  // Generate
  promptInput: document.getElementById('prompt-input') as HTMLTextAreaElement,
  generateBtn: document.getElementById('generate-btn') as HTMLButtonElement,
  generateResult: document.getElementById('generate-result') as HTMLDivElement,
  resultContent: document.getElementById('result-content') as HTMLDivElement,
  copyResultBtn: document.getElementById('copy-result-btn') as HTMLButtonElement,
  insertResultBtn: document.getElementById('insert-result-btn') as HTMLButtonElement,

  // Summarize
  summarizeBtn: document.getElementById('summarize-btn') as HTMLButtonElement,
  summaryResult: document.getElementById('summary-result') as HTMLDivElement,
  summaryTitle: document.getElementById('summary-title') as HTMLSpanElement,
  summaryContent: document.getElementById('summary-content') as HTMLDivElement,
  copySummaryBtn: document.getElementById('copy-summary-btn') as HTMLButtonElement,

  // Correct
  correctTextBox: document.getElementById('correct-text-box') as HTMLDivElement,
  correctTextContent: document.getElementById('correct-text-content') as HTMLDivElement,
  correctBtn: document.getElementById('correct-btn') as HTMLButtonElement,
  correctResult: document.getElementById('correct-result') as HTMLDivElement,
  correctContent: document.getElementById('correct-content') as HTMLDivElement,
  copyCorrectBtn: document.getElementById('copy-correct-btn') as HTMLButtonElement,
  insertCorrectBtn: document.getElementById('insert-correct-btn') as HTMLButtonElement,

  // Translate
  translateLang: document.getElementById('translate-lang') as HTMLSelectElement,
  selectedTextBox: document.getElementById('selected-text-box') as HTMLDivElement,
  selectedTextContent: document.getElementById('selected-text-content') as HTMLDivElement,
  translateBtn: document.getElementById('translate-btn') as HTMLButtonElement,
  translateResult: document.getElementById('translate-result') as HTMLDivElement,
  translateContent: document.getElementById('translate-content') as HTMLDivElement,
  copyTranslateBtn: document.getElementById('copy-translate-btn') as HTMLButtonElement,
  insertTranslateBtn: document.getElementById('insert-translate-btn') as HTMLButtonElement,

  // General
  settingsBtn: document.getElementById('settings-btn') as HTMLButtonElement,
  statusMessage: document.getElementById('status-message') as HTMLDivElement
};

// Variables
let lastGeneratedText = '';
let lastSummaryText = '';
let lastTranslatedText = '';
let lastCorrectedText = '';
let currentSelectedText = '';
let correctSelectedText = '';
let isSelectionEditable = false;
let isCorrectSelectionEditable = false;

// ============================================================================
// GESTION DES TABS
// ============================================================================

function initTabs(): void {
  elements.tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const tabId = tab.dataset.tab;

      elements.tabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');

      elements.generateTab.classList.toggle('hidden', tabId !== 'generate');
      elements.correctTab.classList.toggle('hidden', tabId !== 'correct');
      elements.translateTab.classList.toggle('hidden', tabId !== 'translate');
      elements.summarizeTab.classList.toggle('hidden', tabId !== 'summarize');

      hideStatus();

      // Si on va sur l'onglet traduction, récupérer la sélection
      if (tabId === 'translate') {
        refreshSelection();
      }
      // Si on va sur l'onglet correction, récupérer la sélection
      if (tabId === 'correct') {
        refreshSelectionForCorrect();
      }
    });
  });
}

// ============================================================================
// GÉNÉRATION DE TEXTE
// ============================================================================

async function handleGenerate(): Promise<void> {
  const prompt = elements.promptInput.value.trim();

  if (!prompt) {
    showStatus('Veuillez entrer un prompt', 'error');
    return;
  }

  setLoading(elements.generateBtn, true);
  hideStatus();
  elements.generateResult.classList.add('hidden');

  try {
    const response: MessageResponse = await chrome.runtime.sendMessage({
      type: 'GENERATE_TEXT',
      prompt
    });

    if (response.success && response.data) {
      lastGeneratedText = response.data as string;
      elements.resultContent.textContent = lastGeneratedText;
      elements.generateResult.classList.remove('hidden');
    } else {
      showStatus(response.error || 'Erreur lors de la génération', 'error');
    }
  } catch (error) {
    showStatus(
      error instanceof Error ? error.message : 'Erreur de connexion',
      'error'
    );
  } finally {
    setLoading(elements.generateBtn, false);
  }
}

async function handleInsertResult(): Promise<void> {
  if (!lastGeneratedText) return;
  await insertTextInPage(lastGeneratedText);
}

function handleCopyResult(): void {
  if (!lastGeneratedText) return;
  copyToClipboard(lastGeneratedText, elements.copyResultBtn);
}

// ============================================================================
// RÉSUMÉ DE PAGE
// ============================================================================

async function handleSummarize(): Promise<void> {
  setLoading(elements.summarizeBtn, true);
  hideStatus();
  elements.summaryResult.classList.add('hidden');

  try {
    const response: MessageResponse = await chrome.runtime.sendMessage({
      type: 'SUMMARIZE_PAGE'
    });

    if (response.success && response.data) {
      const data = response.data as { summary: string; title: string; url: string };
      lastSummaryText = data.summary;
      elements.summaryTitle.textContent = `Résumé : ${data.title}`;
      elements.summaryContent.textContent = lastSummaryText;
      elements.summaryResult.classList.remove('hidden');
    } else {
      showStatus(response.error || 'Erreur lors du résumé', 'error');
    }
  } catch (error) {
    showStatus(
      error instanceof Error ? error.message : 'Erreur de connexion',
      'error'
    );
  } finally {
    setLoading(elements.summarizeBtn, false);
  }
}

function handleCopySummary(): void {
  if (!lastSummaryText) return;
  copyToClipboard(lastSummaryText, elements.copySummaryBtn);
}

// ============================================================================
// CORRECTION
// ============================================================================

async function refreshSelectionForCorrect(): Promise<void> {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;

    const response = await chrome.tabs.sendMessage(tab.id, { type: 'GET_SELECTION' });

    if (response?.data?.text) {
      correctSelectedText = response.data.text;
      isCorrectSelectionEditable = response.data.isEditable;
      elements.correctTextContent.textContent = correctSelectedText.substring(0, 300) +
        (correctSelectedText.length > 300 ? '...' : '');
      elements.correctTextBox.classList.remove('hidden');
    } else {
      correctSelectedText = '';
      elements.correctTextBox.classList.add('hidden');
    }
  } catch {
    correctSelectedText = '';
    elements.correctTextBox.classList.add('hidden');
  }
}

async function handleCorrect(): Promise<void> {
  if (!correctSelectedText) {
    showStatus('Sélectionnez du texte sur la page d\'abord', 'error');
    return;
  }

  setLoading(elements.correctBtn, true);
  hideStatus();
  elements.correctResult.classList.add('hidden');

  try {
    const response: MessageResponse = await chrome.runtime.sendMessage({
      type: 'CORRECT_TEXT',
      text: correctSelectedText
    });

    if (response.success && response.data) {
      lastCorrectedText = response.data as string;
      elements.correctContent.textContent = lastCorrectedText;
      elements.correctResult.classList.remove('hidden');

      // Masquer le bouton "Remplacer" si la sélection n'est pas éditable
      elements.insertCorrectBtn.classList.toggle('hidden', !isCorrectSelectionEditable);
    } else {
      showStatus(response.error || 'Erreur lors de la correction', 'error');
    }
  } catch (error) {
    showStatus(
      error instanceof Error ? error.message : 'Erreur de connexion',
      'error'
    );
  } finally {
    setLoading(elements.correctBtn, false);
  }
}

function handleCopyCorrect(): void {
  if (!lastCorrectedText) return;
  copyToClipboard(lastCorrectedText, elements.copyCorrectBtn);
}

async function handleInsertCorrect(): Promise<void> {
  if (!lastCorrectedText) return;
  await insertTextInPage(lastCorrectedText);
}

// ============================================================================
// TRADUCTION
// ============================================================================

async function refreshSelection(): Promise<void> {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;

    const response = await chrome.tabs.sendMessage(tab.id, { type: 'GET_SELECTION' });

    if (response?.data?.text) {
      currentSelectedText = response.data.text;
      isSelectionEditable = response.data.isEditable;
      elements.selectedTextContent.textContent = currentSelectedText.substring(0, 200) +
        (currentSelectedText.length > 200 ? '...' : '');
      elements.selectedTextBox.classList.remove('hidden');
    } else {
      currentSelectedText = '';
      elements.selectedTextBox.classList.add('hidden');
    }
  } catch {
    currentSelectedText = '';
    elements.selectedTextBox.classList.add('hidden');
  }
}

async function handleTranslate(): Promise<void> {
  if (!currentSelectedText) {
    showStatus('Sélectionnez du texte sur la page d\'abord', 'error');
    return;
  }

  const targetLanguage = elements.translateLang.value;

  setLoading(elements.translateBtn, true);
  hideStatus();
  elements.translateResult.classList.add('hidden');

  try {
    const response: MessageResponse = await chrome.runtime.sendMessage({
      type: 'TRANSLATE_TEXT',
      text: currentSelectedText,
      targetLanguage
    });

    if (response.success && response.data) {
      lastTranslatedText = response.data as string;
      elements.translateContent.textContent = lastTranslatedText;
      elements.translateResult.classList.remove('hidden');

      // Masquer le bouton "Remplacer" si la sélection n'est pas éditable
      elements.insertTranslateBtn.classList.toggle('hidden', !isSelectionEditable);
    } else {
      showStatus(response.error || 'Erreur lors de la traduction', 'error');
    }
  } catch (error) {
    showStatus(
      error instanceof Error ? error.message : 'Erreur de connexion',
      'error'
    );
  } finally {
    setLoading(elements.translateBtn, false);
  }
}

function handleCopyTranslate(): void {
  if (!lastTranslatedText) return;
  copyToClipboard(lastTranslatedText, elements.copyTranslateBtn);
}

async function handleInsertTranslate(): Promise<void> {
  if (!lastTranslatedText) return;
  await insertTextInPage(lastTranslatedText);
}

// ============================================================================
// UTILITAIRES
// ============================================================================

async function insertTextInPage(text: string): Promise<void> {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      showStatus('Aucun onglet actif', 'error');
      return;
    }

    const response = await chrome.tabs.sendMessage(tab.id, {
      type: 'INSERT_TEXT',
      text
    });

    if (response?.success) {
      showStatus('Texte inséré !', 'success');
    } else {
      showStatus('Impossible d\'insérer. Cliquez dans un champ de texte.', 'error');
    }
  } catch {
    showStatus('Erreur lors de l\'insertion', 'error');
  }
}

function copyToClipboard(text: string, button: HTMLButtonElement): void {
  navigator.clipboard.writeText(text).then(() => {
    const originalText = button.textContent;
    button.textContent = 'Copié !';
    setTimeout(() => {
      button.textContent = originalText;
    }, 2000);
  });
}

function setLoading(button: HTMLButtonElement, loading: boolean): void {
  button.disabled = loading;
  const text = button.querySelector('.button-text');
  const loader = button.querySelector('.button-loader');

  if (text) text.classList.toggle('hidden', loading);
  if (loader) loader.classList.toggle('hidden', !loading);
}

function showStatus(message: string, type: 'success' | 'error'): void {
  elements.statusMessage.textContent = message;
  elements.statusMessage.className = `status-message ${type}`;
  elements.statusMessage.classList.remove('hidden');

  // Auto-hide après 3 secondes pour les succès
  if (type === 'success') {
    setTimeout(hideStatus, 3000);
  }
}

function hideStatus(): void {
  elements.statusMessage.classList.add('hidden');
}

function openSettings(): void {
  chrome.runtime.openOptionsPage();
}

// ============================================================================
// INITIALISATION
// ============================================================================

function init(): void {
  initTabs();

  // Generate
  elements.generateBtn.addEventListener('click', handleGenerate);
  elements.copyResultBtn.addEventListener('click', handleCopyResult);
  elements.insertResultBtn.addEventListener('click', handleInsertResult);

  // Summarize
  elements.summarizeBtn.addEventListener('click', handleSummarize);
  elements.copySummaryBtn.addEventListener('click', handleCopySummary);

  // Correct
  elements.correctBtn.addEventListener('click', handleCorrect);
  elements.copyCorrectBtn.addEventListener('click', handleCopyCorrect);
  elements.insertCorrectBtn.addEventListener('click', handleInsertCorrect);
  elements.correctBtn.addEventListener('mouseenter', refreshSelectionForCorrect);

  // Translate
  elements.translateBtn.addEventListener('click', handleTranslate);
  elements.copyTranslateBtn.addEventListener('click', handleCopyTranslate);
  elements.insertTranslateBtn.addEventListener('click', handleInsertTranslate);

  // Rafraîchir la sélection quand on clique sur le bouton traduire
  elements.translateBtn.addEventListener('mouseenter', refreshSelection);

  // Settings
  elements.settingsBtn.addEventListener('click', openSettings);

  // Raccourci clavier Ctrl+Enter pour générer
  elements.promptInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleGenerate();
    }
  });

  elements.promptInput.focus();
}

document.addEventListener('DOMContentLoaded', init);
