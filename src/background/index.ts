/**
 * Background Service Worker pour Barbanee AI
 * Gère les menus contextuels, les commandes et la communication avec les content scripts
 */

import { generateText, translateText, summarizeContent, correctText } from '../lib/llm.js';
import { getConfig } from '../lib/storage.js';
import {
  ExtensionMessage,
  MessageResponse,
  SelectionResponse,
  PageContentResponse
} from '../lib/types.js';

// ============================================================================
// INITIALISATION DES MENUS CONTEXTUELS
// ============================================================================

/**
 * Crée les menus contextuels pour la traduction
 */
async function createContextMenus(): Promise<void> {
  // Supprimer les menus existants
  await chrome.contextMenus.removeAll();

  const config = await getConfig();

  // Menu parent pour la traduction
  chrome.contextMenus.create({
    id: 'barbanee-translate',
    title: 'Traduire avec Barbanee AI',
    contexts: ['selection']
  });

  // Sous-menus pour chaque langue
  for (const lang of config.availableLanguages) {
    chrome.contextMenus.create({
      id: `barbanee-translate-${lang.code}`,
      parentId: 'barbanee-translate',
      title: `Vers ${lang.name}`,
      contexts: ['selection']
    });
  }

  // Menu pour générer du texte (dans les champs éditables)
  chrome.contextMenus.create({
    id: 'barbanee-generate',
    title: 'Générer du texte avec Barbanee AI',
    contexts: ['editable']
  });
}

// ============================================================================
// GESTIONNAIRES D'ÉVÉNEMENTS
// ============================================================================

/**
 * Gestionnaire des clics sur les menus contextuels
 */
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab?.id) return;

  const menuId = info.menuItemId.toString();

  // Traduction
  if (menuId.startsWith('barbanee-translate-')) {
    const langCode = menuId.replace('barbanee-translate-', '');
    const config = await getConfig();
    const language = config.availableLanguages.find((l) => l.code === langCode);

    if (language && info.selectionText) {
      await handleTranslation(tab.id, info.selectionText, language.name);
    }
  }

  // Génération de texte
  if (menuId === 'barbanee-generate') {
    // Ouvre le popup ou utilise une méthode alternative
    await chrome.action.openPopup();
  }
});

/**
 * Gère la traduction d'un texte sélectionné
 */
async function handleTranslation(
  tabId: number,
  text: string,
  targetLanguage: string
): Promise<void> {
  try {
    // Vérifier si la sélection est dans un champ éditable
    const selectionInfo = await sendMessageToTab<SelectionResponse>(tabId, {
      type: 'GET_SELECTION'
    });

    // Afficher un indicateur de chargement
    await sendMessageToTab(tabId, {
      type: 'SHOW_OVERLAY',
      content: 'Traduction en cours...',
      title: 'Barbanee AI'
    });

    // Appeler l'API LLM
    const translatedText = await translateText(text, targetLanguage);

    if (selectionInfo.data?.isEditable) {
      // Remplacer le texte dans le champ éditable
      await sendMessageToTab(tabId, {
        type: 'INSERT_TEXT',
        text: translatedText
      });
    } else {
      // Afficher dans une overlay
      await sendMessageToTab(tabId, {
        type: 'SHOW_OVERLAY',
        content: translatedText,
        title: `Traduction en ${targetLanguage}`
      });
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue';
    await sendMessageToTab(tabId, {
      type: 'SHOW_OVERLAY',
      content: `Erreur: ${errorMessage}`,
      title: 'Erreur de traduction'
    });
  }
}

/**
 * Gère les messages provenant du popup ou des content scripts
 */
chrome.runtime.onMessage.addListener(
  (
    message: ExtensionMessage,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response: MessageResponse) => void
  ) => {
    handleMessage(message, sender)
      .then(sendResponse)
      .catch((error) => {
        sendResponse({
          success: false,
          error: error instanceof Error ? error.message : 'Erreur inconnue'
        });
      });

    // Retourne true pour indiquer une réponse asynchrone
    return true;
  }
);

/**
 * Traite les messages reçus
 */
