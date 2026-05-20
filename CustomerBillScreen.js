import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import AppHeader from './AppHeader';
import { printBill } from './PrintService';
import EditItemModal from './EditItemModal';
import { evaluateExpression } from './CalculatorFunctions';

const CustomerBillScreen = ({ route, navigation }) => {
  // Extract parameters with default values
  const { 
    customerBill = [], 
    customerName = 'No Name', 
    total = 0,
    billType = '',
    billDateTime = '',
    billId = '',
    onSave = null
  } = route.params || {};

  const [bill, setBill] = useState(customerBill);
  const [currentTotal, setCurrentTotal] = useState(total);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  // Handle editing a bill item
  const handleEditItem = (item) => {
    setEditingItem(item);
    setEditModalVisible(true);
  };

  // Save edited bill item
  const handleSaveEditedItem = (itemId, newExpression) => {
    try {
      // Find the item being edited
      const itemIndex = bill.findIndex(item => item.id === itemId);
      if (itemIndex === -1) return;
      
      const item = bill[itemIndex];
      
      // Get the old result value to subtract from the total
      const oldResult = parseFloat(item.result);
      
      // Calculate the new result using the updated expression
      let newResult;
      
      if (item.isProduct) {
        // For product items, try to maintain the format
        const matches = newExpression.match(/^(.*?) x (\d+(\.\d+)?)$/);
        if (matches && matches[1] && matches[2]) {
          const productName = matches[1];
          const quantity = parseFloat(matches[2]);
          const price = item.price || 0;
          newResult = price * quantity;
        } else {
          // If the format doesn't match, try to evaluate the expression
          newResult = evaluateExpression(newExpression);
        }
      } else {
        // For regular calculation items
        newResult = evaluateExpression(newExpression);
      }
      
      // Format to 2 decimal places
      newResult = parseFloat(newResult.toFixed(2));
      
      // Create the updated bill item
      const updatedItem = {
        ...item,
        expression: newExpression,
        result: newResult
      };
      
      // Update the bill with the edited item
      const updatedBill = [...bill];
      updatedBill[itemIndex] = updatedItem;
      
      // Update the total by removing the old result and adding the new one
      const updatedTotal = parseFloat((currentTotal - oldResult + newResult).toFixed(2));
      
      setBill(updatedBill);
      setCurrentTotal(updatedTotal);
      
    } catch (error) {
      console.error('Edit error:', error);
      Alert.alert('Error', 'Invalid expression');
    }
  };

  // Handle print bill
  const handlePrint = async () => {
    await printBill(
      bill, 
      currentTotal, 
      customerName,
      true, // showCalculations
      '',    // storeName
      true,  // showCustomerName
      'Thank you!', // footerText
      true,  // showProductName
      'medium' // fontsize
    );
  };

  // Handle save changes
  const handleSaveChanges = async () => {
    if (onSave && billId && billType) {
      const success = await onSave(billId, billType, bill, currentTotal);
      if (success) {
        Alert.alert('Success', 'Bill changes saved successfully');
      }
    } else {
      Alert.alert('Info', 'This bill cannot be edited.');
    }
  };

  // Format date for display
  const formattedDate = billDateTime ? new Date(billDateTime).toLocaleString() : '';

  return (
    <View style={styles.container}>
      <EditItemModal
        isVisible={editModalVisible}
        onClose={() => setEditModalVisible(false)}
        item={editingItem}
        onSave={handleSaveEditedItem}
      />
      
      <AppHeader 
        title={`Bill: ${customerName || 'No Name'}`} 
        onMenuPress={() => navigation.goBack()}
        theme="black"
      />
      
      <View style={styles.billHeaderContainer}>
        {billType && (
          <Text style={styles.billType}>
            {billType === 'printed_bill' ? '🖨️ Printed Bill' : '💾 Saved Bill'}
          </Text>
        )}
        {formattedDate && (
          <Text style={styles.billDate}>{formattedDate}</Text>
        )}
        <Text style={styles.totalText}>Total: ₹{currentTotal.toFixed(2)}</Text>
      </View>

      <ScrollView style={styles.billContainer}>
        {bill && bill.length > 0 ? (
          bill.map((item, index) => {
            // Handle product items specially
            let displayText = item.expression || `${item.result}`;
            if (item.isProduct && item.expression) {
              const matches = item.expression.match(/^(.*?) x/);
              if (matches && matches[1]) {
                displayText = `${matches[1]} (${item.expression})`;
              }
            }
            
            return (
              <TouchableOpacity 
                key={item.id || index} 
                style={[styles.billItem, item.isProduct && styles.productBillItem]}
                onPress={() => handleEditItem(item)}
              >
                <Text style={styles.billItemExpression}>
                  {index + 1}. {displayText}
                </Text>
                <Text style={styles.billItemResult}>
                  ₹{parseFloat(item.result).toFixed(2)}
                </Text>
              </TouchableOpacity>
            );
          })
        ) : (
          <Text style={styles.emptyBill}>No items in this bill</Text>
        )}
      </ScrollView>

      <View style={styles.buttonContainer}>
        <TouchableOpacity style={styles.button} onPress={handlePrint}>
          <Text style={styles.buttonText}>Print Bill</Text>
        </TouchableOpacity>
        
        {onSave && (
          <TouchableOpacity 
            style={[styles.button, styles.saveButton]} 
            onPress={handleSaveChanges}
          >
            <Text style={styles.buttonText}>Save Changes</Text>
          </TouchableOpacity>
        )}
        
        <TouchableOpacity 
          style={[styles.button, styles.backButton]} 
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.buttonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  billHeaderContainer: {
    backgroundColor: '#111111',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#222222',
  },
  billType: {
    color: '#aaaaaa',
    fontSize: 14,
    marginBottom: 5,
  },
  billDate: {
    color: '#aaaaaa',
    fontSize: 14,
    marginBottom: 10,
  },
  totalText: {
    color: '#00cc66',
    fontSize: 24,
    fontWeight: 'bold',
  },
  billContainer: {
    flex: 1,
    padding: 15,
  },
  billItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#222222',
  },
  productBillItem: {
    backgroundColor: 'rgba(0, 86, 179, 0.15)',
  },
  billItemExpression: {
    color: '#ffffff',
    flex: 1,
    fontSize: 16,
  },
  billItemResult: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  emptyBill: {
    color: '#aaaaaa',
    fontSize: 16,
    textAlign: 'center',
    marginTop: 50,
  },
  buttonContainer: {
    padding: 15,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  button: {
    backgroundColor: '#0056b3',
    padding: 15,
    borderRadius: 5,
    alignItems: 'center',
    flex: 1,
    marginHorizontal: 5,
  },
  saveButton: {
    backgroundColor: '#1c6b33',
  },
  backButton: {
    backgroundColor: '#8b0000',
  },
  buttonText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 16,
  },
});

export default CustomerBillScreen;
