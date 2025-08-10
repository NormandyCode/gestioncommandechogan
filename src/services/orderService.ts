import { supabase } from '../db/config';
import { Order, PaymentMethod } from '../types';

export async function saveOrder(order: Order): Promise<void> {
  try {
    // Create client without user_id
    const { data: client, error: clientError } = await supabase
      .from('clients')
      .insert({ 
        nom_complet: order.customerName,
        adresse: order.address,
        email: order.email || null,
        telephone: order.phone || null
      })
      .select('id')
      .single();

    if (clientError) throw clientError;

    // Create order without user_id
    const { data: newOrder, error: orderError } = await supabase
      .from('commandes')
      .insert({
        client_id: client.id,
        numero_facture: order.invoiceNumber,
        montant_total: order.totalAmount,
        date_creation: order.date,
        is_paid: order.isPaid,
        payment_method: order.paymentMethod,
        status: order.status || 'ordered'
      })
      .select('id')
      .single();

    if (orderError) throw orderError;

    // Process products
    for (const product of order.products) {
      // Try to get existing product first
      const { data: existingProduct, error: productQueryError } = await supabase
        .from('produits')
        .select('id')
        .eq('reference', product.reference)
        .maybeSingle();

      if (productQueryError) throw productQueryError;

      let productId;
      if (!existingProduct) {
        const { data: newProduct, error: productInsertError } = await supabase
          .from('produits')
          .insert({ 
            nom: product.name, 
            reference: product.reference,
            parfum_brand: product.parfumBrand || null
          })
          .select('id')
          .single();

        if (productInsertError) throw productInsertError;
        productId = newProduct.id;
      } else {
        productId = existingProduct.id;
      }

      const { error: linkError } = await supabase
        .from('commande_produits')
        .insert({
          commande_id: newOrder.id,
          produit_id: productId
        });

      if (linkError) throw linkError;
    }

  } catch (error) {
    console.error('Erreur lors de l\'enregistrement:', error);
    throw error;
  }
}

export async function getOrders(): Promise<Order[]> {
  try {
    const { data, error } = await supabase
      .from('commandes')
      .select(`
        id,
        status,
        clients (
          nom_complet,
          adresse,
          email,
          telephone
        ),
        numero_facture,
        montant_total,
        date_creation,
        is_paid,
        payment_method,
        commande_produits (
          produits (nom, reference, parfum_brand)
        )
      `)
      .order('date_creation', { ascending: false });

    if (error) throw error;

    if (!data) return [];

    return data.map(order => ({
      id: order.id,
      customerName: order.clients.nom_complet,
      address: order.clients.adresse,
      email: order.clients.email || undefined,
      phone: order.clients.telephone || undefined,
      products: order.commande_produits.map(cp => ({
        name: cp.produits.nom,
        reference: cp.produits.reference,
        parfumBrand: cp.produits.parfum_brand || undefined
      })),
      invoiceNumber: order.numero_facture,
      totalAmount: Number(order.montant_total),
      date: order.date_creation,
      isPaid: order.is_paid,
      paymentMethod: order.payment_method,
      status: (order.status as any) || 'ordered'
    }));
  } catch (error: any) {
    console.error('Erreur lors du chargement:', error);
    throw error;
  }
}

export async function deleteOrder(id: string): Promise<void> {
  try {
    const { error } = await supabase
      .from('commandes')
      .delete()
      .eq('id', id);

    if (error) throw error;
  } catch (error: any) {
    console.error('Erreur lors de la suppression:', error);
    throw error;
  }
}

