import { Alert, Linking, Platform } from 'react-native';

/**
 * Generates HTML content for bill printing
 */
export const generateBillHTML = (bill, total, customerName, showCalculationsInPrint, storeName, showCustomerNameInPrint, footerText, showProductNameInPrint, printFontSize = 'medium') => {
  // Process footer text to handle line breaks
  const formattedFooterText = footerText
    ? footerText.split('\n').map(line => `<div>${line.trim()}</div>`).join('') // Trim lines in HTML footer
    : 'Thank you!';

  // Format the total to ensure it's displayed properly
  const formattedTotal = (typeof total === 'number' ? total : parseFloat(total || 0)).toFixed(2);

  // Set font size and margin based on printFontSize parameter - use a multiplier for easier scaling
  const sizeMultiplier = printFontSize === 'small' ? 1.2 : printFontSize === 'large' ? 1.7 : 1.45;

  let baseFontSize = `${Math.round(14 * sizeMultiplier)}px`;
  let headerFontSize = `${Math.round(18 * sizeMultiplier)}px`;
  let billItemFontSize = `${Math.round(20 * sizeMultiplier)}px`;
  let totalFontSize = `${Math.round(20 * sizeMultiplier)}px`;
  let itemMarginBottom = `${Math.round(3 * sizeMultiplier)}mm`;

  return `    <html>
      <head>
        <style>
          @page { 
            size: 58mm auto;  /* Standard 2-inch thermal printer width */
            margin: 0mm;
          }
          body { 
            font-family: 'Courier New', monospace; 
            font-size: ${baseFontSize}; 
            width: 58mm;
            padding: 4mm;
            margin: 0;
            color: #000000;
            -webkit-print-color-adjust: exact;
          }
          .header {
            text-align: center;
            font-size: ${headerFontSize};
            font-weight: 900;
            margin-bottom: 6mm;
            border-bottom: 2px dashed #000;
            padding-bottom: 4mm;
            color: #000000;
          }
          .bill-item { 
            margin-bottom: ${itemMarginBottom}; 
            font-size: ${billItemFontSize};
            display: flex;
            justify-content: space-between;
            font-weight: 700;
          }
          .item-serial {
            width: 10%;
            font-size: ${parseInt(billItemFontSize) - 2}px;
            color: #000000;
            font-weight: 700;
          }
          .item-expression { 
            max-width: 40%; 
            overflow: hidden;
            color: #000000;
            font-size: ${billItemFontSize};
            font-weight: 700;
          }
          .item-result { 
            text-align: right; 
            font-weight: 700;
            font-size: ${billItemFontSize};
            color: #000000;
          }
          .total-section {
            margin-top: 5mm;
            border-top: 2px dashed #000;
            padding-top: 4mm;
            font-weight: 900;
            font-size: ${totalFontSize};
            text-align: right;
            color: #000000;
          }
          .footer {
            margin-top: 6mm;
            text-align: center;
            font-size: ${parseInt(baseFontSize) - 2}px;
            font-weight: 700;
            border-top: 2px dashed #000;
            padding-top: 4mm;
            color: #000000;
          }
        </style>
      </head>
      <body>
        <div class="header">
          ${storeName ? `<div style="font-size: 20px; font-weight: 900; margin-bottom: 2mm;">${storeName}</div>` : ''}
          ${showCustomerNameInPrint && customerName ? customerName : 'Receipt'}
          <br>${new Date().toLocaleString()}
        </div>
        
        ${bill.map((item, index) => {
          // Determine what to show for the expression part
          let expressionContent = '';
          
          if (item.isProduct) {
            // For product items
            if (showProductNameInPrint) {
              expressionContent = item.expression; // Show full product description with name and quantity
            } else {
              // Don't show anything when product name display is disabled
              expressionContent = ''; // Don't show quantity either
            }
          } else {
            // For regular calculation items
            expressionContent = showCalculationsInPrint ? item.expression : '';
          }

          // Format the result to ensure it's displayed properly
          const formattedResult = typeof item.result === 'number' ? item.result.toFixed(2) : parseFloat(item.result || 0).toFixed(2);
          
          return `
          <div class="bill-item">
            <span class="item-serial">${index + 1}.</span>
            ${expressionContent ? `<span class="item-expression">${expressionContent}</span>` : ''}
            <span class="item-result">${formattedResult}</span>
          </div>
          `;
        }).join('')}
        
        <div class="total-section">
          Total: ${formattedTotal}
        </div>
        
        <div class="footer">
          ${formattedFooterText}
        </div>
      </body>
    </html>
  `;
};



/**
 * Prints the bill using RawBT via Intent (Android only)
 */
