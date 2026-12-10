/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  EmailMessage,
  DigestSummary,
  EmailCategory,
  EmailPriority,
  AssistantActionRecord,
} from '../types';

/**
 * Heuristic & NLP categorization for an email.
 */
export interface ClassificationContext {
  labels?: string[];
  hasListUnsubscribe?: boolean;
}

/**
 * Intelligent NLP & heuristic categorization for an email.
 * Evaluates spam and marketing/pub BEFORE urgency to eliminate false positives
 * on promotional advertisements and marketing campaigns.
 */
export function classifyEmail(
  email: Partial<EmailMessage>,
  context?: ClassificationContext
): {
  category: EmailCategory;
  priority: EmailPriority;
  spamConfidence: number;
  suggestedAction: 'reply' | 'delete' | 'archive' | 'review' | 'none';
  actionReason?: string;
} {
  const subject = (email.subject || '').toLowerCase();
  const body = (email.body || email.snippet || '').toLowerCase();
  const senderEmail = (email.senderEmail || '').toLowerCase();
  const senderName = (email.senderName || '').toLowerCase();
  const fullText = `${subject} ${body}`;

  const labels = context?.labels || [];
  const hasListUnsubscribe = context?.hasListUnsubscribe || false;

  // 1. OBVIOUS FRAUD / SCAM / PHISHING
  const isGmailSpam = labels.includes('SPAM');
  const spamKeywords = [
    'crypto giveaway',
    'lottery prize',
    'wire transfer',
    'unclaimed inheritance',
    'bitcoin deposit',
    'verify your wallet',
    'viagra',
    'nigerian prince',
    'act immediately to claim your $',
    'you won 10,000,000',
    'jackpot payout',
  ];

  const suspiciousSender =
    senderEmail.includes('noreply-win') ||
    senderEmail.endsWith('.xyz') ||
    senderEmail.endsWith('.top') ||
    senderEmail.endsWith('.click');

  if (isGmailSpam || spamKeywords.some((p) => fullText.includes(p)) || suspiciousSender) {
    return {
      category: 'spam',
      priority: 'low',
      spamConfidence: 0.95,
      suggestedAction: 'delete',
      actionReason: 'Flagged as high-confidence spam / unsolicited solicitation',
    };
  }

  // 2. COMMERCIAL MARKETING / "PUB" / NEWSLETTERS / PROMOTIONS
  // Crucial: Must be checked BEFORE urgent and reply indicators because promotional
  // copy regularly uses fake urgency ("Offre urgente !", "Sale ends today!", "Avez-vous vu nos promos ?").
  const isGmailPromotion = labels.includes('CATEGORY_PROMOTIONS');
  const isGmailSocial = labels.includes('CATEGORY_SOCIAL');

  const unsubscribeMarkers = [
    'unsubscribe',
    'désabonner',
    'se désinscrire',
    'désinscription',
    'manage preferences',
    'gérer mes préférences',
    'view in browser',
    'afficher dans le navigateur',
    'voir la version en ligne',
    'opt out',
    'privacy policy',
    'politique de confidentialité',
    'terms & conditions',
    'conditions générales',
    'conditions d\'utilisation',
  ];

  const hasUnsubscribeMarker =
    hasListUnsubscribe ||
    unsubscribeMarkers.some((marker) => body.includes(marker));

  const promoKeywords = [
    'discount',
    'code promo',
    'réduction',
    'remise',
    'soldes',
    'coupon',
    'voucher',
    'off your order',
    '% off',
    'offre exclusive',
    'offre spéciale',
    'black friday',
    'cyber monday',
    'livraison gratuite',
    'free shipping',
    'vente flash',
    'flash sale',
    'dernière chance',
    'last chance',
    'shop now',
    'découvrez notre sélection',
    'nouvelle collection',
    'new collection',
    'promo',
    'promotions',
    'prix choc',
  ];

  const hasPromoKeywords = promoKeywords.some((kw) => subject.includes(kw));

  const marketingSender =
    senderEmail.includes('marketing') ||
    senderEmail.includes('newsletter') ||
    senderEmail.includes('promo') ||
    senderEmail.includes('deals') ||
    senderEmail.includes('offers') ||
    senderEmail.includes('campaign') ||
    senderEmail.includes('mailer') ||
    senderEmail.includes('store') ||
    senderEmail.includes('boutique') ||
    senderName.includes('newsletter') ||
    senderName.includes('marketing');

  const isPubOrNewsletter =
    isGmailPromotion ||
    (hasUnsubscribeMarker && (hasPromoKeywords || marketingSender)) ||
    hasPromoKeywords;

  if (isPubOrNewsletter) {
    return {
      category: 'newsletter',
      priority: 'low',
      spamConfidence: 0.1,
      suggestedAction: 'archive',
      actionReason: 'Marketing promotion, commercial offer, or newsletter',
    };
  }

  // 3. AUTOMATED SYSTEM NOTIFICATIONS / TRANSACTIONAL UPDATES
  const isGmailUpdate = labels.includes('CATEGORY_UPDATES');
  const automatedNotificationMarkers = [
    'order confirmation',
    'confirmation de commande',
    'shipping update',
    'votre colis',
    'delivery update',
    'receipt for',
    'reçu de',
    'facture',
    'statement is ready',
    'password reset',
    'réinitialisation de mot de passe',
    'connexion à votre compte',
    'security alert',
    'alerte de sécurité',
    'github notification',
    'jira',
    'gitlab',
    'scheduled maintenance',
  ];

  const isAutomatedSender =
    senderEmail.includes('no-reply') ||
    senderEmail.includes('noreply') ||
    senderEmail.includes('ne-pas-repondre') ||
    senderEmail.includes('notifications@') ||
    senderEmail.includes('alert@');

  const hasNotificationContent = automatedNotificationMarkers.some(
    (kw) => subject.includes(kw) || body.includes(kw)
  );

  if (isGmailSocial || isGmailUpdate || isAutomatedSender || hasNotificationContent) {
    return {
      category: 'notification',
      priority: 'fyi',
      spamConfidence: 0.05,
      suggestedAction: 'archive',
      actionReason: 'Automated receipt, platform alert, or transactional notification',
    };
  }

  // 4. REAL URGENT ACTION (Strictly for personal or direct business correspondence)
  // Must NOT be pub, NOT be notification, and from a human sender.
  const trueUrgentPhrases = [
    'contract signing required',
    'contrat à signer',
    'urgent: please call',
    'urgent : besoin de ton retour',
    'urgent : validation requise',
    'incident en cours',
    'production issue',
    'production down',
    'critical bug',
    'bloquant',
    'action required before',
    'deadline today',
    'avant ce soir',
    'before end of day',
    'urgent sign-off',
  ];

  const isTrueUrgent = trueUrgentPhrases.some((kw) => fullText.includes(kw));

  // 5. REAL DIRECT INQUIRY / NEEDS REPLY
  // Only for direct, genuine communications asking a question or requesting feedback.
  const personalReplyPhrases = [
    'peux-tu me dire',
    'pourrais-tu',
    'qu\'en penses-tu',
    'es-tu disponible',
    'dis-moi si',
    'tiens-moi au courant',
    'merci de me confirmer',
    'en attente de ton retour',
    'fais-moi signe',
    'can you let me know',
    'could you review',
    'would you be able to',
    'what do you think',
    'are you free',
    'let me know if',
    'looking forward to your feedback',
    'please confirm',
    'please review',
    'sign-off',
    'provide your sign-off',
    'merci de valider',
    'validation',
    'send over your thoughts',
  ];

  const hasPersonalQuestion = personalReplyPhrases.some((rp) => fullText.includes(rp));
  const isDirectThreadWithQuestion =
    subject.startsWith('re:') && !isAutomatedSender && body.includes('?');

  const needsReply = hasPersonalQuestion || isDirectThreadWithQuestion;

  if (isTrueUrgent) {
    return {
      category: 'urgent_action',
      priority: 'urgent',
      spamConfidence: 0.02,
      suggestedAction: needsReply ? 'reply' : 'review',
      actionReason: 'Critical personal/business timeline or approval required',
    };
  }

  if (needsReply) {
    return {
      category: 'needs_reply',
      priority: 'action_needed',
      spamConfidence: 0.03,
      suggestedAction: 'reply',
      actionReason: 'Direct personal inquiry awaiting your response',
    };
  }

  // 6. DEFAULT GENERAL CORRESPONDENCE
  return {
    category: 'general',
    priority: 'fyi',
    spamConfidence: 0.04,
    suggestedAction: 'review',
    actionReason: 'General correspondence',
  };
}

