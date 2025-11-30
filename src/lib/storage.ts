/**
 * Module de gestion du stockage de la configuration
 */

import { ExtensionConfig, DEFAULT_CONFIG } from './types.js';

const STORAGE_KEY = 'barbanee_config';

/**
 * Récupère la configuration depuis chrome.storage.local
 */
export async function getConfig(): Promise<ExtensionConfig> {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEY], (result) => {
      if (result[STORAGE_KEY]) {
        // Fusionner avec les valeurs par défaut pour les nouvelles options
        resolve({ ...DEFAULT_CONFIG, ...result[STORAGE_KEY] });
      } else {
        resolve(DEFAULT_CONFIG);
      }
    });
  });
}

/**
 * Sauvegarde la configuration dans chrome.storage.local
 */
export async function saveConfig(config: Partial<ExtensionConfig>): Promise<void> {
  const currentConfig = await getConfig();
  const newConfig = { ...currentConfig, ...config };

  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ [STORAGE_KEY]: newConfig }, () => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
      } else {
        resolve();
      }
    });
  });
}

/**
 * Réinitialise la configuration aux valeurs par défaut
 */
export async function resetConfig(): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ [STORAGE_KEY]: DEFAULT_CONFIG }, () => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
      } else {
        resolve();
      }
    });
  });
}
