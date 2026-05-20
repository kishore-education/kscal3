import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert, PanResponder, TextInput } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import * as KeepAwake from 'expo-keep-awake';
import AppHeader from './AppHeader';
import CustomerListScreen from './CustomerListScreen';
import CustomerBillScreen from './CustomerBillScreen';
import ProductScreen from './ProductScreen';
import NumericKeypad from './NumericKeypad'; // Import our new component

// Import our extracted functionality
import { printBill } from './PrintService';
import { evaluateExpression, createBillItem, updateTotal, sendBillToBackend } from './CalculatorFunctions';
import MenuModal from './MenuModal';
import CustomerNameModal from './CustomerNameModal';
import { loadSettings, updateSetting } from './SettingsStorage';
import { saveCurrentBill, loadCurrentBill, saveCurrentListInCalculator } from './CustomerStorage';

// Import main functions
import {
  handleCalculateFn,
  handleClearFn,
  handleUndoFn,
  handleNameSubmitFn,
  handleReadyCashFn,
  handleSkipFn,
  handleToggleCalculationsFn,
  handleToggleCustomerNameFn,
  handleUpdateStoreNameFn,
  handleUpdateFooterTextFn,
} from './MainFunctions';

// Import the saveToHistoricalLists function from StorageService
import { saveToHistoricalLists, initStorage } from './StorageService';
import SavedBillsScreen from './SavedBillsScreen'; // Import the new screen
import EditItemModal from './EditItemModal'; // Import the new EditItemModal component

