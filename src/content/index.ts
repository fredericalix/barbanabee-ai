/**
 * Content Script pour Barbanee AI
 * Gère la manipulation du DOM, l'insertion de texte et l'extraction de contenu
 */

// Types définis localement pour éviter les imports (content scripts ne supportent pas les modules ES)
interface MessageResponse {
  success: boolean;
  data?: unknown;
  error?: string;
}

interface PageContentResponse extends MessageResponse {
  data?: {
    content: string;
    title: string;
    url: string;
  };
}

interface SelectionResponse extends MessageResponse {
  data?: {
    text: string;
    isEditable: boolean;
  };
}

interface ActiveElementInfoResponse extends MessageResponse {
  data?: {
    hasActiveElement: boolean;
    isEditable: boolean;
    tagName?: string;
  };
}

interface ExtensionMessage {
  type: string;
  text?: string;
  content?: string;
  title?: string;
}

// ============================================================================
// VARIABLES GLOBALES - Sauvegarde de l'état avant perte de focus
// ============================================================================

interface SavedInputState {
  element: HTMLInputElement | HTMLTextAreaElement;
  selectionStart: number;
  selectionEnd: number;
}

interface SavedContentEditableState {
  element: HTMLElement;
  range: Range;
}

interface SavedTextSelection {
  text: string;
  isEditable: boolean;
}

let lastActiveElement: HTMLElement | null = null;
let savedInputState: SavedInputState | null = null;
let savedContentEditableState: SavedContentEditableState | null = null;
let lastTextSelection: SavedTextSelection | null = null;

// ============================================================================
// SUIVI DE L'ÉLÉMENT ACTIF
// ============================================================================

/**
 * Sauvegarde l'état complet de l'élément actif (position curseur incluse)
 */
function saveCurrentState(): void {
  const activeElement = document.activeElement as HTMLElement;

  if (!activeElement || !isEditableElement(activeElement)) {
    return;
  }

  lastActiveElement = activeElement;
  const tagName = activeElement.tagName.toLowerCase();

  // Sauvegarder l'état pour textarea/input
  if (tagName === 'textarea' || tagName === 'input') {
    const input = activeElement as HTMLInputElement | HTMLTextAreaElement;
    savedInputState = {
      element: input,
      selectionStart: input.selectionStart || 0,
      selectionEnd: input.selectionEnd || 0
    };
    savedContentEditableState = null;
  }
  // Sauvegarder l'état pour contentEditable
  else if (activeElement.isContentEditable || activeElement.closest('[contenteditable="true"]')) {
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0) {
      savedContentEditableState = {
        element: activeElement,
        range: selection.getRangeAt(0).cloneRange()
      };
      savedInputState = null;
    }
  }
}

/**
 * Initialise le suivi de l'élément actif
 */
function trackActiveElement(): void {
  // Sauvegarder à chaque focus
  document.addEventListener('focusin', (e) => {
    const target = e.target as HTMLElement;
    if (isEditableElement(target)) {
      lastActiveElement = target;
      // Petit délai pour que la sélection soit établie
      setTimeout(saveCurrentState, 10);
    }
  });

  // Sauvegarder à chaque changement de sélection
  document.addEventListener('selectionchange', () => {
    const activeElement = document.activeElement as HTMLElement;
    if (activeElement && isEditableElement(activeElement)) {
      saveCurrentState();
    }

    // Sauvegarder aussi la sélection de texte (pour correction/traduction)
    const selection = window.getSelection();
    const selectedText = selection?.toString() || '';
    if (selectedText.length > 0) {
      let isEditable = false;
      if (selection && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        const container = range.commonAncestorContainer;
        const element = container.nodeType === Node.TEXT_NODE
          ? container.parentElement
          : (container as HTMLElement);
        isEditable = isEditableElement(element);
      }
      lastTextSelection = { text: selectedText, isEditable };
      console.log('Barbanee AI: Sélection sauvegardée:', selectedText.substring(0, 50) + '...');
    }
  });

  // Sauvegarder avant toute perte de focus (ex: ouverture popup)
  document.addEventListener('focusout', () => {
    // Ne rien faire - on garde le dernier état sauvegardé
  });

  // Sauvegarder à chaque clic dans un champ éditable
  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (isEditableElement(target)) {
      setTimeout(saveCurrentState, 10);
    }
  });

  // Sauvegarder à chaque frappe
  document.addEventListener('keyup', () => {
    const activeElement = document.activeElement as HTMLElement;
    if (activeElement && isEditableElement(activeElement)) {
      saveCurrentState();
    }
  });
}

