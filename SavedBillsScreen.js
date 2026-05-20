import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert } from 'react-native';
import { getHistoricalLists, deleteHistoricalBill, updateHistoricalBill } from './StorageService';
import AppHeader from './AppHeader';

const SavedBillsScreen = ({ navigation }) => {
  const [savedBills, setSavedBills] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSavedBills();
  }, []);

  const loadSavedBills = async () => {
    try {
      setLoading(true);
      // Get both cleared and printed bills
      const cleared = await getHistoricalLists('cleared_bill');
      const printed = await getHistoricalLists('printed_bill');
      
      // Combine and sort by date (newest first)
      const combined = [...cleared, ...printed].sort((a, b) => {
        return new Date(b.dateTime) - new Date(a.dateTime);
      });
      
      setSavedBills(combined);
    } catch (error) {
      console.error('Failed to load saved bills:', error);
      Alert.alert('Error', 'Failed to load saved bills');
    } finally {
      setLoading(false);
    }
  };

  const handleViewBill = (bill) => {
    navigation.navigate('CustomerBill', { 
      customerBill: bill.bill,
      customerName: bill.customerName,
      total: bill.total,
      billType: bill.type,
      billDateTime: bill.dateTime,
      billId: bill.id,
      onSave: handleSaveBillChanges
    });
  };

  const handleEditBill = (bill) => {
    // Navigate to Calculator with the bill data for editing
    navigation.navigate('Calculator', { 
      bill: bill.bill,
      total: bill.total,
      customerName: bill.customerName,
      fromSavedBill: true,
      savedBillId: bill.id,
      savedBillType: bill.type
    });
  };

  const handleSaveBillChanges = async (billId, billType, updatedBill, updatedTotal) => {
    try {
      // Update the bill in storage
      await updateHistoricalBill(billType, billId, updatedBill, updatedTotal);
      
      // Refresh the list
      loadSavedBills();
      
      return true;
    } catch (error) {
      console.error('Failed to save bill changes:', error);
      Alert.alert('Error', 'Failed to save changes');
      return false;
    }
  };

  const handleDeleteBill = (bill) => {
    Alert.alert(
      'Delete Bill',
      'Are you sure you want to delete this bill?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteHistoricalBill(bill.type, bill.id);
              // Refresh the list
              loadSavedBills();
            } catch (error) {
              console.error('Failed to delete bill:', error);
              Alert.alert('Error', 'Failed to delete bill');
            }
          }
        }
      ]
    );
  };

  const renderItem = ({ item }) => {
    const date = new Date(item.dateTime);
    const formattedDate = date.toLocaleDateString();
    const formattedTime = date.toLocaleTimeString();
    
    return (
      <TouchableOpacity 
        style={styles.billItem}
        onPress={() => handleViewBill(item)}
      >
        <View style={styles.billHeader}>
          <Text style={styles.billCustomer}>{item.customerName || 'No Name'}</Text>
          <Text style={styles.billType}>{item.type === 'printed_bill' ? '🖨️ Printed' : '💾 Saved'}</Text>
        </View>
        
        <View style={styles.billDetails}>
          <Text style={styles.billTotal}>₹{item.total.toFixed(2)}</Text>
          <Text style={styles.billDate}>{formattedDate} {formattedTime}</Text>
        </View>
        
        <View style={styles.billActions}>
          <TouchableOpacity 
            style={[styles.actionButton, styles.editButton]}
            onPress={() => handleEditBill(item)}
          >
            <Text style={styles.actionButtonText}>Edit</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.actionButton, styles.deleteButton]}
            onPress={() => handleDeleteBill(item)}
          >
            <Text style={styles.actionButtonText}>Delete</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <AppHeader 
        title="Saved Bills" 
        onMenuPress={() => navigation.goBack()}
        theme="black"
      />
      
      {loading ? (
        <View style={styles.centered}>
          <Text style={styles.loadingText}>Loading bills...</Text>
        </View>
      ) : savedBills.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>No saved bills found</Text>
        </View>
      ) : (
        <FlatList
          data={savedBills}
          renderItem={renderItem}
          keyExtractor={(item) => `${item.id || item.dateTime}`}
          contentContainerStyle={styles.listContent}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#ffffff',
    fontSize: 18,
  },
  emptyText: {
    color: '#aaaaaa',
    fontSize: 18,
  },
  listContent: {
    padding: 16,
  },
  billItem: {
    backgroundColor: '#121212',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#007BFF',
  },
  billHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  billCustomer: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  billType: {
    fontSize: 14,
    color: '#aaaaaa',
  },
  billDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  billTotal: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#00cc66',
  },
  billDate: {
    fontSize: 14,
    color: '#aaaaaa',
  },
  billActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  actionButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 4,
    marginLeft: 8,
  },
  editButton: {
    backgroundColor: '#0056b3',
  },
  deleteButton: {
    backgroundColor: '#8b0000',
  },
  actionButtonText: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
});

export default SavedBillsScreen;