/**
 * Builds the morning briefing digest from an email inbox collection.
 */
export function generateMorningDigest(
  emails: EmailMessage[],
  userName?: string,
  now: Date = new Date()
): DigestSummary {
  const activeEmails = emails.filter((e) => e.status === 'inbox');
  const unread = activeEmails.filter((e) => !e.isRead);

  const urgentEmails = activeEmails.filter(
    (e) => e.priority === 'urgent' || e.category === 'urgent_action'
  );
  const replyEmails = activeEmails.filter(
    (e) => e.category === 'needs_reply' || e.suggestedAction === 'reply'
  );
  const spamEmails = activeEmails.filter(
    (e) => e.category === 'spam' || (e.spamConfidence && e.spamConfidence > 0.8)
  );
  const newsletterEmails = activeEmails.filter((e) => e.category === 'newsletter');

  // Estimate time: ~3 mins per reply, ~2.5 mins per urgent, ~30s per newsletter/spam
  const rawMinutes = Math.round(
    urgentEmails.length * 2.5 +
      replyEmails.length * 3 +
      newsletterEmails.length * 0.5 +
      spamEmails.length * 0.5
  );

  const actionableCount =
    urgentEmails.length +
    replyEmails.length +
    spamEmails.length +
    newsletterEmails.length;

  const shortSessionMinutes =
    actionableCount === 0
      ? 0
      : Math.max(2, Math.round(urgentEmails.length * 1 + replyEmails.length * 1));
  const minutesSaved =
    actionableCount === 0 ? 0 : Math.max(0, rawMinutes - shortSessionMinutes);

  const keyHighlights: string[] = [];
  if (urgentEmails.length > 0) {
    keyHighlights.push(
      `${urgentEmails.length} message${urgentEmails.length > 1 ? 's' : ''} urgent${urgentEmails.length > 1 ? 's' : ''} demande${urgentEmails.length > 1 ? 'nt' : ''} votre décision aujourd'hui.`
    );
  }
  if (replyEmails.length > 0) {
    keyHighlights.push(
      `${replyEmails.length} brouillon${replyEmails.length > 1 ? 's' : ''} prêt${replyEmails.length > 1 ? 's' : ''} pour une relecture rapide dans Réponses Express.`
    );
  }
  const junkTotal = spamEmails.length + newsletterEmails.length;
  if (junkTotal > 0) {
    keyHighlights.push(
      `${junkTotal} publicité${junkTotal > 1 ? 's' : ''} et newsletter${junkTotal > 1 ? 's' : ''} prête${junkTotal > 1 ? 's' : ''} à nettoyer en un clic.`
    );
  }
  if (keyHighlights.length === 0) {
    keyHighlights.push('Aucun point en attente, boîte à jour.');
  }

  const actionItems = urgentEmails.slice(0, 5).map((e) => {
    const subjLower = e.subject.toLowerCase();
    return {
      id: `action-${e.id}`,
      emailId: e.id,
      sender: e.senderName || e.senderEmail,
      subject: e.subject,
      deadline:
        subjLower.includes('today') || subjLower.includes("aujourd'hui")
          ? "Aujourd'hui 17h00"
          : 'Action requise',
      description: e.actionReason || e.snippet,
      priority: e.priority,
    };
  });

  const hour = now.getHours();
  const timeOfDay =
    hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir';
  const greeting = userName ? `${timeOfDay} ${userName}` : timeOfDay;

  return {
    greeting,
    totalUnread: unread.length,
    urgentCount: urgentEmails.length,
    needsReplyCount: replyEmails.length,
    spamCount: spamEmails.length,
    newsletterCount: newsletterEmails.length,
    estimatedMinutesToClear: shortSessionMinutes,
    minutesSaved,
    keyHighlights,
    actionItems,
  };
}

