import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Mail, Send, Users, MessageSquare, X, Loader, CheckCircle, AlertCircle } from 'lucide-react';
import { Order } from '../../types';
import { sendBulkEmails, sendSingleEmail, EMAIL_TEMPLATES, EmailTemplate } from '../../services/emailService';
import EmailForm from './EmailForm';
import EmailPreview from './EmailPreview';

interface EmailManagerProps {
  orders: Order[];
  selectedOrders?: string[];
  onClose: () => void;
}

export default function EmailManager({ orders, selectedOrders = [], onClose }: EmailManagerProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<keyof typeof EMAIL_TEMPLATES>('orderConfirmation');
  const [customSubject, setCustomSubject] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [useCustomMessage, setUseCustomMessage] = useState(false);
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [results, setResults] = useState<{ success: number; failed: number; errors: string[] } | null>(null);

  // Filtrer les commandes avec email
  const ordersToSend = selectedOrders.length > 0 
    ? orders.filter(order => selectedOrders.includes(order.id) && order.email)
    : orders.filter(order => order.email);

  const handleSendEmails = async () => {
    if (ordersToSend.length === 0) {
      toast.error('Aucune commande avec email sélectionnée');
      return;
    }

    setSending(true);
    setResults(null);
    setProgress({ current: 0, total: ordersToSend.length });

    try {
      const template: EmailTemplate = useCustomMessage 
        ? { subject: customSubject, message: customMessage }
        : EMAIL_TEMPLATES[selectedTemplate];

      const result = await sendBulkEmails(
        ordersToSend,
        template,
        (current, total) => setProgress({ current, total })
      );

      setResults(result);
      
      if (result.success > 0) {
        toast.success(`${result.success} email(s) envoyé(s) avec succès`);
      }
      
      if (result.failed > 0) {
        toast.error(`${result.failed} email(s) ont échoué`);
      }
    } catch (error: any) {
      toast.error(error.message || 'Erreur lors de l\'envoi des emails');
    } finally {
      setSending(false);
    }
  };

  const handleSendSingleEmail = async (order: Order) => {
    try {
      const template: EmailTemplate = useCustomMessage 
        ? { subject: customSubject, message: customMessage }
        : EMAIL_TEMPLATES[selectedTemplate];

      await sendSingleEmail(order, template, true); // Toujours remplacer les variables
    } catch (error: any) {
      toast.error(error.message || 'Erreur lors de l\'envoi de l\'email');
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          {/* Header */}
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center">
              <Mail className="h-6 w-6 mr-3 text-blue-600" />
              Gestion des Emails
            </h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-500 text-2xl"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          {/* Statistiques */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">{ordersToSend.length}</div>
              <div className="text-sm text-blue-500">Commandes avec email</div>
            </div>
            <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg">
              <div className="text-2xl font-bold text-green-600">
                {selectedOrders.length > 0 ? selectedOrders.length : orders.length}
              </div>
              <div className="text-sm text-green-500">Commandes sélectionnées</div>
            </div>
            <div className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-lg">
              <div className="text-2xl font-bold text-purple-600">
                {orders.filter(o => !o.email).length}
              </div>
              <div className="text-sm text-purple-500">Sans email</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Formulaire */}
            <div>
              <EmailForm
                selectedTemplate={selectedTemplate}
                onTemplateChange={setSelectedTemplate}
                customSubject={customSubject}
                onSubjectChange={setCustomSubject}
                customMessage={customMessage}
                onMessageChange={setCustomMessage}
                useCustomMessage={useCustomMessage}
                onUseCustomChange={setUseCustomMessage}
                disabled={sending}
              />

              {/* Actions */}
              <div className="mt-6 space-y-4">
                <button
                  onClick={handleSendEmails}
                  disabled={sending || ordersToSend.length === 0}
                  className="w-full inline-flex items-center justify-center px-6 py-3 border border-transparent text-base font-medium rounded-lg shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {sending ? (
                    <>
                      <Loader className="animate-spin h-5 w-5 mr-2" />
                      Envoi en cours... ({progress.current}/{progress.total})
                    </>
                  ) : (
                    <>
                      <Send className="h-5 w-5 mr-2" />
                      Envoyer à {ordersToSend.length} client(s)
                    </>
                  )}
                </button>

                {/* Barre de progression */}
                {sending && (
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${(progress.current / progress.total) * 100}%` }}
                    ></div>
                  </div>
                )}

                {/* Résultats */}
                {results && (
                  <div className="bg-gray-50 dark:bg-slate-700 rounded-lg p-4">
                    <h4 className="font-medium text-gray-900 dark:text-white mb-2">Résultats de l'envoi</h4>
                    <div className="space-y-2">
                      <div className="flex items-center text-green-600">
                        <CheckCircle className="h-4 w-4 mr-2" />
                        {results.success} email(s) envoyé(s) avec succès
                      </div>
                      {results.failed > 0 && (
                        <div className="flex items-center text-red-600">
                          <AlertCircle className="h-4 w-4 mr-2" />
                          {results.failed} email(s) ont échoué
                        </div>
                      )}
                      {results.errors.length > 0 && (
                        <details className="mt-2">
                          <summary className="cursor-pointer text-sm text-gray-600 dark:text-gray-400">
                            Voir les erreurs
                          </summary>
                          <div className="mt-2 text-xs text-red-600 space-y-1">
                            {results.errors.map((error, index) => (
                              <div key={index}>• {error}</div>
                            ))}
                          </div>
                        </details>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Aperçu */}
            <div>
              <EmailPreview
                template={useCustomMessage 
                  ? { subject: customSubject, message: customMessage }
                  : EMAIL_TEMPLATES[selectedTemplate]
                }
                sampleOrder={ordersToSend[0]}
              />
            </div>
          </div>

          {/* Liste des commandes */}
          <div className="mt-8">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              Commandes avec email ({ordersToSend.length})
            </h3>
            <div className="max-h-60 overflow-y-auto">
              <div className="space-y-2">
                {ordersToSend.map((order) => (
                  <div
                    key={order.id}
                    className="flex items-center justify-between p-3 bg-gray-50 dark:bg-slate-700 rounded-lg"
                  >
                    <div className="flex-1">
                      <div className="font-medium text-gray-900 dark:text-white">
                        {order.customerName}
                      </div>
                      <div className="text-sm text-gray-500 dark:text-gray-400">
                        {order.email} • {order.invoiceNumber} • {order.totalAmount.toFixed(2)}€
                      </div>
                    </div>
                    <button
                      onClick={() => handleSendSingleEmail(order)}
                      disabled={sending}
                      className="ml-4 p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors disabled:opacity-50"
                      title="Envoyer email individuel"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}