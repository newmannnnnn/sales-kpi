/**
 * CSV Helper Utilities for parsing and exporting sales transaction data.
 */

/**
 * Parses a CSV string into an array of transaction objects.
 * @param {string} csvText - The raw CSV text content.
 * @returns {Array<Object>} Parsed transaction array.
 */
export function parseCSV(csvText) {
    if (!csvText || !csvText.trim()) return [];

    const lines = [];
    let currentLine = [];
    let currentField = '';
    let insideQuotes = false;

    // Standard CSV parsing with quote awareness
    for (let i = 0; i < csvText.length; i++) {
        const char = csvText[i];
        const nextChar = csvText[i + 1];

        if (insideQuotes) {
            if (char === '"') {
                if (nextChar === '"') {
                    currentField += '"';
                    i++; // Skip double quote
                } else {
                    insideQuotes = false;
                }
            } else {
                currentField += char;
            }
        } else {
            if (char === '"') {
                insideQuotes = true;
            } else if (char === ',') {
                currentLine.push(currentField.trim());
                currentField = '';
            } else if (char === '\r' || char === '\n') {
                currentLine.push(currentField.trim());
                currentField = '';
                if (currentLine.some(field => field !== '')) {
                    lines.push(currentLine);
                }
                currentLine = [];
                // Skip CRLF second character if present
                if (char === '\r' && nextChar === '\n') {
                    i++;
                }
            } else {
                currentField += char;
            }
        }
    }
    
    // Catch final field / line if no trailing newline
    if (currentField || currentLine.length > 0) {
        currentLine.push(currentField.trim());
        if (currentLine.some(field => field !== '')) {
            lines.push(currentLine);
        }
    }

    if (lines.length < 2) return [];

    const headers = lines[0].map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const transactions = [];

    // Map headers to target keys
    // Acceptable variants: 
    // - date: 'date', 'salesdate', 'orderdate'
    // - amount: 'amount', 'revenue', 'price', 'sales'
    // - quantity: 'quantity', 'qty', 'count', 'units'
    // - category: 'category', 'productcategory', 'type'
    // - region: 'region', 'zone', 'territory', 'location'
    // - representative: 'representative', 'salesrep', 'rep', 'agent', 'person'
    // - status: 'status', 'state', 'stage'

    const headerMap = {
        date: headers.findIndex(h => h.includes('date')),
        amount: headers.findIndex(h => h.includes('amount') || h.includes('revenue') || h.includes('price') || h.includes('sales')),
        quantity: headers.findIndex(h => h.includes('quantity') || h.includes('qty') || h.includes('count') || h.includes('units')),
        category: headers.findIndex(h => h.includes('category') || h.includes('product') || h.includes('type')),
        region: headers.findIndex(h => h.includes('region') || h.includes('zone') || h.includes('territory') || h.includes('location')),
        representative: headers.findIndex(h => h.includes('rep') || h.includes('agent') || h.includes('person') || h.includes('name')),
        status: headers.findIndex(h => h.includes('status') || h.includes('state') || h.includes('stage'))
    };

    // If required headers are missing, default to position index
    const dateIdx = headerMap.date !== -1 ? headerMap.date : 0;
    const amountIdx = headerMap.amount !== -1 ? headerMap.amount : 1;
    const quantityIdx = headerMap.quantity !== -1 ? headerMap.quantity : 2;
    const categoryIdx = headerMap.category !== -1 ? headerMap.category : 3;
    const regionIdx = headerMap.region !== -1 ? headerMap.region : 4;
    const repIdx = headerMap.representative !== -1 ? headerMap.representative : 5;
    const statusIdx = headerMap.status !== -1 ? headerMap.status : 6;

    for (let i = 1; i < lines.length; i++) {
        const row = lines[i];
        if (row.length < 2) continue; // Skip empty rows

        const id = 'TRX-' + Math.floor(100000 + Math.random() * 900000);
        const dateStr = row[dateIdx] || new Date().toISOString().split('T')[0];
        
        // Clean currency symbols or commas
        const amountRaw = row[amountIdx] || '0';
        const amount = parseFloat(amountRaw.replace(/[^0-9.-]/g, '')) || 0;
        
        const qtyRaw = row[quantityIdx] || '1';
        const quantity = parseInt(qtyRaw.replace(/[^0-9]/g, '')) || 1;

        const category = row[categoryIdx] || 'General';
        const region = row[regionIdx] || 'Global';
        const representative = row[repIdx] || 'Unknown';
        
        let status = (row[statusIdx] || 'completed').toLowerCase().trim();
        if (!['completed', 'pending', 'cancelled'].includes(status)) {
            status = 'completed';
        }

        transactions.push({
            id,
            date: dateStr,
            amount,
            quantity,
            category,
            region,
            representative,
            status
        });
    }

    return transactions;
}

/**
 * Converts an array of transaction objects into a CSV string and triggers download.
 * @param {Array<Object>} transactions - The transactions to export.
 * @param {string} filename - The output filename.
 */
export function exportToCSV(transactions, filename = 'sales_export.csv') {
    if (!transactions || transactions.length === 0) return;

    const headers = ['ID', 'Date', 'Amount ($)', 'Quantity', 'Category', 'Region', 'Representative', 'Status'];
    
    const rows = transactions.map(t => [
        t.id,
        t.date,
        t.amount.toFixed(2),
        t.quantity,
        // Wrap string fields in quotes if they contain commas
        t.category.includes(',') ? `"${t.category}"` : t.category,
        t.region.includes(',') ? `"${t.region}"` : t.region,
        t.representative.includes(',') ? `"${t.representative}"` : t.representative,
        t.status
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    
    if (navigator.msSaveBlob) { // IE 10+
        navigator.msSaveBlob(blob, filename);
    } else {
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }
}