// CalculatorScreen Component
const CalculatorScreen = ({ route, navigation }) => {
  const { mobileNumber } = route.params || {};
  const [input, setInput] = useState('');
  const [result, setResult] = useState('0');
  const [bill, setBill] = useState([]);
  const [clearedBill, setClearedBill] = useState([]);
  const [total, setTotal] = useState(0);
  const [customerName, setCustomerName] = useState('');
  const [previousCustomerName, setPreviousCustomerName] = useState('');
  const [previousBill, setPreviousBill] = useState([]);
  const [previousTotal, setPreviousTotal] = useState(0);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [customerList, setCustomerList] = useState([]);
  const [showCalculationsInPrint, setShowCalculationsInPrint] = useState(true);
  const [isMenuModalVisible, setIsMenuModalVisible] = useState(false);
  const [storeName, setStoreName] = useState('');
  const [showCustomerNameInPrint, setShowCustomerNameInPrint] = useState(true);
  const [footerText, setFooterText] = useState('Thank you!');
  const [showProductNameInPrint, setShowProductNameInPrint] = useState(true);
  const [roundOffCalculations, setRoundOffCalculations] = useState(false);
  const [showAddProductButton, setShowAddProductButton] = useState(true);
  const [isPrinted, setIsPrinted] = useState(false);
  const [printFontSize, setPrintFontSize] = useState('medium');
  const [showKeyboard, setShowKeyboard] = useState(true); // Add this line
  const scrollViewRef = useRef();

  // Add state for edit modal
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  // Setup pan responder for swipe detection - removing swipe left detection
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderRelease: (evt, gestureState) => {
        // Removed the swipe left detection code
        // We're keeping the structure in case we want to add different gestures later
      },
    })
  ).current;

  // Load saved settings, customer list, and current bill when app starts
  useEffect(() => {
    const loadSavedData = async () => {
      // Load settings
      const settings = await loadSettings();
      setShowCalculationsInPrint(settings.showCalculationsInPrint);
      setShowCustomerNameInPrint(settings.showCustomerNameInPrint);
      setShowProductNameInPrint(settings.showProductNameInPrint);
      setRoundOffCalculations(settings.roundOffCalculations);
      setShowAddProductButton(settings.showAddProductButton);
      setStoreName(settings.storeName);
      setFooterText(settings.footerText || 'Thank you!');
      setPrintFontSize(settings.printFontSize || 'medium');
      setShowKeyboard(settings.showKeyboard !== false); // Default to true if not set
      
      // Load current bill data
      const savedBillData = await loadCurrentBill();
      if (savedBillData) {
        setBill(savedBillData.bill || []);
        setTotal(savedBillData.total || 0);
        setCustomerName(savedBillData.customerName || '');
        if (savedBillData.customerName) {
          setIsModalVisible(false); // Don't show name modal if we have a saved customer name
        }
      }
    };
    
    loadSavedData();
  }, []);

  // Initialize storage when app starts
  useEffect(() => {
    const initApp = async () => {
      await initStorage();
    };
    
    initApp();
  }, []);

  // Save settings when they change
  const handleToggleCalculations = () => {
    handleToggleCalculationsFn(showCalculationsInPrint, setShowCalculationsInPrint);
  };

  const handleToggleCustomerName = () => {
    handleToggleCustomerNameFn(showCustomerNameInPrint, setShowCustomerNameInPrint);
  };

  const handleUpdateStoreName = (name) => {
    handleUpdateStoreNameFn(name, setStoreName);
  };

  const handleUpdateFooterText = (text) => {
    handleUpdateFooterTextFn(text, setFooterText);
  };

  const handleToggleProductName = () => {
    const newValue = !showProductNameInPrint;
    setShowProductNameInPrint(newValue);
    updateSetting('showProductNameInPrint', newValue);
  };

  const handleToggleRoundOff = () => {
    const newValue = !roundOffCalculations;
    console.log('Toggling roundOffCalculations to:', newValue); // Debug log
    setRoundOffCalculations(newValue);
    updateSetting('roundOffCalculations', newValue);
  };

  const handleToggleShowAddProductButton = () => {
    const newValue = !showAddProductButton;
    setShowAddProductButton(newValue);
    updateSetting('showAddProductButton', newValue);
  };

  const handleSetPrintFontSize = (size) => {
    setPrintFontSize(size);
    updateSetting('printFontSize', size);
  };

  // Add this with other toggle functions
  const handleToggleShowKeyboard = () => {
    const newValue = !showKeyboard;
    setShowKeyboard(newValue);
    updateSetting('showKeyboard', newValue); // Save the setting
  };

  useEffect(() => {
    if (route.params?.action === 'clearAllCustomers') {
      setCustomerList([]);
    }
    if (route.params?.bill) {
      setBill(route.params.bill);
      setTotal(route.params.total);
      setCustomerName(route.params.customerName);
      setIsModalVisible(false);
    }
  }, [route.params?.action, route.params?.bill]);

  // Save customer list when it changes
  useEffect(() => {
    if (customerList.length > 0) {
      // saveCustomerList(customerList); // Removed call to saveCustomerList
    }
  }, [customerList]);

  // Save current bill data when it changes
  useEffect(() => {
    const currentBillData = {
      bill,
      total,
      customerName
    };
    saveCurrentBill(currentBillData);
    
    // Also save the current list in calculator to SQLiteCloud
    saveCurrentListInCalculator(bill);
  }, [bill, total, customerName]);

  const handleCalculate = async () => {
    console.log('Round off setting:', roundOffCalculations); // Debug log
    await handleCalculateFn(
      input,
      evaluateExpression,
      createBillItem,
      updateTotal,
      bill,
      setInput,
      setResult,
      setBill,
      setTotal,
      mobileNumber,
      scrollViewRef,
      roundOffCalculations // Pass the round off setting to the calculation function
    );
  };

  const handleClear = () => {
    if (bill.length === 0) return; // Don't do anything if bill is empty
    
    // Store the current bill before clearing
    setClearedBill(bill);
    
    // Create date-time string for bill name with more precise timestamp
    const now = new Date();
    const dateTime = now.toLocaleString();
    const timestamp = now.getTime(); // Add a unique timestamp for the ID
    
    // Save the bill with date and time at the beginning of the list
    const newCustomer = { 
      id: `bill_${timestamp}`, // Add a unique ID for the bill
      name: dateTime, 
      bill, 
      dateTime, 
      total,
      customerName: customerName || 'No Name' // Save customer name if available
    };
    
    // Add to the beginning and limit to 10 entries
    setCustomerList((prevList) => {
      const updatedList = [newCustomer, ...prevList];
      return updatedList.slice(0, 10); // Keep only the last 10 bills
    });
    
    // Save this bill to historical lists in database with timestamp
    saveToHistoricalLists('cleared_bill', bill, customerName || 'No Name', total, dateTime, timestamp);
    
    // Clear the bill and reset
    setInput('');
    setResult('0');
    setBill([]);
    setTotal(0);
    setIsPrinted(false); // Reset print status
    
    // Reset product visibility in the product screen
    navigation.setParams({ showAllProducts: true });
    
    // Show feedback to user
    Alert.alert('Saved', 'Bill saved with timestamp');
    
    // Save the empty state
    setTimeout(() => {
      saveCurrentBill({ bill: [], total: 0, customerName: '' });
    }, 100);
  };

  const handleAddCustomer = () => {
    if (bill.length === 0) {
      Alert.alert('Error', 'Cannot add empty bill');
      return;
    }
    
    // Show the customer name modal
    setIsModalVisible(true);
  };
    
  const handleSymbolPress = (symbol) => {
    setInput((prevInput) => prevInput + symbol);
  };

  const handleUndo = () => {
    handleUndoFn(
      input,
      bill,
      clearedBill,
      previousCustomerName,
      previousBill,
      previousTotal,
      setInput,
      setResult,
      setBill,
      setClearedBill,
      setCustomerName,
      setTotal,
    );
  };

  const handleNameSubmit = async () => {
    handleNameSubmitFn(
      customerName,
      bill,
      total,
      previousCustomerName,
      previousBill,
      previousTotal,
      setCustomerList,
      setIsModalVisible,
      setPreviousCustomerName,
      setPreviousBill,
      setPreviousTotal
    );
  };

  const handleReadyCash = () => {
    handleReadyCashFn(bill, total, setCustomerList, setIsModalVisible);
  };

  const handleSkip = () => {
    handleSkipFn(bill, total, setCustomerList, setIsModalVisible);
  };

  const handleViewCustomerList = () => {
    setIsMenuModalVisible(false);
    navigation.navigate('CustomerList', { customerList });
  };

  const handleViewSavedBills = () => {
    setIsMenuModalVisible(false);
    navigation.navigate('SavedBills');
  };

  const handleDeleteCustomer = (customerName) => {
    setCustomerList((prevList) => prevList.filter((customer) => customer.name !== customerName));
  };

  const handleMenuPress = () => {
    setIsMenuModalVisible(true);
  };

  const handlePrint = async () => {
    const now = new Date();
    const dateTime = now.toLocaleString();
    const timestamp = now.getTime(); // Add a unique timestamp for the ID
    
    const success = await printBill(
      bill, 
      total, 
      customerName, 
      showCalculationsInPrint, 
      storeName, 
      showCustomerNameInPrint, 
      footerText, 
      showProductNameInPrint,
      printFontSize
    );
    
    if (success) {
      setIsPrinted(true);
      
      // Save the printed bill to historical lists with timestamp
      saveToHistoricalLists('printed_bill', bill, customerName || 'No Name', total, dateTime, timestamp);

      // Automatically clear after printing
      handleClear();
    }
  };

  const handleAddProduct = () => {
    // Navigate to Products screen with current bill data
    navigation.navigate('Products', {
      bill,
      total,
      customerName,
      addProductMode: true,
      roundOffCalculations: roundOffCalculations, // Pass the round-off setting to ProductScreen
      focusSearch: true // Add this parameter to indicate search should be focused
    });
  };

  const handleDeleteItem = (itemId) => {
    // Find the item to be deleted to get its result value
    const itemToDelete = bill.find(item => item.id === itemId);
    if (!itemToDelete) return;
    
    // Update the bill by filtering out the deleted item
    setBill(prevBill => prevBill.filter(item => item.id !== itemId));
    
    // Update the total by subtracting the deleted item's result
    setTotal(prevTotal => {
      const updatedTotal = parseFloat(prevTotal) - parseFloat(itemToDelete.result);
      return Math.max(0, parseFloat(updatedTotal.toFixed(2))); // Ensure total doesn't go negative
    });
  };

  // Handle numeric keypad input
  const handleKeyPress = (key) => {
    if (key === 'backspace') {
      setInput(prevInput => prevInput.slice(0, -1));
      return;
    }
    if (key === '+') {
      handleCalculate();
      return;
    }
    if (key === 'Enter') {
      handlePrint();
      return;
    }
    setInput(prevInput => prevInput + key);
  };

  // Function to handle editing a bill item
  const handleEditItem = (item) => {
    setEditingItem(item);
    setEditModalVisible(true);
  };

  // Function to save edited bill item
  const handleSaveEditedItem = async (itemId, newExpression) => {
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
        // For product items, preserve the product info and update the expression
        // Assume format is "Product x Quantity"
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
      
      // Apply rounding if enabled
      if (roundOffCalculations) {
        newResult = Math.ceil(newResult);
      } else {
        newResult = parseFloat(newResult.toFixed(2));
      }
      
      // Create the updated bill item
      const updatedItem = {
        ...item,
        expression: newExpression,
        result: newResult
      };
      
      // Update the bill with the edited item
      const updatedBill = [...bill];
      updatedBill[itemIndex] = updatedItem;
      setBill(updatedBill);
      
      // Update the total by removing the old result and adding the new one
      setTotal(prevTotal => {
        const numericTotal = typeof prevTotal === 'number' ? prevTotal : parseFloat(prevTotal) || 0;
        const updatedTotal = numericTotal - oldResult + newResult;
        return parseFloat(updatedTotal.toFixed(2));
      });
      
      // Save the updated bill asynchronously
      await saveCurrentBill({
        bill: updatedBill,
        total: parseFloat((total - oldResult + newResult).toFixed(2)),
        customerName
      });
      
    } catch (error) {
      console.error('Edit error:', error);
      Alert.alert('Error', 'Invalid expression');
    }
  };

  return (
    <View 
      style={styles.container} // Add the pan responder
      {...panResponder.panHandlers} // Add the pan responder
    >
      <CustomerNameModal 
        isVisible={isModalVisible} 
        customerName={customerName}
        onChangeText={setCustomerName}
        onSubmit={handleNameSubmit}
        onReadyCash={handleReadyCash}
        onSkip={handleSkip}
        onClose={() => setIsModalVisible(false)}
      />
      
      <MenuModal 
        isVisible={isMenuModalVisible}
        onClose={() => setIsMenuModalVisible(false)}
        onViewCustomerList={handleViewCustomerList}
        onViewSavedBills={handleViewSavedBills}
        showCalculationsInPrint={showCalculationsInPrint}
        toggleCalculationsInPrint={handleToggleCalculations}
        showCustomerNameInPrint={showCustomerNameInPrint}
        toggleCustomerNameInPrint={handleToggleCustomerName}
        showProductNameInPrint={showProductNameInPrint}
        toggleProductNameInPrint={handleToggleProductName}
        roundOffCalculations={roundOffCalculations}
        toggleRoundOffCalculations={handleToggleRoundOff}
        showAddProductButton={showAddProductButton}
        toggleShowAddProductButton={handleToggleShowAddProductButton}
        showKeyboard={showKeyboard}
        toggleShowKeyboard={handleToggleShowKeyboard}
        storeName={storeName}
        setStoreName={handleUpdateStoreName}
        footerText={footerText}
        setFooterText={handleUpdateFooterText}
        printFontSize={printFontSize}
        setPrintFontSize={handleSetPrintFontSize}
      />
      
      <AppHeader 
        title={`${storeName ? storeName : 'Calculator'}`}
        onMenuPress={handleMenuPress} 
        theme="black"
      />

      <View style={styles.calculator}>
        {/* Bill History with delete functionality - show product name where applicable */}
        <ScrollView style={styles.billContainer} ref={scrollViewRef}>
          {bill.map((item, index) => {
            // Extract product name for product items
            let displayText = `${item.result}`;
            if (item.isProduct && item.expression) {
              const matches = item.expression.match(/^(.*?) x/);
              if (matches && matches[1]) {
                displayText = `${matches[1]}: ${item.result}`;
              }
            }
            
            return (
              <View key={item.id} style={[styles.billItem, item.isProduct && styles.productBillItem]}>
                <TouchableOpacity 
                  style={styles.billTextContainer}
                  onPress={() => handleEditItem(item)}
                >
                  <Text style={styles.billText}>
                    {index + 1}. {displayText}
                  </Text>
                </TouchableOpacity>
                <View style={styles.billItemActions}>
                  <TouchableOpacity 
                    style={styles.editItemButton}
                    onPress={() => handleEditItem(item)}
                  >
                    <Text style={styles.editItemText}>✎</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={styles.deleteItemButton}
                    onPress={() => {
                      Alert.alert(
                        "Delete Item",
                        "Are you sure you want to remove this item?",
                        [
                          { text: "Cancel", style: "cancel" },
                          { text: "Delete", onPress: () => handleDeleteItem(item.id) }
                        ]
                      );
                    }}
                  >
                    <Text style={styles.deleteItemText}>×</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </ScrollView>
        
        {/* Total Result with Print and Clear buttons */}
        <View style={styles.totalContainer}>
          <Text style={styles.totalText}>Total: {total}</Text>
          <View style={styles.buttonGroup}>
            <TouchableOpacity 
              style={styles.clearButton}
              onPress={handleClear}
            >
              <Text style={styles.actionButtonText}>Clear</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[
                styles.printButton,
                isPrinted && styles.printedButton
              ]}
              onPress={handlePrint}
            >
              <Text style={styles.actionButtonText}>
                {isPrinted ? 'Printed' : 'Print'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
        
        {/* Display Input Field */}
        <View style={styles.inputDisplayContainer}>
          <TextInput
            style={styles.inputDisplay}
            value={input}
            onChangeText={(text) => {
              // Remove leading zero if present and not just "0"
              if (text.length > 1 && text.startsWith('0') && !text.startsWith('0.')) {
                text = text.replace(/^0+/, '');
              }

              // Check if the text contains a newline character
              if (text.includes('\n')) {
                const cleanText = text.replace('\n', '');
                setInput(cleanText);
                handlePrint();
                return;
              }

              // Check if the last character entered is "+"
              if (text.endsWith('+') && text !== '+') {
                const expression = text.slice(0, -1);
                setInput(expression);
                setTimeout(() => handleCalculate(), 0);
              } else {
                setInput(text);
              }
            }}
            placeholder="0"
            placeholderTextColor="#888"
            keyboardType="default"
            returnKeyType="done"
            multiline={true} // Enable multiline to capture return key
            blurOnSubmit={false} // Don't blur on submit to capture newlines
            autoFocus={false}
          />
          {showAddProductButton && (
            <TouchableOpacity 
              style={styles.addProductButton} 
              onPress={handleAddProduct}
            >
              <Text style={styles.addProductButtonText}>+</Text>
            </TouchableOpacity>
          )}
        </View>
        
        {/* Conditionally render the NumericKeypad */}
        {showKeyboard && (
          <NumericKeypad 
            onKeyPress={handleKeyPress}
            onCalculate={handleCalculate}
            currentExpression={input}
            currentResult={result}
          />
        )}
      </View>

      {/* Add the EditItemModal */}
      <EditItemModal
        isVisible={editModalVisible}
        onClose={() => setEditModalVisible(false)}
        item={editingItem}
        onSave={handleSaveEditedItem}
      />
    </View>
  );
};

// Main App Component
const App = () => {
  const Stack = createStackNavigator();

  // Activate keep-awake when the app starts
  useEffect(() => {
    const activateKeepAwake = async () => {
      try {
        // Use the namespace import
        await KeepAwake.activateKeepAwakeAsync();
      } catch (error) {
        console.error('Failed to keep screen awake:', error);
      }
    };

    activateKeepAwake();

    // Deactivate keep-awake when the app is closed or backgrounded
    return () => {
      const deactivateKeepAwake = async () => {
        try {
          // Use the namespace import
          await KeepAwake.deactivateKeepAwakeAsync();
        } catch (error) {
          console.error('Failed to deactivate keep-awake:', error);
        }
      };
      
      deactivateKeepAwake();
    };
  }, []);

  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Calculator">
        <Stack.Screen name="Calculator" component={CalculatorScreen} options={{ headerShown: false }} />
        <Stack.Screen name="CustomerList" component={CustomerListScreen} options={{ headerShown: false }} />
        <Stack.Screen name="CustomerBill" component={CustomerBillScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Products" component={ProductScreen} options={{ headerShown: false }} />
        <Stack.Screen name="SavedBills" component={SavedBillsScreen} options={{ headerShown: false }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212', // Dark background matching NumericKeypad
  },
  calculator: {
    flex: 1,
    justifyContent: 'space-between',
  },
  billTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 10,
    alignSelf: 'flex-start',
    paddingHorizontal: 20,
    color: '#ffffff', // White text for dark theme
  },
  billContainer: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 20,
  },
  billItem: {
    padding: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#222222', // Change from '#333' to slightly darker
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  billText: {
    fontSize: 16,
    flex: 1,
    color: '#ffffff', // White text for dark theme
  },
  deleteItemButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#8b0000', // Darker red matching NumericKeypad
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
  },
  deleteItemText: {
    color: '#ffffff', // White text for dark theme
  },
  bottomSection: {
    padding: 20,
    backgroundColor: '#1e1e1e', // Dark background for sections
    borderTopWidth: 1,
    borderTopColor: '#333', // Darker border
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  input: {
    flex: 1,
    fontSize: 24,
    padding: 10,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 5,
    textAlign: 'right',
  },
  addProductButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1c6b33', // Darker green matching NumericKeypad
    borderRadius: 24,
    marginLeft: 10,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  addProductButtonText: {
    fontSize: 24,
    color: 'white',
    fontWeight: 'bold',
  },
  symbolsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 20,
  },
  symbolButton: {
    backgroundColor: '#007BFF',
    padding: 15,
    borderRadius: 5,
    width: '23%',
    alignItems: 'center',
  },
  symbolButtonText: {
    fontSize: 15,
    color: '#fff',
    fontWeight: 'bold',
  },
  buttonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  button: {
    backgroundColor: '#007BFF',
    padding: 15,
    borderRadius: 5,
    width: '30%', // Changed back from 23% to 30% for 3 buttons
    alignItems: 'center',
  },
  buttonText: {
    fontSize: 15,
    color: '#fff',
    fontWeight: 'bold',
  },
  totalContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#000000', // Change from '#1e1e1e' to pure black
    borderTopWidth: 1,
    borderTopColor: '#222222', // Change from '#333' to slightly darker
  },
  totalText: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'left',
    flex: 1,
    color: '#ffffff', // White text for dark theme
  },
  buttonGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  clearButton: {
    backgroundColor: '#8b0000', // Darker red matching NumericKeypad
    padding: 8,
    borderRadius: 5,
    marginRight: 8,
  },
  printButton: {
    backgroundColor: '#0056b3', // Darker blue matching NumericKeypad
    padding: 8,
    borderRadius: 5,
  },
  printedButton: {
    backgroundColor: '#1c6b33', // Darker green matching NumericKeypad
  },
  actionButtonText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#fff',
  },
  productBillItem: {
    backgroundColor: 'rgba(0, 86, 179, 0.15)', // Darker blue background for product items
  },
  inputDisplayContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 7,
    backgroundColor: '#000000', // Change from '#1e1e1e' to pure black
    borderTopWidth: 1,
    borderTopColor: '#222222', // Change from '#333' to slightly darker
    borderBottomWidth: 0, // Remove border bottom as keypad now has its own border
  },
  inputDisplay: {
    flex: 1,
    fontSize: 23,
    textAlign: 'right',
    padding: 10,
    backgroundColor: '#111111', // Change from '#2c2c2c' to darker
    color: '#ffffff', // White text for dark theme
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#333333', // Change from '#444' to slightly darker
    minHeight: 50, // Ensure enough height for display
  },
  billTextContainer: {
    flex: 1,
  },
  billItemActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  editItemButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#0056b3', // Blue for edit
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
  },
  editItemText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
  },
});

export default App;