/**
 * Generates tailored drafted responses based on email language, context, and selected tone.
 * Serves as an intelligent local fallback and template engine.
 */
export function generateDraftResponse(
  email: EmailMessage,
  tone: 'concise' | 'professional' | 'friendly' | 'custom' = 'concise',
  userSignOff: string = 'Jean'
): string {
  const senderFirstName = email.senderName.split(' ')[0] || 'Bonjour';
  const subjectLower = email.subject.toLowerCase();
  const bodyLower = (email.body || email.snippet || '').toLowerCase();
  const fullLower = `${subjectLower} ${bodyLower}`;
  const name = userSignOff || 'Jean';

  // Detect language (French vs English)
  const isFrench =
    fullLower.includes('bonjour') ||
    fullLower.includes('merci') ||
    fullLower.includes('salut') ||
    fullLower.includes('cordialement') ||
    fullLower.includes('disponible') ||
    fullLower.includes('réunion') ||
    fullLower.includes('déjeuner') ||
    fullLower.includes('peux-tu') ||
    fullLower.includes('pourrais-tu') ||
    fullLower.includes('bonne journée');

  if (isFrench) {
    const greeting = senderFirstName && senderFirstName !== 'Bonjour'
      ? (tone === 'friendly' ? `Salut ${senderFirstName},` : `Bonjour ${senderFirstName},`)
      : 'Bonjour,';

    // 1. Meeting / Rendez-vous / Déjeuner / Disponibilité
    if (
      fullLower.includes('réunion') ||
      fullLower.includes('point') ||
      fullLower.includes('dispo') ||
      fullLower.includes('déjeuner') ||
      fullLower.includes('café') ||
      fullLower.includes('call') ||
      fullLower.includes('créneau')
    ) {
      if (tone === 'concise') {
        return `${greeting}\n\nMerci pour ton message. C'est parfait pour moi, je te confirme ma disponibilité.\n\nBien à toi,\n${name}`;
      }
      if (tone === 'friendly') {
        return `${greeting}\n\nAvec grand plaisir ! C'est noté de mon côté, j'ai hâte qu'on échange là-dessus.\n\nÀ très vite,\n${name}`;
      }
      return `${greeting}\n\nJe vous remercie pour votre proposition. Le créneau me convient parfaitement et je vous confirme ma disponibilité.\n\nBien cordialement,\n${name}`;
    }

    // 2. Validation / Relecture / Avis
    if (
      fullLower.includes('validation') ||
      fullLower.includes('valider') ||
      fullLower.includes('avis') ||
      fullLower.includes('relecture') ||
      fullLower.includes('accord') ||
      fullLower.includes('retour')
    ) {
      if (tone === 'concise') {
        return `${greeting}\n\nJ'ai bien pris connaissance du document. Tout est bon pour moi, tu as mon feu vert.\n\nBien à toi,\n${name}`;
      }
      if (tone === 'friendly') {
        return `${greeting}\n\nSuper travail, c'est très clair ! Tout me paraît impeccable, tu peux avancer sans problème.\n\nBonne continuation,\n${name}`;
      }
      return `${greeting}\n\nJ'ai attentivement examiné votre retour. Les éléments présentés me semblent conformes et vous avez mon entière validation pour la suite.\n\nSincères salutations,\n${name}`;
    }

    // 3. Question / Demande d'information
    if (
      fullLower.includes('peux-tu') ||
      fullLower.includes('pourrais-tu') ||
      fullLower.includes('information') ||
      fullLower.includes('renseignement')
    ) {
      if (tone === 'concise') {
        return `${greeting}\n\nBien reçu. Je vérifie les détails et je reviens vers toi très rapidement avec les éléments demandés.\n\nBien à toi,\n${name}`;
      }
      if (tone === 'friendly') {
        return `${greeting}\n\nMerci pour ton mot ! Je regarde ça de près aujourd'hui et je te tiens informé dans la foulée.\n\nÀ très bientôt,\n${name}`;
      }
      return `${greeting}\n\nJ'accuse bonne réception de votre demande. Je rassemble les informations nécessaires et ne manquerai pas de vous faire un retour dans les meilleurs délais.\n\nBien cordialement,\n${name}`;
    }

    // French fallback
    if (tone === 'concise') {
      return `${greeting}\n\nMerci pour ton message. C'est bien noté de mon côté, je te tiens informé de la suite.\n\nBien à toi,\n${name}`;
    }
    if (tone === 'friendly') {
      return `${greeting}\n\nMerci beaucoup pour ces nouvelles ! Tout est clair pour moi, passe une excellente journée.\n\nBien amicalement,\n${name}`;
    }
    return `${greeting}\n\nJe vous remercie pour votre message. J'ai bien pris note de ces éléments et vous tiendrai informé des prochaines étapes.\n\nRestant à votre disposition,\n${name}`;
  }

  // English drafts
  const greeting = tone === 'friendly' ? `Hey ${senderFirstName}!` : `Hi ${senderFirstName},`;

  if (fullLower.includes('meeting') || fullLower.includes('schedule') || fullLower.includes('calendar') || fullLower.includes('sync')) {
    if (tone === 'concise') {
      return `${greeting}\n\nThanks for reaching out. Yes, that time works well for me. Let's lock it in.\n\nBest,\n${name}`;
    }
    if (tone === 'friendly') {
      return `${greeting}\n\nSounds great, looking forward to catching up then. I'll make sure everything is ready.\n\nCheers,\n${name}`;
    }
    return `Dear ${senderFirstName},\n\nThank you for following up. I confirm that the proposed schedule aligns with my availability. I look forward to our discussion.\n\nSincerely,\n${name}`;
  }

  if (fullLower.includes('approval') || fullLower.includes('sign-off') || fullLower.includes('review')) {
    if (tone === 'concise') {
      return `${greeting}\n\nReviewed and approved. Please proceed with the next steps.\n\nBest,\n${name}`;
    }
    if (tone === 'friendly') {
      return `${greeting}\n\nLooks super solid to me—thanks for putting this together so cleanly. You have my full go-ahead!\n\nBest,\n${name}`;
    }
    return `Dear ${senderFirstName},\n\nI have reviewed the attached documentation and approve the proposed plan. Please proceed accordingly.\n\nBest regards,\n${name}`;
  }

  // General fallback
  if (tone === 'concise') {
    return `${greeting}\n\nThanks for the update. I've noted this and will follow up if anything further is needed.\n\nBest,\n${name}`;
  }
  if (tone === 'friendly') {
    return `${greeting}\n\nThanks so much for keeping me in the loop! All looks good from my side. Hope you have a wonderful rest of your week!\n\nWarmly,\n${name}`;
  }
  return `Hello ${senderFirstName},\n\nThank you for your message. I have reviewed the details provided and will keep you informed of any updates on our end.\n\nBest regards,\n${name}`;
}