async function handleMessage(
  message: ExtensionMessage,
  sender: chrome.runtime.MessageSender
): Promise<MessageResponse> {
  switch (message.type) {
    case 'GENERATE_TEXT': {
      const generatedText = await generateText(message.prompt);
      return { success: true, data: generatedText };
    }

    case 'TRANSLATE_TEXT': {
      const translatedText = await translateText(message.text, message.targetLanguage);
      return { success: true, data: translatedText };
    }

    case 'CORRECT_TEXT': {
      const correctedText = await correctText(message.text);
      return { success: true, data: correctedText };
    }

    case 'SUMMARIZE_PAGE': {
      // Récupérer l'onglet actif
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) {
        return { success: false, error: 'Aucun onglet actif' };
      }

      // Demander le contenu de la page au content script
      const contentResponse = await sendMessageToTab<PageContentResponse>(tab.id, {
        type: 'GET_PAGE_CONTENT'
      });

      if (!contentResponse.success || !contentResponse.data) {
        return { success: false, error: 'Impossible de récupérer le contenu de la page' };
      }

      // Résumer le contenu
      const config = await getConfig();
      const summary = await summarizeContent(
        contentResponse.data.content,
        config.summaryStyle
      );

      return {
        success: true,
        data: {
          summary,
          title: contentResponse.data.title,
          url: contentResponse.data.url
        }
      };
    }

    default:
      return { success: false, error: 'Type de message inconnu' };
  }
}

/**
 * Injecte le content script dans un onglet si nécessaire
 */
async function ensureContentScriptInjected(tabId: number): Promise<void> {
  try {
    // Vérifier si le content script est déjà chargé en envoyant un ping
    await chrome.tabs.sendMessage(tabId, { type: 'PING' });
  } catch {
    // Le content script n'est pas chargé, l'injecter
    console.log('Barbanee AI: Injection du content script dans l\'onglet', tabId);

    try {
      // Injecter le CSS
      await chrome.scripting.insertCSS({
        target: { tabId },
        files: ['styles/overlay.css']
      });

      // Injecter le JS
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['content/index.js']
      });

      // Attendre un peu que le script s'initialise
      await new Promise(resolve => setTimeout(resolve, 100));
    } catch (injectError) {
      console.error('Barbanee AI: Erreur d\'injection:', injectError);
      throw new Error('Impossible d\'injecter le script sur cette page. Les pages chrome:// et les pages système ne sont pas supportées.');
    }
  }
}

/**
 * Envoie un message à un onglet spécifique (avec injection automatique du content script)
 */
async function sendMessageToTab<T extends MessageResponse>(
  tabId: number,
  message: ExtensionMessage
): Promise<T> {
  // S'assurer que le content script est injecté
  await ensureContentScriptInjected(tabId);

  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, message, (response: T) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(response);
      }
    });
  });
}

/**
 * Gère les raccourcis clavier
 */
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'open-popup' || command === 'generate-text') {
    // Ouvre le side panel
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      await chrome.sidePanel.open({ tabId: tab.id });
    }
  }
});

/**
 * Ouvre le side panel au clic sur l'icône de l'extension
 */
chrome.action.onClicked.addListener(async (tab) => {
  if (tab.id) {
    await chrome.sidePanel.open({ tabId: tab.id });
  }
});

// ============================================================================
// ÉVÉNEMENTS D'INSTALLATION ET DE MISE À JOUR
// ============================================================================

/**
 * À l'installation ou la mise à jour de l'extension
 */
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('Barbanee AI installé:', details.reason);

  // Créer les menus contextuels
  await createContextMenus();

  // Si c'est une nouvelle installation, ouvrir la page d'options
  if (details.reason === 'install') {
    chrome.runtime.openOptionsPage();
  }
});

/**
 * Au démarrage du service worker
 */
chrome.runtime.onStartup.addListener(async () => {
  console.log('Barbanee AI démarré');
  await createContextMenus();
});

// Recréer les menus si la configuration change
chrome.storage.onChanged.addListener(async (changes, areaName) => {
  if (areaName === 'local' && changes.barbanee_config) {
    await createContextMenus();
  }
});
