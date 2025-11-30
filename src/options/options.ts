/**
 * Script de la page d'options Barbanee AI
 */

import { ExtensionConfig, DEFAULT_CONFIG } from '../lib/types.js';
import { getConfig, saveConfig, resetConfig } from '../lib/storage.js';
import { testConnection } from '../lib/llm.js';

// ============================================================================
// ÉLÉMENTS DOM
// ============================================================================

const elements = {
  apiUrl: document.getElementById('api-url') as HTMLInputElement,
  modelName: document.getElementById('model-name') as HTMLInputElement,
  testConnectionBtn: document.getElementById('test-connection-btn') as HTMLButtonElement,
  connectionStatus: document.getElementById('connection-status') as HTMLDivElement,
  defaultLanguage: document.getElementById('default-language') as HTMLSelectElement,
  summaryStyleInputs: document.querySelectorAll(
    'input[name="summary-style"]'
  ) as NodeListOf<HTMLInputElement>,
  saveBtn: document.getElementById('save-btn') as HTMLButtonElement,
  resetBtn: document.getElementById('reset-btn') as HTMLButtonElement,
  saveStatus: document.getElementById('save-status') as HTMLDivElement
};

// ============================================================================
// CHARGEMENT ET SAUVEGARDE
// ============================================================================

/**
 * Charge la configuration et remplit les champs
 */
async function loadConfig(): Promise<void> {
  const config = await getConfig();

  elements.apiUrl.value = config.apiUrl;
  elements.modelName.value = config.modelName;
  elements.defaultLanguage.value = config.defaultTargetLanguage;

  // Sélectionner le style de résumé
  elements.summaryStyleInputs.forEach((input) => {
    input.checked = input.value === config.summaryStyle;
  });
}

/**
 * Récupère les valeurs du formulaire
 */
function getFormValues(): Partial<ExtensionConfig> {
  let summaryStyle: 'short' | 'detailed' = 'short';
  elements.summaryStyleInputs.forEach((input) => {
    if (input.checked) {
      summaryStyle = input.value as 'short' | 'detailed';
    }
  });

  return {
    apiUrl: elements.apiUrl.value.trim() || DEFAULT_CONFIG.apiUrl,
    modelName: elements.modelName.value.trim() || DEFAULT_CONFIG.modelName,
    defaultTargetLanguage: elements.defaultLanguage.value,
    summaryStyle
  };
}

/**
 * Sauvegarde la configuration
 */
async function handleSave(): Promise<void> {
  elements.saveBtn.disabled = true;
  elements.saveBtn.textContent = 'Enregistrement...';

  try {
    const values = getFormValues();
    await saveConfig(values);
    showSaveStatus('Paramètres enregistrés avec succès !', 'success');
  } catch (error) {
    showSaveStatus(
      error instanceof Error ? error.message : 'Erreur lors de la sauvegarde',
      'error'
    );
  } finally {
    elements.saveBtn.disabled = false;
    elements.saveBtn.textContent = 'Enregistrer les paramètres';
  }
}

/**
 * Réinitialise la configuration
 */
async function handleReset(): Promise<void> {
  if (!confirm('Voulez-vous vraiment réinitialiser tous les paramètres ?')) {
    return;
  }

  try {
    await resetConfig();
    await loadConfig();
    showSaveStatus('Paramètres réinitialisés', 'success');
  } catch (error) {
    showSaveStatus(
      error instanceof Error ? error.message : 'Erreur lors de la réinitialisation',
      'error'
    );
  }
}

// ============================================================================
// TEST DE CONNEXION
// ============================================================================

/**
 * Teste la connexion à l'API LLM
 */
async function handleTestConnection(): Promise<void> {
  elements.testConnectionBtn.disabled = true;
  elements.testConnectionBtn.textContent = 'Test en cours...';
  elements.connectionStatus.classList.remove('hidden', 'success', 'error');

  // Sauvegarder temporairement les valeurs actuelles pour le test
  const currentValues = getFormValues();

  try {
    // Sauvegarder d'abord pour que le test utilise les nouvelles valeurs
    await saveConfig(currentValues);

    const result = await testConnection();

    if (result.success) {
      elements.connectionStatus.textContent = 'Connexion réussie !';
      elements.connectionStatus.classList.add('success');
    } else {
      elements.connectionStatus.textContent = `Échec : ${result.error}`;
      elements.connectionStatus.classList.add('error');
    }
  } catch (error) {
    elements.connectionStatus.textContent = `Erreur : ${
      error instanceof Error ? error.message : 'Erreur inconnue'
    }`;
    elements.connectionStatus.classList.add('error');
  } finally {
    elements.connectionStatus.classList.remove('hidden');
    elements.testConnectionBtn.disabled = false;
    elements.testConnectionBtn.textContent = 'Tester la connexion';
  }
}

// ============================================================================
// UTILITAIRES UI
// ============================================================================

/**
 * Affiche un message de statut
 */
function showSaveStatus(message: string, type: 'success' | 'error'): void {
  elements.saveStatus.textContent = message;
  elements.saveStatus.className = `save-status ${type}`;
  elements.saveStatus.classList.remove('hidden');

  // Masquer après 3 secondes
  setTimeout(() => {
    elements.saveStatus.classList.add('hidden');
  }, 3000);
}

// ============================================================================
// INITIALISATION
// ============================================================================

async function init(): Promise<void> {
  // Charger la configuration
  await loadConfig();

  // Événements
  elements.saveBtn.addEventListener('click', handleSave);
  elements.resetBtn.addEventListener('click', handleReset);
  elements.testConnectionBtn.addEventListener('click', handleTestConnection);

  // Sauvegarder avec Ctrl+S
  document.addEventListener('keydown', (e) => {
    if (e.key === 's' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSave();
    }
  });
}

document.addEventListener('DOMContentLoaded', init);
