# R&D Testing Lab

A lightweight browser dashboard for receiving incoming test parts, creating printable Code 39 barcode labels, tracking sample status, and exporting a sample register as an Excel workbook.

## Run

Open `index.html` in a modern browser. The dashboard works offline and creates `.xlsx` workbooks locally in the browser. Sample records are saved in that browser's local storage; they are not synced to other devices.

## Use

1. Select **Receive a part**, enter the part, supplier, lot, received-by name, quantity, and received date.
2. Save the quantity as separate samples. For quantity `2`, the dashboard creates `TTR-20261213-001` and `TTR-20261213-002`, each in an individual row with its own barcode.
3. Use **Export Excel** to download all saved sample records as `R-and-D-Testing-Lab-Sample-Register.xlsx`.
4. Open **Storage** to add physical locations. Each location has Rack 1 with three animated shelves and ten slots per shelf. Drag an unassigned sample row onto an empty slot on desktop, or tap an empty slot to assign on mobile; select an occupied slot to remove the sample from storage or view its barcode label. Select a sample's location in the table to open the rack and highlight its slot.

The initial status is **Awaiting test**. Sample and location records stay in this browser; they are not synced across devices.