/**
 * Vérifie si un élément est éditable
 */
function isEditableElement(element: HTMLElement | null): boolean {
  if (!element) return false;

  const tagName = element.tagName.toLowerCase();

  // Input et textarea
  if (tagName === 'textarea') return true;
  if (tagName === 'input') {
    const inputType = (element as HTMLInputElement).type.toLowerCase();
    return ['text', 'email', 'search', 'url', 'tel', 'password', ''].includes(inputType);
  }

  // ContentEditable
  if (element.isContentEditable) return true;

  // Vérifier les parents pour les éditeurs riches
  let parent = element.parentElement;
  while (parent) {
    if (parent.isContentEditable) return true;
    parent = parent.parentElement;
  }

  return false;
}

// ============================================================================
// EXTRACTION DE CONTENU DE PAGE
// ============================================================================

/**
 * Extrait le contenu principal d'une page web
 */
function extractPageContent(): string {
  const contentSelectors = [
    'article',
    '[role="main"]',
    'main',
    '.post-content',
    '.article-content',
    '.entry-content',
    '.content',
    '#content',
    '.post',
    '.article'
  ];

  let contentElement: Element | null = null;

  for (const selector of contentSelectors) {
    contentElement = document.querySelector(selector);
    if (contentElement && contentElement.textContent && contentElement.textContent.trim().length > 200) {
      break;
    }
    contentElement = null;
  }

  if (!contentElement) {
    contentElement = document.body;
  }

  const clone = contentElement.cloneNode(true) as Element;

  const removeSelectors = [
    'script', 'style', 'noscript', 'iframe', 'nav', 'header', 'footer',
    'aside', '.sidebar', '.navigation', '.menu', '.ads', '.advertisement',
    '.social-share', '.comments', '[role="navigation"]', '[role="banner"]',
    '[role="complementary"]'
  ];

  for (const selector of removeSelectors) {
    clone.querySelectorAll(selector).forEach((el) => el.remove());
  }

  let text = clone.textContent || '';
  text = text.replace(/\s+/g, ' ').replace(/\n\s*\n/g, '\n\n').trim();

  const maxLength = 15000;
  if (text.length > maxLength) {
    text = text.substring(0, maxLength) + '...';
  }

  return text;
}

// ============================================================================
// GESTION DES SÉLECTIONS ET INSERTIONS
// ============================================================================

/**
 * Récupère les informations sur la sélection courante
 */
function getSelectionInfo(): { text: string; isEditable: boolean } {
  let text = '';
  let isEditable = false;

  // 1. Vérifier la sélection dans le document principal
  const selection = window.getSelection();
  text = selection?.toString() || '';

  if (text.length > 0 && selection && selection.rangeCount > 0) {
    const range = selection.getRangeAt(0);
    const container = range.commonAncestorContainer;
    const element =
      container.nodeType === Node.TEXT_NODE
        ? container.parentElement
        : (container as HTMLElement);
    isEditable = isEditableElement(element);
    console.log('Barbanee AI: Sélection trouvée dans document principal');
  }

  // 2. Si pas de sélection, chercher dans les iframes
  if (text.length === 0) {
    const iframeSelection = getSelectionFromIframes();
    if (iframeSelection) {
      text = iframeSelection.text;
      isEditable = iframeSelection.isEditable;
      // Sauvegarder pour usage ultérieur
      lastTextSelection = iframeSelection;
    }
  }

  // 3. Sinon, utiliser la dernière sélection sauvegardée
  if (text.length === 0 && lastTextSelection && lastTextSelection.text.length > 0) {
    console.log('Barbanee AI: Utilisation de la sélection sauvegardée');
    text = lastTextSelection.text;
    isEditable = lastTextSelection.isEditable;
  }

  // Vérifier aussi si on a un état sauvegardé pour l'édition
  if (!isEditable && (savedInputState || savedContentEditableState)) {
    isEditable = true;
  }

  return { text, isEditable };
}

