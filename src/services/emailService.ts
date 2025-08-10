import { toast } from 'react-hot-toast';
import { Order } from '../types';
import emailjs from '@emailjs/browser';

// Configuration EmailJS
const EMAIL_CONFIG = {
  SERVICE_ID: import.meta.env.VITE_EMAILJS_SERVICE_ID,
  TEMPLATE_ID: import.meta.env.VITE_EMAILJS_TEMPLATE_ID,
  PUBLIC_KEY: import.meta.env.VITE_EMAILJS_PUBLIC_KEY,
  FROM_NAME: "L'Atelier de Mickael",
  FROM_EMAIL: "contact@latelierdemickael.fr"
};

export interface EmailTemplate {
  subject: string;
  message: string;
}

export const EMAIL_TEMPLATES = {
  orderConfirmation: {
    subject: 'Confirmation de votre commande {{orderNumber}}',
    message: `Bonjour {{customerName}},

Nous avons bien reçu votre commande n°{{orderNumber}} du {{orderDate}}.

Détails de votre commande :
{{productsList}}

Montant total : {{totalAmount}}€
Statut de paiement : {{paymentStatus}}

Nous vous contacterons prochainement pour convenir d'une date de livraison qui vous conviendra.

Merci de votre confiance !

L'équipe de L'Atelier de Mickael
Téléphone : 06-33-26-42-92`
  },
  paymentReminder: {
    subject: 'Rappel de paiement - Commande {{orderNumber}}',
    message: `Bonjour {{customerName}},

Nous vous rappelons que votre commande n°{{orderNumber}} de {{totalAmount}}€ est en attente de paiement.

Détails de votre commande :
{{productsList}}

Pour finaliser votre commande, merci de nous contacter au 06-33-26-42-92.

Cordialement,
L'équipe de L'Atelier de Mickael`
  },
  deliveryReady: {
    subject: 'Votre commande {{orderNumber}} est prête',
    message: `Bonjour {{customerName}},

Bonne nouvelle ! Votre commande n°{{orderNumber}} est prête pour la livraison.

Détails de votre commande :
{{productsList}}

Nous vous contacterons dans les plus brefs délais pour organiser la livraison.

Cordialement,
L'équipe de L'Atelier de Mickael
Téléphone : 06-33-26-42-92`
  }
};

function replaceTemplateVariables(template: string, order: Order): string {
  const productsList = order.products
    .map(p => `- ${p.name} (Réf: ${p.reference})${p.parfumBrand ? ` - ${p.parfumBrand}` : ''}`)
    .join('\n');

  const paymentStatus = order.isPaid 
    ? `Payée (${getPaymentMethodLabel(order.paymentMethod)})`
    : 'En attente de paiement';

  return template
    .replace(/\{\{customerName\}\}/g, order.customerName)
    .replace(/\{\{orderNumber\}\}/g, order.invoiceNumber)
    .replace(/\{\{orderDate\}\}/g, new Date(order.date).toLocaleDateString('fr-FR'))
    .replace(/\{\{productsList\}\}/g, productsList)
    .replace(/\{\{totalAmount\}\}/g, order.totalAmount.toFixed(2))
    .replace(/\{\{paymentStatus\}\}/g, paymentStatus);
}

function getPaymentMethodLabel(method?: string): string {
  switch (method) {
    case 'card': return 'Carte bancaire';
    case 'check': return 'Chèque';
    case 'cash': return 'Espèces';
    case 'transfer': return 'Virement';
    default: return 'Non spécifié';
  }
}

export async function sendSingleEmail(
  order: Order, 
  template: EmailTemplate
): Promise<void> {
  if (!order.email) {
    throw new Error('Aucune adresse email pour ce client');
  }

  if (!EMAIL_CONFIG.SERVICE_ID || !EMAIL_CONFIG.TEMPLATE_ID || !EMAIL_CONFIG.PUBLIC_KEY) {
    throw new Error('Configuration EmailJS manquante. Vérifiez vos variables d\'environnement.');
  }

  try {
    await emailjs.init(EMAIL_CONFIG.PUBLIC_KEY);

    // Remplacer les variables dans le sujet et le message
    const subject = replaceTemplateVariables(template.subject, order);
    const message = replaceTemplateVariables(template.message, order);

    // Template EmailJS simple - utilisez exactement ces noms de variables dans votre template EmailJS
    const templateParams = {
      to_email: order.email,
      to_name: order.customerName,
      from_name: EMAIL_CONFIG.FROM_NAME,
      subject: subject,
      message: message
    };

    console.log('Envoi email avec params:', templateParams);

    const response = await emailjs.send(
      EMAIL_CONFIG.SERVICE_ID,
      EMAIL_CONFIG.TEMPLATE_ID,
      templateParams
    );

    if (response.status === 200) {
      toast.success(`Email envoyé à ${order.customerName}`);
    } else {
      throw new Error('Erreur lors de l\'envoi de l\'email');
    }
  } catch (error: any) {
    console.error('Erreur lors de l\'envoi de l\'email:', error);
    throw new Error(error.message || 'Erreur lors de l\'envoi de l\'email');
  }
}

export async function sendBulkEmails(
  orders: Order[],
  template: EmailTemplate,
  onProgress?: (current: number, total: number) => void
): Promise<{ success: number; failed: number; errors: string[] }> {
  const ordersWithEmail = orders.filter(order => order.email);
  const results = { success: 0, failed: 0, errors: [] as string[] };

  if (ordersWithEmail.length === 0) {
    throw new Error('Aucune commande avec adresse email trouvée');
  }

  toast(`Envoi de ${ordersWithEmail.length} emails en cours...`, {
    icon: 'ℹ️',
    duration: 3000,
  });

  for (let i = 0; i < ordersWithEmail.length; i++) {
    const order = ordersWithEmail[i];
    
    try {
      await sendSingleEmail(order, template);
      results.success++;
      
      // Délai entre les envois pour éviter les limites de taux
      if (i < ordersWithEmail.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    } catch (error: any) {
      results.failed++;
      results.errors.push(`${order.customerName} (${order.email}): ${error.message}`);
    }

    if (onProgress) {
      onProgress(i + 1, ordersWithEmail.length);
    }
  }

  return results;
}

export async function sendOrderConfirmationEmail(order: Order): Promise<void> {
  return sendSingleEmail(order, EMAIL_TEMPLATES.orderConfirmation);
}

export async function sendPaymentReminderEmail(order: Order): Promise<void> {
  return sendSingleEmail(order, EMAIL_TEMPLATES.paymentReminder);
}

export async function sendDeliveryReadyEmail(order: Order): Promise<void> {
  return sendSingleEmail(order, EMAIL_TEMPLATES.deliveryReady);
}