/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const EMAIL_ADDRESS_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface RecipientValidationResult {
  valid: boolean;
  recipients: string[];
  invalidRecipients: string[];
  error?: string;
}

/**
 * Validates a single email address against a strict syntax regex
 * (rejecting naive inputs like "@..", "a@b.", or spaces).
 */
export function isValidEmailAddress(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 254) return false;
  if (trimmed.includes('..')) return false;
  return EMAIL_ADDRESS_REGEX.test(trimmed);
}

/**
 * Parses and validates one or multiple recipients separated by commas or semicolons.
 * Supports "Name <email@domain.com>" as well as bare "email@domain.com".
 */
export function parseAndValidateRecipients(rawInput: string): RecipientValidationResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: false,
      recipients: [],
      invalidRecipients: [],
      error: 'Veuillez saisir au moins une adresse e-mail de destinataire.',
    };
  }

  const tokens = trimmed
    .split(/[,;]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  if (tokens.length === 0) {
    return {
      valid: false,
      recipients: [],
      invalidRecipients: [],
      error: 'Veuillez saisir au moins une adresse e-mail de destinataire.',
    };
  }

  const recipients: string[] = [];
  const seen = new Set<string>();
  const invalidRecipients: string[] = [];

  for (const token of tokens) {
    const angleMatch = token.match(/^[^<>]*<([^<>]+)>$/);
    const candidate = angleMatch ? angleMatch[1].trim() : token;

    if (!isValidEmailAddress(candidate)) {
      invalidRecipients.push(token);
      continue;
    }

    const normalizedKey = candidate.toLowerCase();
    if (!seen.has(normalizedKey)) {
      seen.add(normalizedKey);
      recipients.push(candidate);
    }
  }

  if (invalidRecipients.length > 0) {
    const label =
      invalidRecipients.length === 1
        ? `Adresse e-mail invalide : « ${invalidRecipients[0]} ».`
        : `Adresses e-mail invalides : ${invalidRecipients.map((a) => `« ${a} »`).join(', ')}.`;
    return {
      valid: false,
      recipients,
      invalidRecipients,
      error: label,
    };
  }

  return {
    valid: true,
    recipients,
    invalidRecipients: [],
  };
}