/**
 * Cherche une sélection dans toutes les iframes accessibles
 */
function getSelectionFromIframes(): { text: string; isEditable: boolean } | null {
  const iframes = document.querySelectorAll('iframe');

  for (const iframe of iframes) {
    try {
      const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!iframeDoc) continue;

      const selection = iframeDoc.getSelection();
      const selectedText = selection?.toString() || '';

      if (selectedText.length > 0) {
        console.log('Barbanee AI: Sélection trouvée dans iframe:', selectedText.substring(0, 50) + '...');

        let isEditable = false;
        if (selection && selection.rangeCount > 0) {
          const range = selection.getRangeAt(0);
          const container = range.commonAncestorContainer;
          const element = container.nodeType === Node.TEXT_NODE
            ? container.parentElement
            : (container as HTMLElement);

          if (element) {
            const tagName = element.tagName?.toLowerCase();
            isEditable = tagName === 'textarea' ||
              tagName === 'input' ||
              element.isContentEditable ||
              !!element.closest('[contenteditable="true"]');
          }
        }

        return { text: selectedText, isEditable };
      }
    } catch (e) {
      // Iframe cross-origin, ignorer
    }
  }

  return null;
}

/**
 * Insère du texte en utilisant l'état sauvegardé
 */
function insertText(text: string): boolean {
  console.log('Barbanee AI: Tentative d\'insertion de texte');
  console.log('savedInputState:', savedInputState);
  console.log('savedContentEditableState:', savedContentEditableState);
  console.log('lastActiveElement:', lastActiveElement);

  // 1. Essayer avec l'état sauvegardé d'un input/textarea
  if (savedInputState && document.body.contains(savedInputState.element)) {
    console.log('Barbanee AI: Insertion dans input/textarea sauvegardé');
    return insertIntoSavedInput(text);
  }

  // 2. Essayer avec l'état sauvegardé d'un contentEditable
  if (savedContentEditableState && document.body.contains(savedContentEditableState.element)) {
    console.log('Barbanee AI: Insertion dans contentEditable sauvegardé');
    return insertIntoSavedContentEditable(text);
  }

  // 3. Essayer avec le dernier élément actif
  if (lastActiveElement && document.body.contains(lastActiveElement)) {
    console.log('Barbanee AI: Insertion dans lastActiveElement');
    const tagName = lastActiveElement.tagName.toLowerCase();

    if (tagName === 'textarea' || tagName === 'input') {
      const input = lastActiveElement as HTMLInputElement | HTMLTextAreaElement;
      // Focus et insérer à la fin
      input.focus();
      const len = input.value.length;
      input.setSelectionRange(len, len);
      input.value += text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }

    if (lastActiveElement.isContentEditable || lastActiveElement.closest('[contenteditable="true"]')) {
      lastActiveElement.focus();
      // Insérer à la fin
      const selection = window.getSelection();
      if (selection) {
        selection.selectAllChildren(lastActiveElement);
        selection.collapseToEnd();
        document.execCommand('insertText', false, text);
        return true;
      }
    }
  }

  // 4. Chercher dans les iframes
  const iframes = document.querySelectorAll('iframe');
  for (const iframe of iframes) {
    try {
      const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!iframeDoc) continue;

      const activeEl = iframeDoc.activeElement as HTMLElement;
      if (activeEl && isEditableElement(activeEl)) {
        console.log('Barbanee AI: Insertion dans iframe active');
        activeEl.focus();

        const tagName = activeEl.tagName.toLowerCase();
        if (tagName === 'textarea' || tagName === 'input') {
          const input = activeEl as HTMLInputElement | HTMLTextAreaElement;
          const start = input.selectionStart || 0;
          const end = input.selectionEnd || 0;
          input.value = input.value.substring(0, start) + text + input.value.substring(end);
          input.setSelectionRange(start + text.length, start + text.length);
          input.dispatchEvent(new Event('input', { bubbles: true }));
          return true;
        }

        if (activeEl.isContentEditable) {
          iframeDoc.execCommand('insertText', false, text);
          return true;
        }
      }

      // Chercher un champ éditable dans l'iframe
      const editableInIframe = iframeDoc.querySelectorAll('[contenteditable="true"], textarea, input[type="text"]');
      for (const field of editableInIframe) {
        const el = field as HTMLElement;
        if (el.offsetParent !== null) {
          console.log('Barbanee AI: Insertion dans champ iframe visible');
          el.focus();
          if (el.isContentEditable) {
            iframeDoc.execCommand('insertText', false, text);
            return true;
          }
        }
      }
    } catch (e) {
      // Iframe cross-origin
    }
  }

  // 5. Dernier recours : chercher un champ éditable visible dans le document principal
  const editableFields = document.querySelectorAll('textarea, input[type="text"], input:not([type]), [contenteditable="true"]');
  for (const field of editableFields) {
    const el = field as HTMLElement;
    if (el.offsetParent !== null) { // Vérifier qu'il est visible
      console.log('Barbanee AI: Insertion dans champ visible trouvé');
      el.focus();
      if (el.tagName.toLowerCase() === 'textarea' || el.tagName.toLowerCase() === 'input') {
        const input = el as HTMLInputElement | HTMLTextAreaElement;
        input.value += text;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
      }
      if ((el as HTMLElement).isContentEditable) {
        document.execCommand('insertText', false, text);
        return true;
      }
    }
  }

  console.log('Barbanee AI: Aucun champ trouvé pour l\'insertion');
  return false;
}