export const printBill = async (bill, total, customerName, showCalculations, storeName, showCustomerName, footerText, showProductName = true) => {
  // Check if the platform is Android
  if (Platform.OS !== 'android') {
    Alert.alert('Printing Error', 'RawBT printing is only supported on Android devices.');
    return false;
  }

  // Check for empty bill
  if (!bill || bill.length === 0) {
    Alert.alert('Error', 'Cannot print an empty bill.');
    return false;
  }

  let billText = ''; // This variable holds the text intended for printing
  let rawbtIntentUrl = ''; // This variable holds the URL to launch RawBT

  try {
    const lineLength = 32; // Typical character width for 58mm thermal printers
    const separator = '-'.repeat(lineLength);

    // --- Header ---
    const safeStoreName = storeName || '';
    const safeCustomerName = customerName || '';
    const safeFooterText = footerText || 'Thank you!';

    billText = ''; // Start with empty bill text
    if (safeStoreName) {
        const trimmedStoreName = safeStoreName.substring(0, lineLength);
        const padding = Math.max(0, Math.floor((lineLength - trimmedStoreName.length) / 2));
        billText += ' '.repeat(padding) + trimmedStoreName + '\n';
    }
    if (showCustomerName && safeCustomerName) {
        const customerLine = `Customer: ${safeCustomerName}`;
        billText += customerLine.substring(0, lineLength) + '\n';
    }
    const dateStr = new Date().toLocaleString();
    const dateLine = `Date: ${dateStr}`;
    billText += dateLine.substring(0, lineLength) + '\n';
    billText += `${separator}\n`;

    // --- Bill Items ---
    bill.forEach((item, index) => {
      const serialPart = `${index + 1}. `;
      const resultValue = parseFloat(item.result || 0);
      const resultPart = resultValue.toFixed(2).toString();
      let expressionPart = '';
      const itemExpression = item.expression || '';

      if (item.isProduct) {
        expressionPart = showProductName ? itemExpression : '';
      } else {
        expressionPart = showCalculations ? itemExpression : '';
      }

      const availableSpace = Math.max(0, lineLength - serialPart.length - resultPart.length - 1);
      let formattedExpression = '';
      if (expressionPart) {
          if (expressionPart.length > availableSpace) {
              formattedExpression = expressionPart.substring(0, availableSpace);
          } else {
              const paddingNeeded = availableSpace - expressionPart.length;
              formattedExpression = expressionPart + (paddingNeeded > 0 ? ' '.repeat(paddingNeeded) : '');
          }
          billText += `${serialPart}${formattedExpression} ${resultPart}\n`;
      } else {
          const spaceBeforeResult = Math.max(0, lineLength - serialPart.length - resultPart.length);
          billText += `${serialPart}${' '.repeat(spaceBeforeResult)}${resultPart}\n`;
      }
    });

    // --- Total ---
    const totalValue = parseFloat(total || 0);
    const formattedTotal = totalValue.toFixed(2).toString();
    const totalLabel = "Total: ";
    const spaceBeforeTotal = Math.max(0, lineLength - totalLabel.length - formattedTotal.length);
    billText += `${separator}\n`;
    billText += `${totalLabel}${' '.repeat(spaceBeforeTotal)}${formattedTotal}\n`;
    billText += `${separator}\n`;

    // --- Footer ---
    const footerLines = safeFooterText.split('\n');
    footerLines.forEach(line => {
        const trimmedLine = line.trim().substring(0, lineLength);
        if (trimmedLine) {
            const padding = Math.max(0, Math.floor((lineLength - trimmedLine.length) / 2));
            billText += ' '.repeat(padding) + trimmedLine + '\n';
        } else {
            billText += '\n';
        }
    });


    // --- Encoding and URL Construction ---
    // Note: billText is complete here. The following steps use it but don't modify it.
    let encodedText = '';
    try {
        encodedText = encodeURIComponent(billText);
    } catch (encodeError) {
        console.error('Error encoding bill text:', encodeError);
        Alert.alert('Printing Error', 'Failed to encode bill text for printing.');
        return false;
    }

    // Debugging logs (do not affect printed output)
    console.log('--- RawBT Bill Text ---');
    console.log(billText);
    console.log('--- Encoded Text ---');
    console.log(encodedText);
    console.log('-----------------------');

    // Construct the URL for RawBT Intent
    const packageName = 'kscal3'; // Replace with your actual package name if different
    rawbtIntentUrl = `rawbt:${encodedText}`;

    console.log('RawBT Intent URL:', rawbtIntentUrl); // Log the final URL

    // --- Linking ---
    let canOpen = false;
    try {
        // Prefer checking the full URL first
        canOpen = await Linking.canOpenURL(rawbtIntentUrl);
    } catch (err) {
        console.warn("Error checking full RawBT URL with Linking.canOpenURL:", err);
        // Fallback to checking just the scheme
        try {
            canOpen = await Linking.canOpenURL('rawbt:');
            if (canOpen) {
                 console.warn("Base 'rawbt:' scheme is supported, but the full print URL check failed. Attempting to print anyway, but the data might be invalid for RawBT or the URL too long.");
            }
        } catch (schemeErr) {
            console.warn("Error checking base 'rawbt:' scheme:", schemeErr);
            canOpen = false;
        }
    }

    if (!canOpen) {
         Alert.alert(
            'Printing Error',
            'RawBT app is not installed or cannot handle print requests. Please install RawBT from Google Play Store.',
            [
              {text: 'Cancel', style: 'cancel'},
              {text: 'Get RawBT', onPress: () => Linking.openURL('https://play.google.com/store/apps/details?id=ru.rawbt.printservice').catch(err => console.error("Failed to open Play Store link", err))}
            ]
          );
          return false;
    }

    // Attempt to open RawBT
    await Linking.openURL(rawbtIntentUrl);

    return true; // Indicate success (Intent sent)

  } catch (error) {
    console.error('--- Printing Error ---');
    console.error('Error Message:', error.message);
    console.error('Error Stack:', error.stack);
    console.error('Bill Text at time of error:\n', billText);
    console.error('RawBT URL at time of error:', rawbtIntentUrl);
    Alert.alert('Printing Error', `An unexpected error occurred during printing: ${error.message}`);
    return false; // Indicate failure
  }
};