export async function updateOrder(order: Order): Promise<void> {
  try {
    console.log('🔄 Début de la mise à jour de la commande:', order.id, order);
    
    // Get the current order data including client_id
    const { data: orderData, error: orderQueryError } = await supabase
      .from('commandes')
      .select(`
        client_id,
        clients (
          id,
          nom_complet,
          adresse,
          email,
          telephone
        )
      `)
      .eq('id', order.id)
      .single();

    console.log('📋 Données actuelles de la commande:', orderData);
    if (orderQueryError) throw orderQueryError;
    if (!orderData) throw new Error('Commande introuvable');

    // Update client information only if it has changed
    const currentClient = orderData.clients;
    const clientNeedsUpdate = 
      currentClient.nom_complet !== order.customerName ||
      currentClient.adresse !== order.address ||
      currentClient.email !== (order.email || null) ||
      currentClient.telephone !== (order.phone || null);

    console.log('👤 Client needs update:', clientNeedsUpdate);
    
    if (clientNeedsUpdate) {
      console.log('👤 Mise à jour du client:', orderData.client_id);
      const { error: clientError } = await supabase
        .from('clients')
        .update({
          nom_complet: order.customerName,
          adresse: order.address,
          email: order.email || null,
          telephone: order.phone || null
        })
        .eq('id', orderData.client_id);

      console.log('👤 Résultat mise à jour client:', clientError ? 'ERREUR' : 'OK');
      if (clientError) {
        console.error('Erreur client:', clientError);
        throw clientError;
      }
    }

    // Update order information
    console.log('📦 Mise à jour de la commande...');
    const { error: clientError } = await supabase
      .from('commandes')
      .update({
        numero_facture: order.invoiceNumber,
        montant_total: order.totalAmount,
        date_creation: order.date,
        is_paid: order.isPaid,
        payment_method: order.paymentMethod,
        status: order.status
      })
      .eq('id', order.id);

    console.log('📦 Résultat mise à jour commande:', clientError ? 'ERREUR' : 'OK');
    if (clientError) {
      console.error('Erreur commande:', clientError);
      throw clientError;
    }

    // Get current products for this order
    const { data: currentProducts, error: currentProductsError } = await supabase
      .from('commande_produits')
      .select(`
        produits (
          id,
          nom,
          reference,
          parfum_brand
        )
      `)
      .eq('commande_id', order.id);

    console.log('🔍 Produits actuels:', currentProducts);
    if (currentProductsError) throw currentProductsError;

    // Check if products have changed
    const currentProductsData = currentProducts?.map(cp => ({
      nom: cp.produits.nom,
      reference: cp.produits.reference,
      parfum_brand: cp.produits.parfum_brand
    })) || [];

    const productsChanged = JSON.stringify(currentProductsData) !== JSON.stringify(
      order.products.map(p => ({
        nom: p.name,
        reference: p.reference,
        parfum_brand: p.parfumBrand || null
      }))
    );

    console.log('🔄 Produits ont changé:', productsChanged);

    if (productsChanged) {
      // Delete existing product associations
      console.log('🗑️ Suppression des anciens produits...');
      const { error: deleteError } = await supabase
        .from('commande_produits')
        .delete()
        .eq('commande_id', order.id);

      console.log('🗑️ Résultat suppression produits:', deleteError ? 'ERREUR' : 'OK');
      if (deleteError) {
        console.error('Erreur suppression:', deleteError);
        throw deleteError;
      }

      // Add updated products
      console.log('➕ Ajout des nouveaux produits:', order.products.length);
      for (const product of order.products) {
        console.log('🔍 Traitement du produit:', product.reference);
        
        // Try to get existing product first
        const { data: existingProduct, error: productQueryError } = await supabase
          .from('produits')
          .select('id')
          .eq('reference', product.reference)
          .maybeSingle();

        if (productQueryError) {
          console.error('Erreur recherche produit:', productQueryError);
          throw productQueryError;
        }

        let productId;
        if (!existingProduct) {
          console.log('➕ Création nouveau produit:', product.name);
          // Create new product
          const { data: newProduct, error: productInsertError } = await supabase
            .from('produits')
            .insert({
              nom: product.name,
              reference: product.reference,
              parfum_brand: product.parfumBrand || null
            })
            .select('id')
            .single();

          if (productInsertError) {
            console.error('Erreur création produit:', productInsertError);
            throw productInsertError;
          }
          productId = newProduct.id;
        } else {
          console.log('🔄 Mise à jour produit existant:', existingProduct.id);
          // Update existing product
          const { error: productUpdateError } = await supabase
            .from('produits')
            .update({
              nom: product.name,
              parfum_brand: product.parfumBrand || null
            })
            .eq('id', existingProduct.id);

          if (productUpdateError) {
            console.error('Erreur mise à jour produit:', productUpdateError);
            throw productUpdateError;
          }
          productId = existingProduct.id;
        }

        console.log('🔗 Liaison produit-commande:', { commande_id: order.id, produit_id: productId });
        // Link product to order
        const { error: linkError } = await supabase
          .from('commande_produits')
          .insert({
            commande_id: order.id,
            produit_id: productId
          });

        console.log('🔗 Résultat liaison:', linkError ? 'ERREUR' : 'OK');
        if (linkError) {
          console.error('Erreur liaison:', linkError);
          throw linkError;
        }
      }
    }

    console.log('✅ Mise à jour terminée avec succès');
    
    // Verify the update by fetching the updated order
    const { data: updatedOrder, error: verifyError } = await supabase
      .from('commandes')
      .select(`
        *,
        clients (*),
        commande_produits (
          produits (*)
        )
      `)
      .eq('id', order.id)
      .single();
    
    console.log('🔍 Vérification - commande mise à jour:', updatedOrder);
    if (verifyError) {
      console.error('Erreur vérification:', verifyError);
    }
    
  } catch (error) {
    console.error('❌ Erreur lors de la mise à jour:', error);
    throw error;
  }
}

export async function updateOrderPaymentStatus(
  id: string,
  isPaid: boolean,
  paymentMethod: PaymentMethod
): Promise<void> {
  try {
    const { error } = await supabase
      .from('commandes')
      .update({
        is_paid: isPaid,
        payment_method: paymentMethod
      })
      .eq('id', id);

    if (error) throw error;
  } catch (error: any) {
    console.error('Erreur lors de la mise à jour:', error);
    throw error;
  }
}

export async function updateOrderStatus(
  id: string,
  status: 'ordered' | 'preparing' | 'delivered'
): Promise<void> {
  try {
    const { error } = await supabase
      .from('commandes')
      .update({ status })
      .eq('id', id);

    if (error) throw error;
  } catch (error: any) {
    console.error('Erreur lors de la mise à jour du statut:', error);
    throw error;
  }
}