/**
 * Insère du texte dans un input/textarea sauvegardé
 */
function insertIntoSavedInput(text: string): boolean {
  if (!savedInputState) return false;

  const { element, selectionStart, selectionEnd } = savedInputState;

  // Focus l'élément
  element.focus();

  // Restaurer la sélection
  element.setSelectionRange(selectionStart, selectionEnd);

  // Insérer le texte
  const value = element.value;
  element.value = value.substring(0, selectionStart) + text + value.substring(selectionEnd);

  // Positionner le curseur après le texte inséré
  const newPosition = selectionStart + text.length;
  element.setSelectionRange(newPosition, newPosition);

  // Déclencher les événements
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));

  return true;
}

/**
 * Insère du texte dans un contentEditable sauvegardé
 */
function insertIntoSavedContentEditable(text: string): boolean {
  if (!savedContentEditableState) return false;

  const { element, range } = savedContentEditableState;

  // Focus l'élément
  element.focus();

  // Restaurer la sélection
  const selection = window.getSelection();
  if (!selection) return false;

  selection.removeAllRanges();
  selection.addRange(range);

  // Utiliser execCommand pour insérer (plus compatible avec les éditeurs riches)
  const success = document.execCommand('insertText', false, text);

  if (!success) {
    // Fallback : insertion manuelle
    range.deleteContents();
    const textNode = document.createTextNode(text);
    range.insertNode(textNode);
    range.setStartAfter(textNode);
    range.setEndAfter(textNode);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  // Déclencher l'événement input
  element.dispatchEvent(new Event('input', { bubbles: true }));

  return true;
}

// ============================================================================
// OVERLAY POUR AFFICHER LES RÉSULTATS
// ============================================================================

function showOverlay(content: string, title?: string): void {
  removeOverlay();

  const overlay = document.createElement('div');
  overlay.id = 'barbanee-overlay';
  overlay.className = 'barbanee-overlay';

  const container = document.createElement('div');
  container.className = 'barbanee-overlay-container';

  const header = document.createElement('div');
  header.className = 'barbanee-overlay-header';

  const titleElement = document.createElement('h3');
  titleElement.className = 'barbanee-overlay-title';
  titleElement.textContent = title || 'Barbanee AI';

  const closeButton = document.createElement('button');
  closeButton.className = 'barbanee-overlay-close';
  closeButton.innerHTML = '&times;';
  closeButton.onclick = removeOverlay;

  header.appendChild(titleElement);
  header.appendChild(closeButton);

  const body = document.createElement('div');
  body.className = 'barbanee-overlay-body';
  body.textContent = content;

  const footer = document.createElement('div');
  footer.className = 'barbanee-overlay-footer';

  const copyButton = document.createElement('button');
  copyButton.className = 'barbanee-overlay-button';
  copyButton.textContent = 'Copier';
  copyButton.onclick = () => {
    navigator.clipboard.writeText(content).then(() => {
      copyButton.textContent = 'Copié !';
      setTimeout(() => {
        copyButton.textContent = 'Copier';
      }, 2000);
    });
  };

  footer.appendChild(copyButton);

  container.appendChild(header);
  container.appendChild(body);
  container.appendChild(footer);
  overlay.appendChild(container);

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      removeOverlay();
    }
  });

  document.addEventListener('keydown', handleEscapeKey);
  document.body.appendChild(overlay);
}