/**
 * Executes Act Mode sweep:
 * Automatically flags and moves high-confidence spam and newsletters to trash/archive,
 * prepares pre-drafted replies, and logs the action batch with full undo capability.
 */
export function executeActModeSweep(
  emails: EmailMessage[]
): {
  updatedEmails: EmailMessage[];
  actionRecord: AssistantActionRecord;
  affectedCount: number;
} {
  const trashedIds: string[] = [];
  const updatedEmails = emails.map((email) => {
    if (email.status !== 'inbox') return email;

    // Obvious spam with high confidence (> 0.8) is auto-trashed
    if (email.category === 'spam' || (email.spamConfidence && email.spamConfidence >= 0.8)) {
      trashedIds.push(email.id);
      return {
        ...email,
        status: 'trashed' as const,
        isRead: true,
      };
    }

    return email;
  });

  const record: AssistantActionRecord = {
    id: `act-${Date.now()}`,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    type: 'trash_spam',
    title: `Auto-cleaned ${trashedIds.length} spam message${trashedIds.length === 1 ? '' : 's'}`,
    details: `Moved obvious spam and fraudulent solicitations to Trash safely.`,
    targetEmailIds: trashedIds,
    isUndone: false,
    canUndo: trashedIds.length > 0,
  };

  return {
    updatedEmails,
    actionRecord: record,
    affectedCount: trashedIds.length,
  };
}
