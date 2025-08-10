import React, { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import { User, Mail, Phone, MapPin, Calendar, BarChart3, Download, Star, Archive } from 'lucide-react';
import { Order } from '../types';

interface ClientStats {
  name: string;
  email?: string;
  phone?: string;
  address: string;
  totalOrders: number;
  totalSpent: number;
  lastOrderDate: string;
  averageOrderValue: number;
  isPaidPercentage: number;
}

interface ClientManagerProps {
  orders: Order[];
}

export default function ClientManager({ orders }: ClientManagerProps) {
  const [clientStats, setClientStats] = useState<ClientStats[]>([]);
  const [sortBy, setSortBy] = useState<'totalSpent' | 'totalOrders' | 'lastOrder'>('totalSpent');
  const [filterVIP, setFilterVIP] = useState(false);

  useEffect(() => {
    calculateClientStats();
  }, [orders]);

  const calculateClientStats = () => {
    const clientMap = new Map<string, ClientStats>();

    orders.forEach(order => {
      const key = order.customerName.toLowerCase();
      
      if (!clientMap.has(key)) {
        clientMap.set(key, {
          name: order.customerName,
          email: order.email,
          phone: order.phone,
          address: order.address,
          totalOrders: 0,
          totalSpent: 0,
          lastOrderDate: order.date,
          averageOrderValue: 0,
          isPaidPercentage: 0
        });
      }

      const client = clientMap.get(key)!;
      client.totalOrders++;
      client.totalSpent += order.totalAmount;
      
      if (new Date(order.date) > new Date(client.lastOrderDate)) {
        client.lastOrderDate = order.date;
      }
    });

    // Calculer les moyennes et pourcentages
    clientMap.forEach((client, key) => {
      const clientOrders = orders.filter(o => o.customerName.toLowerCase() === key);
      client.averageOrderValue = client.totalSpent / client.totalOrders;
      client.isPaidPercentage = (clientOrders.filter(o => o.isPaid).length / clientOrders.length) * 100;
    });

    let stats = Array.from(clientMap.values());

    // Tri
    stats.sort((a, b) => {
      switch (sortBy) {
        case 'totalSpent':
          return b.totalSpent - a.totalSpent;
        case 'totalOrders':
          return b.totalOrders - a.totalOrders;
        case 'lastOrder':
          return new Date(b.lastOrderDate).getTime() - new Date(a.lastOrderDate).getTime();
        default:
          return 0;
      }
    });

    // Filtre VIP (plus de 200€ dépensés)
    if (filterVIP) {
      stats = stats.filter(client => client.totalSpent >= 200);
    }

    setClientStats(stats);
  };

  const exportClients = () => {
    const csv = [
      'Nom,Email,Téléphone,Adresse,Commandes,Total dépensé,Panier moyen,% Payé,Dernière commande',
      ...clientStats.map(client => 
        `"${client.name}","${client.email || ''}","${client.phone || ''}","${client.address}",${client.totalOrders},${client.totalSpent.toFixed(2)},${client.averageOrderValue.toFixed(2)},${client.isPaidPercentage.toFixed(1)},${client.lastOrderDate}`
      )
    ].join('\n');
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'clients-stats.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Données clients exportées !');
  };

  const getClientBadge = (client: ClientStats) => {
    if (client.totalSpent >= 500) return { label: 'VIP Gold', color: 'bg-yellow-100 text-yellow-800' };
    if (client.totalSpent >= 200) return { label: 'VIP', color: 'bg-purple-100 text-purple-800' };
    if (client.totalOrders >= 5) return { label: 'Fidèle', color: 'bg-blue-100 text-blue-800' };
    return { label: 'Standard', color: 'bg-gray-100 text-gray-800' };
  };

  return (
    <div className="bg-white dark:bg-slate-800 rounded-lg shadow-lg p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center">
          <User className="h-6 w-6 mr-3 text-teal-600" />
          Gestion Clients ({clientStats.length})
        </h2>
        <div className="flex space-x-2">
          <button
            onClick={exportClients}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
          >
            <Download className="h-4 w-4 mr-2 inline" />
            Exporter
          </button>
        </div>
      </div>

      {/* Filtres et tri */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as any)}
          className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 dark:bg-slate-700 dark:text-white"
        >
          <option value="totalSpent">Trier par montant dépensé</option>
          <option value="totalOrders">Trier par nombre de commandes</option>
          <option value="lastOrder">Trier par dernière commande</option>
        </select>
        
        <label className="flex items-center space-x-2">
          <input
            type="checkbox"
            checked={filterVIP}
            onChange={(e) => setFilterVIP(e.target.checked)}
            className="rounded border-gray-300 text-teal-600 focus:ring-teal-500"
          />
          <span className="text-sm text-gray-700 dark:text-gray-300">Clients VIP uniquement (200€+)</span>
        </label>
      </div>

      {/* Stats rapides */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-teal-50 dark:bg-teal-900/20 p-4 rounded-lg">
          <div className="text-2xl font-bold text-teal-600">{clientStats.length}</div>
          <div className="text-sm text-teal-500">Clients total</div>
        </div>
        <div className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-lg">
          <div className="text-2xl font-bold text-purple-600">
            {clientStats.filter(c => c.totalSpent >= 200).length}
          </div>
          <div className="text-sm text-purple-500">Clients VIP</div>
        </div>
        <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
          <div className="text-2xl font-bold text-blue-600">
            {clientStats.length > 0 ? (clientStats.reduce((sum, c) => sum + c.totalSpent, 0) / clientStats.length).toFixed(0) : 0}€
          </div>
          <div className="text-sm text-blue-500">Dépense moyenne</div>
        </div>
        <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg">
          <div className="text-2xl font-bold text-green-600">
            {clientStats.length > 0 ? (clientStats.reduce((sum, c) => sum + c.totalOrders, 0) / clientStats.length).toFixed(1) : 0}
          </div>
          <div className="text-sm text-green-500">Commandes/client</div>
        </div>
      </div>

      {/* Liste des clients */}
      <div className="space-y-4">
        {clientStats.map((client, index) => {
          const badge = getClientBadge(client);
          return (
            <div
              key={index}
              className="flex items-center justify-between p-4 bg-gray-50 dark:bg-slate-700 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-600 transition-colors"
            >
              <div className="flex-1">
                <div className="flex items-center space-x-3 mb-2">
                  <h4 className="font-medium text-gray-900 dark:text-white">
                    {client.name}
                  </h4>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${badge.color}`}>
                    {badge.label}
                  </span>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2 text-sm text-gray-500 dark:text-gray-400">
                  {client.email && (
                    <div className="flex items-center">
                      <Mail className="h-4 w-4 mr-1" />
                      {client.email}
                    </div>
                  )}
                  {client.phone && (
                    <div className="flex items-center">
                      <Phone className="h-4 w-4 mr-1" />
                      {client.phone}
                    </div>
                  )}
                  <div className="flex items-center">
                    <BarChart3 className="h-4 w-4 mr-1" />
                    {client.totalOrders} commandes
                  </div>
                  <div className="flex items-center">
                    <Calendar className="h-4 w-4 mr-1" />
                    {new Date(client.lastOrderDate).toLocaleDateString()}
                  </div>
                </div>
              </div>
              
              <div className="text-right">
                <div className="text-lg font-bold text-gray-900 dark:text-white">
                  {client.totalSpent.toFixed(2)}€
                </div>
                <div className="text-sm text-gray-500 dark:text-gray-400">
                  Moy: {client.averageOrderValue.toFixed(2)}€
                </div>
                <div className="text-xs text-gray-400">
                  {client.isPaidPercentage.toFixed(0)}% payé
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {clientStats.length === 0 && (
        <div className="text-center py-8 text-gray-500 dark:text-gray-400">
          <User className="mx-auto h-12 w-12 mb-4 opacity-50" />
          <p>Aucun client trouvé</p>
        </div>
      )}
    </div>
  );
}