function removeOverlay(): void {
  const overlay = document.getElementById('barbanee-overlay');
  if (overlay) {
    overlay.remove();
  }
  document.removeEventListener('keydown', handleEscapeKey);
}

function handleEscapeKey(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    removeOverlay();
  }
}

// ============================================================================
// GESTIONNAIRE DE MESSAGES
// ============================================================================

chrome.runtime.onMessage.addListener(
  (
    message: ExtensionMessage,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response: MessageResponse) => void
  ) => {
    // Les iframes ne répondent pas à GET_SELECTION - seul le principal le fait
    if (message.type === 'GET_SELECTION' && !isTopLevel) {
      // Ne pas répondre du tout - return false signifie pas de réponse
      return false;
    }

    handleMessage(message)
      .then(sendResponse)
      .catch((error) => {
        sendResponse({
          success: false,
          error: error instanceof Error ? error.message : 'Erreur inconnue'
        });
      });

    return true;
  }
);

async function handleMessage(message: ExtensionMessage): Promise<MessageResponse> {
  switch (message.type) {
    case 'PING': {
      // Répondre au ping pour confirmer que le content script est chargé
      return { success: true };
    }

    case 'INSERT_TEXT': {
      const success = insertText(message.text || '');
      if (success) {
        removeOverlay();
      }
      return { success };
    }

    case 'SHOW_OVERLAY': {
      showOverlay(message.content || '', message.title);
      return { success: true };
    }

    case 'GET_PAGE_CONTENT': {
      const content = extractPageContent();
      const response: PageContentResponse = {
        success: true,
        data: {
          content,
          title: document.title,
          url: window.location.href
        }
      };
      return response;
    }

    case 'GET_SELECTION': {
      const info = getSelectionInfo();
      const response: SelectionResponse = {
        success: true,
        data: info
      };
      return response;
    }

    case 'GET_ACTIVE_ELEMENT_INFO': {
      const activeElement = document.activeElement as HTMLElement;
      const hasState = !!(savedInputState || savedContentEditableState || lastActiveElement);
      const response: ActiveElementInfoResponse = {
        success: true,
        data: {
          hasActiveElement: !!activeElement || hasState,
          isEditable: isEditableElement(activeElement) || hasState,
          tagName: activeElement?.tagName
        }
      };
      return response;
    }

    default:
      return { success: false, error: 'Type de message inconnu' };
  }
}

