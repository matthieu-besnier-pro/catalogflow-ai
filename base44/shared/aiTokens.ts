// Comptage des tokens d'un appel IA.
// Le fournisseur ne renvoie pas son propre compteur : on compte donc les textes
// réellement envoyés et reçus, avec un découpage sous-mots proche des tokenizers
// usuels (≈ 4 caractères par token pour un mot, ≈ 2,5 pour un nombre).

// Contexte injecté par la recherche internet (non transmis par le fournisseur).
export const WEB_CONTEXT_TOKENS = 1500;

// Enveloppe du message (rôle, délimiteurs).
const MESSAGE_OVERHEAD = 8;

export function countTokens(input: unknown): number {
  const text = typeof input === 'string' ? input : JSON.stringify(input ?? '');
  if (!text) return 0;
  const parts = text.match(/[0-9A-Za-zÀ-ÖØ-öø-ÿ]+|[^\s0-9A-Za-zÀ-ÖØ-öø-ÿ]|\s+/g) || [];
  let total = 0;
  for (const part of parts) {
    if (/^\s+$/.test(part)) continue; // l'espace est absorbé par le token du mot suivant
    if (/^[0-9]+$/.test(part)) total += Math.max(1, Math.ceil(part.length / 2.5));
    else if (/^[0-9A-Za-zÀ-ÖØ-öø-ÿ]+$/.test(part)) total += Math.max(1, Math.ceil(part.length / 4));
    else total += 1;
  }
  return total;
}

export function buildUsage(prompt: string, output: unknown, withWebContext = false) {
  const tokens_input = countTokens(prompt) + MESSAGE_OVERHEAD;
  const tokens_output = countTokens(output);
  const tokens_context = withWebContext ? WEB_CONTEXT_TOKENS : 0;
  return {
    tokens_input,
    tokens_context,
    tokens_output,
    tokens_total: tokens_input + tokens_context + tokens_output
  };
}