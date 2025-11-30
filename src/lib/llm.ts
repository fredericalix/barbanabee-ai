/**
 * Module d'appel à l'API LLM (LM Studio compatible OpenAI)
 */

import { LLMRequest, LLMResponse, LLMMessage, ExtensionConfig } from './types.js';
import { getConfig } from './storage.js';

/**
 * Appel générique à l'API LLM
 */
export async function callLLM(
  prompt: string,
  systemPrompt?: string,
  config?: ExtensionConfig
): Promise<string> {
  const cfg = config || (await getConfig());

  const messages: LLMMessage[] = [];

  if (systemPrompt) {
    messages.push({ role: 'system', content: systemPrompt });
  }

  messages.push({ role: 'user', content: prompt });

  const request: LLMRequest = {
    model: cfg.modelName,
    messages,
    temperature: 0.7,
    max_tokens: 2048,
    stream: false
  };

  try {
    const response = await fetch(cfg.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(request)
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Erreur API LLM (${response.status}): ${errorText}`);
    }

    const data: LLMResponse = await response.json();

    if (!data.choices || data.choices.length === 0) {
      throw new Error('Réponse LLM vide');
    }

    return data.choices[0].message.content.trim();
  } catch (error) {
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new Error(
        `Impossible de se connecter à LM Studio (${cfg.apiUrl}). Vérifiez que le serveur est lancé.`
      );
    }
    throw error;
  }
}

/**
 * Génère du texte à partir d'un prompt utilisateur
 */
export async function generateText(userPrompt: string): Promise<string> {
  const systemPrompt = `Tu es un assistant d'écriture professionnel et créatif.
Tu aides l'utilisateur à rédiger du contenu de qualité.
Réponds directement avec le texte demandé, sans explications ni commentaires additionnels.
Adapte ton style au contexte de la demande (formel, informel, technique, etc.).`;

  return callLLM(userPrompt, systemPrompt);
}

/**
 * Traduit du texte vers une langue cible
 */
export async function translateText(
  text: string,
  targetLanguage: string
): Promise<string> {
  const systemPrompt = `Tu es un traducteur professionnel expert en ${targetLanguage}.
Tu traduis le texte de manière fidèle en conservant le sens, le ton et les nuances.
Tu ne fournis que la traduction, sans explications ni commentaires.
Si le texte est déjà dans la langue cible, renvoie-le tel quel.`;

  const userPrompt = `Traduis ce texte en ${targetLanguage} :\n\n${text}`;

  return callLLM(userPrompt, systemPrompt);
}

/**
 * Corrige l'orthographe et la grammaire d'un texte
 */
export async function correctText(text: string): Promise<string> {
  const systemPrompt = `Tu es un correcteur professionnel expert en orthographe et grammaire française.
Tu corriges les fautes d'orthographe, de grammaire, de conjugaison et de ponctuation.
Tu conserves le sens et le style du texte original.
Tu ne fournis que le texte corrigé, sans explications ni commentaires.
Si le texte est déjà correct, renvoie-le tel quel.`;

  const userPrompt = `Corrige ce texte :\n\n${text}`;

  return callLLM(userPrompt, systemPrompt);
}

/**
 * Résume un contenu de page web
 */
export async function summarizeContent(
  content: string,
  style: 'short' | 'detailed' = 'short'
): Promise<string> {
  const lengthInstruction =
    style === 'short'
      ? 'Fais un résumé concis en 5 à 10 phrases.'
      : 'Fais un résumé détaillé en 10 à 20 phrases, en structurant par thèmes si pertinent.';

  const systemPrompt = `Tu es un expert en synthèse de documents.
Tu résumes les textes de manière claire et précise.
Tu conserves les points clés sans ajouter d'informations non présentes dans le texte original.
Tu structures le résumé de manière logique.`;

  const userPrompt = `${lengthInstruction}

Résume le texte suivant en français :

${content}`;

  return callLLM(userPrompt, systemPrompt);
}

/**
 * Vérifie la connexion à l'API LLM
 */
export async function testConnection(): Promise<{ success: boolean; error?: string }> {
  try {
    const response = await generateText('Dis juste "OK" pour confirmer la connexion.');
    return { success: response.length > 0 };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue'
    };
  }
}