// ============================================================================
// GESTION DES IFRAMES (pour ProtonMail, etc.)
// ============================================================================

/**
 * Initialise le suivi dans les iframes accessibles
 */
function initIframeTracking(): void {
  // Observer les nouvelles iframes ajoutées au DOM
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node.nodeName === 'IFRAME') {
          setupIframe(node as HTMLIFrameElement);
        }
        // Chercher aussi les iframes dans les sous-éléments
        if (node instanceof Element) {
          node.querySelectorAll('iframe').forEach(setupIframe);
        }
      });
    });
  });

  observer.observe(document.body, { childList: true, subtree: true });

  // Initialiser les iframes existantes
  document.querySelectorAll('iframe').forEach(setupIframe);
}

/**
 * Configure le suivi de sélection dans une iframe
 */
function setupIframe(iframe: HTMLIFrameElement): void {
  try {
    // Attendre que l'iframe soit chargée
    const trySetup = () => {
      try {
        const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
        if (!iframeDoc) return;

        // Écouter les sélections dans l'iframe
        iframeDoc.addEventListener('selectionchange', () => {
          const selection = iframeDoc.getSelection();
          const selectedText = selection?.toString() || '';

          if (selectedText.length > 0) {
            let isEditable = false;
            if (selection && selection.rangeCount > 0) {
              const range = selection.getRangeAt(0);
              const container = range.commonAncestorContainer;
              const element = container.nodeType === Node.TEXT_NODE
                ? container.parentElement
                : (container as HTMLElement);

              // Vérifier si c'est éditable
              if (element) {
                const tagName = element.tagName?.toLowerCase();
                isEditable = tagName === 'textarea' ||
                  tagName === 'input' ||
                  element.isContentEditable ||
                  !!element.closest('[contenteditable="true"]');
              }
            }

            lastTextSelection = { text: selectedText, isEditable };
            console.log('Barbanee AI (iframe): Sélection sauvegardée:', selectedText.substring(0, 50) + '...');
          }
        });

        // Écouter les focus dans l'iframe pour les champs éditables
        iframeDoc.addEventListener('focusin', (e) => {
          const target = e.target as HTMLElement;
          if (target && isEditableElement(target)) {
            lastActiveElement = target;

            // Sauvegarder l'état pour les inputs/textareas
            const tagName = target.tagName.toLowerCase();
            if (tagName === 'textarea' || tagName === 'input') {
              const input = target as HTMLInputElement | HTMLTextAreaElement;
              savedInputState = {
                element: input,
                selectionStart: input.selectionStart || 0,
                selectionEnd: input.selectionEnd || 0
              };
              savedContentEditableState = null;
            } else if (target.isContentEditable) {
              const selection = iframeDoc.getSelection();
              if (selection && selection.rangeCount > 0) {
                savedContentEditableState = {
                  element: target,
                  range: selection.getRangeAt(0).cloneRange()
                };
                savedInputState = null;
              }
            }
          }
        });

        console.log('Barbanee AI: iframe configurée');
      } catch (e) {
        // Iframe cross-origin, on ne peut pas y accéder
      }
    };

    if (iframe.contentDocument?.readyState === 'complete') {
      trySetup();
    } else {
      iframe.addEventListener('load', trySetup);
    }
  } catch (e) {
    // Iframe cross-origin
  }
}

// ============================================================================
// INITIALISATION
// ============================================================================

// Vérifier si on est dans le document principal (pas dans une iframe)
const isTopLevel = window === window.top;

trackActiveElement();

// Seulement le document principal gère les iframes
if (isTopLevel) {
  initIframeTracking();
}

console.log('Barbanee AI content script chargé', isTopLevel ? '(principal)' : '(iframe)');
