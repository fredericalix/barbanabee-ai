/**
 * Script du popup Barbanee AI
 * Gère l'interface utilisateur pour la génération de texte et le résumé
 */

import { MessageResponse } from '../lib/types.js';

// ============================================================================
// ÉLÉMENTS DOM
// ============================================================================

const elements = {
  // Tabs
  tabs: document.querySelectorAll('.tab') as NodeListOf<HTMLButtonElement>,
  generateTab: document.getElementById('generate-tab') as HTMLDivElement,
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

  // General
  settingsBtn: document.getElementById('settings-btn') as HTMLButtonElement,
  statusMessage: document.getElementById('status-message') as HTMLDivElement
};

// Variable pour stocker le dernier résultat généré
let lastGeneratedText = '';
let lastSummaryText = '';

// ============================================================================
// GESTION DES TABS
// ============================================================================

function initTabs(): void {
  elements.tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const tabId = tab.dataset.tab;

      // Mettre à jour les tabs
      elements.tabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');

      // Mettre à jour le contenu
      elements.generateTab.classList.toggle('hidden', tabId !== 'generate');
      elements.summarizeTab.classList.toggle('hidden', tabId !== 'summarize');

      // Masquer les messages de statut
      hideStatus();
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

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      showStatus('Aucun onglet actif', 'error');
      return;
    }

    await chrome.tabs.sendMessage(tab.id, {
      type: 'INSERT_TEXT',
      text: lastGeneratedText
    });

    showStatus('Texte inséré !', 'success');

    // Fermer le popup après un court délai
    setTimeout(() => window.close(), 500);
  } catch (error) {
    showStatus('Impossible d\'insérer le texte. Cliquez dans un champ de texte.', 'error');
  }
}

function handleCopyResult(): void {
  if (!lastGeneratedText) return;

  navigator.clipboard.writeText(lastGeneratedText).then(() => {
    elements.copyResultBtn.textContent = 'Copié !';
    setTimeout(() => {
      elements.copyResultBtn.textContent = 'Copier';
    }, 2000);
  });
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

  navigator.clipboard.writeText(lastSummaryText).then(() => {
    elements.copySummaryBtn.textContent = 'Copié !';
    setTimeout(() => {
      elements.copySummaryBtn.textContent = 'Copier le résumé';
    }, 2000);
  });
}

// ============================================================================
// UTILITAIRES UI
// ============================================================================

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
  // Initialiser les tabs
  initTabs();

  // Événements de génération
  elements.generateBtn.addEventListener('click', handleGenerate);
  elements.copyResultBtn.addEventListener('click', handleCopyResult);
  elements.insertResultBtn.addEventListener('click', handleInsertResult);

  // Événements de résumé
  elements.summarizeBtn.addEventListener('click', handleSummarize);
  elements.copySummaryBtn.addEventListener('click', handleCopySummary);

  // Paramètres
  elements.settingsBtn.addEventListener('click', openSettings);

  // Raccourci clavier pour générer (Ctrl+Enter ou Cmd+Enter)
  elements.promptInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleGenerate();
    }
  });

  // Focus sur le champ de prompt
  elements.promptInput.focus();
}

// Démarrer l'application
document.addEventListener('DOMContentLoaded', init);
